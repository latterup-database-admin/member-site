import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { loadClassPlans } from "../data/classPlans";
import { periodLabel } from "../data/classes";
import WeeklySchedule, { ClassListTable } from "../components/classes/WeeklySchedule";

// Printable schedule of a student's registered classes for the current school year.
// /schedule/print?student=<person id>
// Portrait, one page per semester: the weekly grid(s) plus that semester's class list.
// Juniors get Session 1 and Session 2 stacked on their semester's page.
// By default only semesters that haven't ended are selected.

const SEMESTERS = [
  { key: "fall", label: "Fall Semester" },
  { key: "spring", label: "Spring Semester" },
];

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }); // YYYY-MM-DD

// Classes that meet during a semester (year-long classes count in both).
function inSemester(c, sem) {
  return c.offering_period === "year_long" || String(c.offering_period || "").startsWith(sem);
}

// Grids for a semester: Youth = one; Junior = one per session.
function gridsFor(sem, program) {
  return program === "junior"
    ? [`${sem}_session_1`, `${sem}_session_2`]
    : [sem];
}

// When a semester ends: the latest end date of its own (not year-long) classes,
// otherwise Dec 31 (fall) / Jun 30 (spring) of the school year.
function semesterEnd(sem, classes, yearName, calendar = [], program) {
  // School calendar first: the last end date of that program's terms in this semester.
  const cal = calendar
    .filter((c) => c.program === program && String(c.period).startsWith(sem))
    .map((c) => c.ends_on).filter(Boolean).sort();
  if (cal.length) return cal[cal.length - 1];
  const own = classes.filter((c) => c.offering_period !== "year_long" && String(c.offering_period).startsWith(sem));
  const ends = own.map((c) => c.ends_on).filter(Boolean).sort();
  if (ends.length) return ends[ends.length - 1];
  const [y1, y2] = String(yearName).split(/[-–]/).map(Number);
  if (!y1) return null;
  return sem === "fall" ? `${y1}-12-31` : `${y2 || y1 + 1}-06-30`;
}

// Route version: /schedule/print?student=<id> (still works if someone opens the link directly).
export default function SchedulePrintPage() {
  const [params] = useSearchParams();
  return <SchedulePrintView studentId={params.get("student")} onClose={() => window.close()} />;
}

// Overlay version for the dashboard: prints without leaving the page, so Close
// returns to the dashboard exactly where it was.
export function SchedulePrintOverlay({ studentId, onClose }) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    document.body.classList.add("schedule-print-open");
    // Browser Back closes the preview instead of leaving the dashboard.
    if (!window.history.state?.schedulePrint) {
      window.history.pushState({ ...(window.history.state || {}), schedulePrint: true }, "");
    }
    const onPop = () => onCloseRef.current();
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("popstate", onPop);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.classList.remove("schedule-print-open");
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // Close button / Esc: step back over the entry we added (that fires onClose via popstate).
  function close() {
    if (window.history.state?.schedulePrint) window.history.back();
    else onCloseRef.current();
  }

  return createPortal(
    <div className="schedule-print-overlay fixed inset-0 z-[80] overflow-y-auto bg-stone-100" role="dialog" aria-modal="true" aria-label="Print schedule">
      <style>{`
        body.schedule-print-open { overflow: hidden; }
        @media print {
          body.schedule-print-open > *:not(.schedule-print-overlay) { display: none !important; }
          body.schedule-print-open { overflow: visible; }
          .schedule-print-overlay { position: static !important; overflow: visible !important; }
        }
      `}</style>
      <SchedulePrintView studentId={studentId} onClose={close} />
    </div>,
    document.body,
  );
}

export function SchedulePrintView({ studentId, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    loadClassPlans(null, { currentYear: true })
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  const student = data?.students?.find((s) => s.id === studentId) ?? data?.students?.[0];
  const classes = useMemo(
    () => (student?.enrolled ?? []).map((c) => ({ ...c, kind: "enrolled" })),
    [student],
  );
  const yearName = data?.school_year?.name ?? "";

  // Default: semesters that haven't ended yet (all of them if the year is over).
  useEffect(() => {
    if (!student || selected) return;
    const now = today();
    const open = SEMESTERS.filter((s) => {
      const end = semesterEnd(s.key, classes, yearName, data?.calendar_periods, student.member_type);
      return !end || end >= now;
    }).map((s) => s.key);
    setSelected(open.length ? open : SEMESTERS.map((s) => s.key));
  }, [student, classes, yearName, selected]);

  // Default file name when saving as PDF.
  useEffect(() => {
    if (!student || !selected) return;
    const which = selected.length === 1 ? ` ${SEMESTERS.find((s) => s.key === selected[0]).label}` : "";
    const previous = document.title;
    document.title = `${student.name} Class Schedule ${yearName}${which}`.trim();
    return () => {
      document.title = previous;
    };
  }, [student, yearName, selected]);

  if (error) return <p className="p-8 font-semibold text-red-700">{error}</p>;
  if (!data || (student && !selected)) return <p className="p-8 text-brand-taupe">Loading schedule…</p>;
  if (!student) return <p className="p-8 text-brand-taupe">Student not found.</p>;

  const program = student.member_type === "junior" ? "Junior" : "Youth";
  const chosen = SEMESTERS.filter((s) => selected.includes(s.key));

  function toggle(key) {
    setSelected((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));
  }

  return (
    <div className="min-h-screen bg-stone-100 py-6 text-brand-navy [-webkit-print-color-adjust:exact] [print-color-adjust:exact] print:min-h-0 print:bg-white print:py-0">
      <style>{`@page { size: letter portrait; margin: 0.4in; } @media print { html, body { background: #fff !important; } }`}</style>

      {/* Controls (not printed) */}
      <div className="mx-auto mb-4 flex max-w-[8.5in] flex-wrap items-center justify-between gap-3 px-4 print:hidden">
        <div className="flex flex-wrap items-center gap-4 text-sm font-semibold">
          <span className="text-brand-taupe">Print:</span>
          {SEMESTERS.map((s) => (
            <label key={s.key} className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={selected.includes(s.key)} onChange={() => toggle(s.key)} />
              {s.label}
            </label>
          ))}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="btn-secondary">Close</button>
          <button type="button" onClick={() => window.print()} disabled={!chosen.length} className="btn-primary disabled:opacity-50">
            Print / Save as PDF
          </button>
        </div>
        <p className="w-full text-xs text-brand-taupe">
          {chosen.length} page{chosen.length === 1 ? "" : "s"} · portrait. Turn on <strong>Background graphics</strong> if colors don't print.
        </p>
      </div>

      {chosen.length === 0 && (
        <p className="mx-auto max-w-[8.5in] px-4 text-sm text-brand-taupe">Choose at least one semester to print.</p>
      )}

      {chosen.map((sem, index) => {
        const semClasses = classes.filter((c) => inSemester(c, sem.key));
        const grids = gridsFor(sem.key, student.member_type);
        return (
          <Page key={sem.key} student={student} program={program} yearName={yearName} title={sem.label} last={index === chosen.length - 1}>
            {semClasses.length === 0 ? (
              <p className="mt-6 text-sm text-brand-taupe">No registered classes for the {sem.label.toLowerCase()}.</p>
            ) : (
              <>
                {grids.map((term, gi) => (
                  <div key={term} className={gi > 0 ? "mt-4" : ""}>
                    {grids.length > 1 && <h3 className="mt-3 text-sm font-extrabold uppercase tracking-wide">{periodLabel(term)}</h3>}
                    <WeeklySchedule
                      classes={semClasses.filter((c) => c.offering_period === term || c.offering_period === "year_long")}
                      emptyText={`No classes in ${periodLabel(term)}.`}
                      print
                      printHeight={grids.length > 1 ? 280 : 470}
                      showNote={gi === grids.length - 1}
                    />
                  </div>
                ))}

                <div className="mt-5">
                  <ClassListTable classes={classes} show={(p) => p.startsWith(sem.key)} compact />
                </div>
              </>
            )}
          </Page>
        );
      })}
    </div>
  );
}

// One portrait sheet: a paper card on screen, a full page when printed.
function Page({ student, program, yearName, title, last = false, children }) {
  return (
    <section
      className={`mx-auto mb-6 w-full max-w-[8.5in] rounded-lg bg-white p-[0.4in] shadow-md print:mb-0 print:max-w-none print:rounded-none print:p-0 print:shadow-none ${
        last ? "" : "break-after-page"
      }`}
    >
      <header className="flex items-end justify-between gap-4 border-b-2 border-brand-navy pb-2">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-brand-junior">Latter UP</p>
          <h1 className="brand-title text-2xl leading-tight">{student.name}</h1>
          <p className="text-xs font-semibold text-brand-taupe">
            {program} · {yearName}
          </p>
        </div>
        <h2 className="brand-title text-2xl leading-tight">{title}</h2>
      </header>
      {children}
    </section>
  );
}