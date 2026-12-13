import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, ChevronRight, GraduationCap, Loader2 } from "lucide-react";
import { loadMyTeacherClasses } from "../data/teacherClasses";
import ClassProposalsPanel from "../components/classes/ClassProposalsPanel";
import { periodSort } from "../components/classes/WeeklySchedule";
import { formatClassMeetingRow } from "../lib/classTime";

const PERIOD_SHORT = {
  fall: "Fall",
  spring: "Spring",
  year_long: "Year Long",
  fall_session_1: "Fall 1",
  fall_session_2: "Fall 2",
  spring_session_1: "Spring 1",
  spring_session_2: "Spring 2",
};

const meetingKey = (meetings = []) =>
  meetings.map((m) => `${m.day_of_week}-${m.start_time}-${m.duration_minutes}`).join("|");

// One row per class + meeting time; each session the teacher has is a chip.
function groupClasses(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = `${row.course_id}::${row.program}::${meetingKey(row.meetings)}`;
    if (!groups.has(key)) groups.set(key, { key, title: row.title, program: row.program, meetings: row.meetings ?? [], sessions: [] });
    groups.get(key).sessions.push(row);
  }
  const list = [...groups.values()];
  list.forEach((g) => g.sessions.sort((a, b) => periodSort(a.offering_period, b.offering_period)));
  return list.sort(
    (a, b) =>
      periodSort(a.sessions[0].offering_period, b.sessions[0].offering_period) ||
      a.title.localeCompare(b.title),
  );
}

export default function MyClassesPage() {
  const [searchParams] = useSearchParams();
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const rows = await loadMyTeacherClasses();
        if (active) setClasses(rows);
      } catch (err) {
        if (active) setError(err?.message || "Your classes could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const groups = useMemo(() => groupClasses(classes), [classes]);
  // A request covers the whole class, so each session reports it: count it once per class.
  const pendingExceptions = groups.reduce(
    (n, g) => n + Math.max(0, ...g.sessions.map((s) => s.pending_exception_count ?? 0)), 0);

  return (
    <div className="space-y-6">
      <header className="flex items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-gold/15 text-brand-gold">
          <GraduationCap size={22} />
        </div>
        <div>
          <h1 className="brand-title text-3xl text-brand-navy">My Classes</h1>
          <p className="mt-1 max-w-3xl text-sm text-brand-taupe">
            Classes you teach or co-teach, and classes you've proposed.
          </p>
        </div>
      </header>

      <ClassProposalsPanel startOpen={searchParams.get("propose") === "1"} />

      {loading ? (
        <div className="flex items-center gap-2 text-sm font-bold text-brand-taupe">
          <Loader2 size={18} className="animate-spin" /> Loading your classes…
        </div>
      ) : error ? (
        <div className="flex items-start gap-3 rounded-2xl border border-brand-junior/30 bg-white p-5 shadow-sm">
          <AlertCircle size={19} className="mt-0.5 text-brand-junior" />
          <p className="text-sm text-brand-navy">{error}</p>
        </div>
      ) : groups.length > 0 && (
        <section className="rounded-2xl border border-brand-sand/40 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-brand-navy">Classes I Teach</h2>
              <p className="mt-0.5 text-sm text-brand-taupe">Open a session to see its roster, waitlist and exception requests.</p>
            </div>
            {pendingExceptions > 0 && (
              <span className="rounded-full bg-brand-gold/30 px-3 py-1 text-xs font-bold text-brand-navy">
                {pendingExceptions} exception {pendingExceptions === 1 ? "request" : "requests"} to review
              </span>
            )}
          </div>

          <ul className="mt-4 divide-y divide-brand-sand/30 border-t border-brand-sand/30">
            {groups.map((g) => (
              <li key={g.key} className="flex flex-col gap-2 py-3 md:flex-row md:items-center md:gap-4">
                <div className="min-w-0 md:w-1/2">
                  <p className="font-bold text-brand-navy">
                    {g.title}{" "}
                    <span className={`ml-1 inline-block whitespace-nowrap rounded-full px-1.5 py-0.5 align-middle text-[9px] font-extrabold uppercase tracking-wide ${
                      g.program === "junior" ? "bg-brand-junior/15 text-brand-navy" : "bg-brand-sand/30 text-brand-navy"
                    }`}>
                      {g.program === "junior" ? "Junior" : "Youth"}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-brand-taupe">
                    {g.meetings.length ? g.meetings.map((m) => formatClassMeetingRow(m)).join("; ") : "No set meeting time"}
                  </p>
                </div>
                <div className="flex flex-1 flex-wrap gap-1.5 md:justify-end">
                  {g.sessions.map((s) => (
                    <SessionChip key={s.class_offering_id} session={s} />
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function SessionChip({ session: s }) {
  const exceptions = s.pending_exception_count ?? 0;
  const waiting = s.waitlist_count ?? 0;
  const full = s.max_enrollment != null && (s.enrolled_count ?? 0) >= s.max_enrollment;
  return (
    <Link
      to={`/my-classes/${s.class_offering_id}`}
      className="focus-ring group inline-flex items-center gap-1.5 rounded-lg border border-brand-sand/50 bg-white px-2.5 py-1.5 text-xs text-brand-navy transition hover:border-brand-sky hover:bg-brand-sky/10"
    >
      <span className="font-extrabold">{PERIOD_SHORT[s.offering_period] || s.offering_period}</span>
      <span className={full ? "font-bold text-brand-navy" : "text-brand-taupe"}>
        {s.enrolled_count ?? 0}{s.max_enrollment != null ? `/${s.max_enrollment}` : ""} enrolled
      </span>
      {waiting > 0 && <span className="text-brand-taupe">· {waiting} waiting</span>}
      {exceptions > 0 && (
        <span className="rounded-full bg-brand-gold/40 px-1.5 font-bold">{exceptions} to review</span>
      )}
      <ChevronRight size={14} className="text-brand-taupe group-hover:text-brand-navy" />
    </Link>
  );
}