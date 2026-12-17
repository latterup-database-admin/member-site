import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, BarChart3, CheckCircle2, Download, Loader2, Table2 } from "lucide-react";
import { usePermissions } from "../contexts/PermissionContext";
import { loadClassFill } from "../data/adminInsights";

// Admin → Class fill: how full each class is this year.
// Bar = registered students, tick = class size, dashed line = the 10-student Youth minimum
// (teachers' own children don't count toward it).

const PERIOD = {
  fall: "Fall", spring: "Spring", year_long: "Year-long",
  fall_session_1: "Fall 1", fall_session_2: "Fall 2", spring_session_1: "Spring 1", spring_session_2: "Spring 2",
};
const TERMS = [["all", "All terms"], ["fall", "Fall"], ["spring", "Spring"], ["year_long", "Year-long"]];
const SHOWS = [["all", "All classes"], ["full", "Full"], ["open", "Has open seats"], ["under", "Youth classes under 10 students"], ["waitlist", "Has a waitlist"]];
const SORTS = [["fullest", "Fullest first"], ["emptiest", "Emptiest first"], ["az", "A–Z"]];
const fmt = (n) => Number(n ?? 0).toLocaleString("en-US");

function statusOf(c, minYouth) {
  const counted = c.enrolled - c.teacher_children;
  return {
    full: c.max_enrollment != null && c.enrolled >= c.max_enrollment,
    open: c.max_enrollment == null ? null : Math.max(0, c.max_enrollment - c.enrolled),
    under: c.program === "youth" && counted < minYouth,
    counted,
  };
}

export default function AdminClassFillPage() {
  const { hasPermission } = usePermissions();
  const allowed = hasPermission("admin.registration.view") || hasPermission("admin.classes.view");
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const program = params.get("program") ?? "all";
  const term = params.get("term") ?? "all";
  const show = params.get("show") ?? "all";
  const sort = params.get("sort") ?? "fullest";
  const view = params.get("view") ?? "chart";
  const setParam = (k, v, dflt) => {
    const next = new URLSearchParams(params);
    if (v === dflt) next.delete(k);
    else next.set(k, v);
    setParams(next, { replace: true });
  };

  useEffect(() => {
    if (!allowed) return;
    loadClassFill().then(setData).catch((e) => setError(e.message));
  }, [allowed]);

  const minYouth = data?.min_youth ?? 10;
  const rows = useMemo(() => {
    const list = (data?.classes ?? []).map((c) => ({ ...c, s: statusOf(c, minYouth) }));
    const filtered = list.filter((c) =>
      (program === "all" || c.program === program) &&
      (term === "all" || (term === "year_long" ? c.offering_period === "year_long" : c.offering_period.startsWith(term))) &&
      (show === "all" ||
        (show === "full" && c.s.full) ||
        (show === "open" && (c.s.open == null || c.s.open > 0)) ||
        (show === "under" && c.s.under) ||
        (show === "waitlist" && c.waitlisted > 0)));
    const ratio = (c) => (c.max_enrollment ? c.enrolled / c.max_enrollment : -1);
    return filtered.sort((a, b) =>
      sort === "az" ? a.title.localeCompare(b.title) || a.offering_period.localeCompare(b.offering_period)
        : sort === "emptiest" ? a.enrolled - b.enrolled || ratio(a) - ratio(b)
          : ratio(b) - ratio(a) || b.enrolled - a.enrolled);
  }, [data, program, term, show, sort, minYouth]);

  const totals = useMemo(() => {
    const capped = rows.filter((c) => c.max_enrollment != null);
    return {
      classes: rows.length,
      seats: rows.reduce((n, c) => n + c.enrolled, 0),
      cap: capped.reduce((n, c) => n + c.max_enrollment, 0),
      cappedSeats: capped.reduce((n, c) => n + c.enrolled, 0),
      full: rows.filter((c) => c.s.full).length,
      under: rows.filter((c) => c.s.under).length,
      waitlisted: rows.reduce((n, c) => n + c.waitlisted, 0),
    };
  }, [rows]);

  if (!allowed) return <p className="text-sm text-brand-taupe">You don't have access to class fill.</p>;

  return (
    <div className="space-y-5">
      <header>
        <Link to="/admin" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy">
          <ArrowLeft size={14} /> Admin
        </Link>
        <h1 className="brand-title mt-3 text-3xl text-brand-navy">Class fill</h1>
        <p className="mt-1 text-sm text-brand-taupe">
          How full each class is{data ? ` for ${data.school_year}` : ""}. Youth classes need {minYouth} students, not counting the teacher's own children.
        </p>
      </header>

      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      {!data ? (
        !error && <p className="flex items-center gap-2 text-sm text-brand-taupe"><Loader2 size={16} className="animate-spin" /> Loading…</p>
      ) : (
        <>
          <ByTerm classes={data.classes} onPick={(prog, t) => {
            const next = new URLSearchParams(params);
            next.set("program", prog);
            if (t === "all") next.delete("term"); else next.set("term", t);
            setParams(next, { replace: true });
          }} />

          {/* Filters: one row above the chart */}
          <div className="flex flex-wrap items-center gap-2">
            <Select label="Program" value={program} onChange={(v) => setParam("program", v, "all")} options={[["all", "Youth & Junior"], ["youth", "Youth"], ["junior", "Junior"]]} />
            <Select label="Term" value={term} onChange={(v) => setParam("term", v, "all")} options={TERMS} />
            <Select label="Show" value={show} onChange={(v) => setParam("show", v, "all")} options={SHOWS} />
            <Select label="Sort" value={sort} onChange={(v) => setParam("sort", v, "fullest")} options={SORTS} />
            <span className="flex-1" />
            <div role="group" aria-label="View" className="inline-flex rounded-xl border border-brand-sand/60 bg-white p-0.5">
              {[["chart", "Chart", BarChart3], ["table", "Table", Table2]].map(([k, label, Icon]) => (
                <button key={k} type="button" aria-pressed={view === k} onClick={() => setParam("view", k, "chart")}
                  className={`focus-ring inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-extrabold ${view === k ? "bg-brand-navy text-white" : "text-brand-navy hover:bg-brand-sky/10"}`}>
                  <Icon size={14} /> {label}
                </button>
              ))}
            </div>
            <button type="button" className="btn-secondary !py-1.5 text-xs" onClick={() => downloadCsv(rows, data.school_year)}>
              <Download size={14} /> CSV
            </button>
          </div>

          {/* Summary for what's shown */}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Classes shown" value={fmt(totals.classes)} />
            <Stat label="Seats filled" value={fmt(totals.cappedSeats)} of={totals.cap} note={totals.seats > totals.cappedSeats ? `+${fmt(totals.seats - totals.cappedSeats)} in classes with no limit` : null} />
            <Stat label="Full" value={fmt(totals.full)} note={totals.waitlisted ? `${fmt(totals.waitlisted)} waiting` : "No waitlists"} />
            <Stat label="Youth classes under 10 students" value={fmt(totals.under)} note="Not counting teachers' children" />
          </dl>

          {rows.length === 0 ? (
            <p className="rounded-2xl border border-brand-sand/40 bg-white p-6 text-sm text-brand-taupe">No classes match these filters.</p>
          ) : view === "table" ? (
            <FillTable rows={rows} />
          ) : (
            <FillChart rows={rows} minYouth={minYouth} />
          )}
        </>
      )}
    </div>
  );
}

// Registrations by term: each student in each class offering counts once,
// so a Junior class that runs all four sessions counts four times.
const TERM_ROWS = {
  youth: [["year_long", "Year-long", "year_long"], ["fall", "Fall", "fall"], ["spring", "Spring", "spring"]],
  junior: [["fall_session_1", "Fall session 1", "fall"], ["fall_session_2", "Fall session 2", "fall"], ["spring_session_1", "Spring session 1", "spring"], ["spring_session_2", "Spring session 2", "spring"]],
};
function ByTerm({ classes, onPick }) {
  const groups = Object.entries(TERM_ROWS).map(([prog, terms]) => {
    const list = terms.map(([period, label, term]) => {
      const cs = classes.filter((c) => c.program === prog && c.offering_period === period);
      return { period, label, term, classes: cs.length, regs: cs.reduce((n, c) => n + c.enrolled, 0) };
    }).filter((r) => r.classes > 0);
    return { prog, name: prog === "youth" ? "Youth" : "Junior", list, total: list.reduce((n, r) => n + r.regs, 0), classes: list.reduce((n, r) => n + r.classes, 0) };
  }).filter((g) => g.list.length);
  const max = Math.max(1, ...groups.flatMap((g) => g.list.map((r) => r.regs)));
  const all = groups.reduce((n, g) => n + g.total, 0);
  return (
    <section aria-labelledby="by-term-h" className="rounded-2xl border border-brand-sand/40 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="by-term-h" className="text-sm font-extrabold text-brand-navy">Registrations by term</h2>
        <p className="text-xs text-brand-taupe"><span className="font-extrabold tabular-nums text-brand-navy">{fmt(all)}</span> in all · one per student in each class, so a 4-session Junior class counts 4 times</p>
      </div>
      <div className="mt-3 grid gap-x-8 gap-y-4 md:grid-cols-2">
        {groups.map((g) => (
          <div key={g.prog}>
            <button type="button" onClick={() => onPick(g.prog, "all")}
              className="focus-ring flex w-full items-baseline justify-between rounded-lg border-b border-brand-sand/30 pb-1 text-left hover:text-brand-navy">
              <span className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">{g.name}</span>
              <span className="text-xs text-brand-taupe"><span className="font-extrabold tabular-nums text-brand-navy">{fmt(g.total)}</span> in {fmt(g.classes)} classes</span>
            </button>
            <ul className="mt-1">
              {g.list.map((r) => (
                <li key={r.period}>
                  <button type="button" onClick={() => onPick(g.prog, r.term)} title={`Show ${g.name} ${r.term === "year_long" ? "year-long" : r.term} classes`}
                    className="focus-ring grid w-full grid-cols-[6.75rem_minmax(0,1fr)_2.5rem] sm:grid-cols-[7.5rem_minmax(0,1fr)_3rem_4.5rem] items-center gap-2 rounded-lg px-1 py-1 text-left hover:bg-brand-sky/10">
                    <span className="truncate text-xs font-bold text-brand-navy">{r.label}</span>
                    <span className="relative h-3 rounded-r-md bg-brand-sky/15" aria-hidden="true">
                      <span className="absolute inset-y-0 left-0 rounded-r-md bg-gradient-to-r from-brand-navy to-[#2f3f86]" style={{ width: `${(r.regs / max) * 100}%` }} />
                    </span>
                    <span className="text-right text-xs font-extrabold tabular-nums text-brand-navy">{fmt(r.regs)}</span>
                    <span className="hidden text-right text-[11px] tabular-nums text-brand-taupe sm:block">{fmt(r.classes)} {r.classes === 1 ? "class" : "classes"}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function Select({ label, value, onChange, options }) {
  return (
    <label className="inline-flex items-center gap-1.5 rounded-xl border border-brand-sand/60 bg-white py-1 pl-3 pr-1 text-xs font-bold text-brand-taupe">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="rounded-lg bg-transparent py-1 pr-1 text-xs font-extrabold text-brand-navy outline-none focus:ring-2 focus:ring-brand-sky/40">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

function Stat({ label, value, of, note }) {
  return (
    <div className="rounded-2xl border border-brand-sand/40 bg-white p-3.5 shadow-sm">
      <dt className="text-xs font-bold text-brand-taupe">{label}</dt>
      <dd className="mt-0.5 flex items-baseline gap-1.5">
        <span className="text-2xl font-extrabold tracking-tight tabular-nums text-brand-navy">{value}</span>
        {of != null && <span className="text-sm font-semibold tabular-nums text-brand-taupe">of {fmt(of)}</span>}
      </dd>
      {note && <dd className="mt-0.5 text-xs text-brand-taupe">{note}</dd>}
    </div>
  );
}

function StatusChip({ c }) {
  if (c.s.full)
    return <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-extrabold text-emerald-800"><CheckCircle2 size={12} /> Full{c.waitlisted ? ` · ${c.waitlisted} waiting` : ""}</span>;
  if (c.s.under)
    return <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-extrabold text-amber-800"><AlertTriangle size={12} /> Under 10</span>;
  if (c.s.open == null) return <span className="whitespace-nowrap text-[11px] font-bold text-brand-taupe">No limit</span>;
  return <span className="whitespace-nowrap text-[11px] font-bold text-brand-taupe">{c.s.open} open</span>;
}

// Horizontal bars on one shared scale: bar = registered, tick = class size, dashed = Youth minimum.
function FillChart({ rows, minYouth }) {
  const [tip, setTip] = useState(null);
  const wrap = useRef(null);
  // Scale to the registrations and ordinary class sizes; a few "100-seat" groups (Home Room, labs)
  // would squash every other bar, so their size shows as a label at the end instead.
  const sizes = rows.map((c) => c.max_enrollment).filter((m) => m != null && m <= 40);
  const maxVal = Math.max(10, ...rows.map((c) => c.enrolled), ...sizes);
  const top = Math.ceil((maxVal + 3) / 5) * 5; // a little headroom so the count beside the longest bar fits
  const step = top > 30 ? 10 : 5;
  const ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step);
  const pct = (v) => `${(v / top) * 100}%`;
  const hasYouth = rows.some((c) => c.program === "youth");

  const showTip = (e, c) => {
    const box = wrap.current?.getBoundingClientRect();
    const row = e.currentTarget.getBoundingClientRect();
    if (!box) return;
    setTip({ c, x: Math.min(row.left - box.left + 200, box.width - 250), y: row.bottom - box.top + 4 });
  };

  return (
    <div ref={wrap} className="relative rounded-2xl border border-brand-sand/40 bg-white p-4 sm:p-5" onMouseLeave={() => setTip(null)}>
      {/* Legend */}
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-brand-taupe">
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-5 rounded-r bg-gradient-to-r from-brand-navy to-[#2f3f86]" /> Registered students</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-5 rounded-r bg-brand-sky/30" /> Open seats</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3.5 w-0.5 bg-brand-taupe" /> Class size</span>
        {hasYouth && <span className="inline-flex items-center gap-1.5"><span className="h-3.5 border-l-[1.5px] border-dashed border-brand-taupe" /> Youth minimum ({minYouth})</span>}
        {rows.some((c) => c.max_enrollment != null && c.max_enrollment > top) && (
          <span className="inline-flex items-center gap-1.5"><span className="h-0 w-0 border-y-[5px] border-l-[6px] border-y-transparent border-l-brand-taupe" /> Class size is past the end of the scale (see the tooltip)</span>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-x-3 sm:grid-cols-[minmax(10rem,18rem)_minmax(0,1fr)_6.5rem]">
        {/* Axis */}
        <span className="hidden sm:block" />
        <div className="relative mb-1 h-4 text-[11px] tabular-nums text-brand-taupe">
          {ticks.map((t) => (
            <span key={t} className="absolute -translate-x-1/2" style={{ left: pct(t) }}>{t}</span>
          ))}
        </div>
        <span className="hidden sm:block" />

        {rows.map((c) => (
          <Row key={c.id} c={c} pct={pct} top={top} ticks={ticks} minYouth={minYouth} onEnter={(e) => showTip(e, c)} onFocus={(e) => showTip(e, c)} onLeave={() => setTip(null)} />
        ))}
      </div>

      {tip && (
        <div role="tooltip" className="pointer-events-none absolute z-10 w-60 rounded-xl border border-brand-sand/50 bg-white p-3 text-xs shadow-lg" style={{ left: Math.max(8, tip.x), top: tip.y }}>
          <p className="font-extrabold text-brand-navy">{tip.c.title}</p>
          <p className="text-brand-taupe">{PERIOD[tip.c.offering_period] ?? tip.c.offering_period} · {tip.c.program === "youth" ? "Youth" : "Junior"}{tip.c.catalog_group ? ` · ${tip.c.catalog_group}` : ""}</p>
          <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 tabular-nums text-brand-navy">
            <dt>Registered</dt><dd className="text-right font-bold">{tip.c.enrolled}</dd>
            <dt>Class size</dt><dd className="text-right font-bold">{tip.c.max_enrollment ?? "No limit"}</dd>
            {tip.c.s.open != null && (<><dt>Open seats</dt><dd className="text-right font-bold">{tip.c.s.open}</dd></>)}
            {tip.c.teacher_children > 0 && (<><dt>Teachers' children</dt><dd className="text-right font-bold">{tip.c.teacher_children}</dd></>)}
            {tip.c.held > 0 && (<><dt>Held while paying</dt><dd className="text-right font-bold">{tip.c.held}</dd></>)}
            {tip.c.waitlisted > 0 && (<><dt>Waitlist</dt><dd className="text-right font-bold">{tip.c.waitlisted}</dd></>)}
          </dl>
          {tip.c.teachers && <p className="mt-2 text-brand-taupe">Taught by {tip.c.teachers}</p>}
        </div>
      )}
    </div>
  );
}

function Row({ c, pct, top, ticks, minYouth, onEnter, onFocus, onLeave }) {
  const offScale = c.max_enrollment != null && c.max_enrollment > top;
  return (
    <>
      <div className="col-span-2 min-w-0 border-t border-brand-sand/20 pt-2 sm:col-span-1 sm:py-1.5 sm:pl-1" onMouseEnter={onEnter} tabIndex={0} onFocus={onFocus} onBlur={onLeave}>
        <p className="truncate text-xs font-bold text-brand-navy" title={c.title}>{c.title}</p>
        <p className="truncate text-[11px] text-brand-taupe">{PERIOD[c.offering_period] ?? c.offering_period}{c.teachers ? ` · ${c.teachers}` : ""}</p>
      </div>
      <div className="relative h-8 sm:h-9 sm:border-t sm:border-brand-sand/20" onMouseEnter={onEnter}>
        {c.max_enrollment != null && (
          <span className="absolute left-0 top-1/2 h-4 -translate-y-1/2 rounded-r-md bg-brand-sky/25" style={{ width: pct(Math.min(c.max_enrollment, top)) }} aria-hidden="true" />
        )}
        {ticks.map((t) => (
          <span key={t} className="absolute inset-y-0 w-px bg-brand-sand/25" style={{ left: pct(t) }} aria-hidden="true" />
        ))}
        {c.program === "youth" && (
          <span className="absolute inset-y-1 border-l-[1.5px] border-dashed border-brand-taupe/70" style={{ left: pct(minYouth) }} aria-hidden="true" />
        )}
        <span className="absolute left-0 top-1/2 h-4 -translate-y-1/2 rounded-r-md bg-gradient-to-r from-brand-navy to-[#2f3f86] shadow-[0_1px_2px_rgba(30,38,84,0.25)] transition-[width] duration-500" style={{ width: pct(c.enrolled) }} aria-hidden="true" />
        {c.max_enrollment != null && !offScale && (
          <span className="absolute top-1/2 h-6 w-0.5 -translate-y-1/2 bg-brand-taupe" style={{ left: pct(c.max_enrollment) }} aria-hidden="true" />
        )}
        {offScale && (
          <span className="absolute -right-0.5 top-1/2 h-0 w-0 -translate-y-1/2 border-y-[6px] border-l-[7px] border-y-transparent border-l-brand-taupe" title={`Class size ${c.max_enrollment}`} aria-hidden="true" />
        )}
        <span className="absolute top-1/2 -translate-y-1/2 pl-1.5 text-[11px] font-extrabold tabular-nums text-brand-navy"
          style={{ left: pct(c.enrolled) }}>
          {c.enrolled}
        </span>
        <span className="sr-only">{c.enrolled} registered{c.max_enrollment != null ? ` of ${c.max_enrollment}` : ", no limit"}</span>
      </div>
      <div className="py-2 text-right sm:border-t sm:border-brand-sand/20"><StatusChip c={c} /></div>
    </>
  );
}

function FillTable({ rows }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-brand-sand/40 bg-white">
      <table className="w-full min-w-[44rem] text-left text-sm">
        <thead className="bg-stone-50 text-xs font-extrabold uppercase tracking-wide text-brand-taupe">
          <tr>
            <th className="px-3 py-2.5">Class</th><th className="px-3 py-2.5">Term</th><th className="px-3 py-2.5">Teacher</th>
            <th className="px-3 py-2.5 text-right">Registered</th><th className="px-3 py-2.5 text-right">Size</th>
            <th className="px-3 py-2.5 text-right">Teachers' children</th><th className="px-3 py-2.5 text-right">Waitlist</th><th className="px-3 py-2.5">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-brand-sand/25 tabular-nums">
          {rows.map((c) => (
            <tr key={c.id}>
              <td className="px-3 py-2 font-bold text-brand-navy">{c.title}</td>
              <td className="px-3 py-2 text-brand-taupe">{PERIOD[c.offering_period] ?? c.offering_period}</td>
              <td className="px-3 py-2 text-brand-taupe">{c.teachers ?? "—"}</td>
              <td className="px-3 py-2 text-right font-bold text-brand-navy">{c.enrolled}</td>
              <td className="px-3 py-2 text-right text-brand-taupe">{c.max_enrollment ?? "No limit"}</td>
              <td className="px-3 py-2 text-right text-brand-taupe">{c.teacher_children}</td>
              <td className="px-3 py-2 text-right text-brand-taupe">{c.waitlisted}</td>
              <td className="px-3 py-2"><StatusChip c={c} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function downloadCsv(rows, year) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [["Class", "Program", "Term", "Teachers", "Registered", "Class size", "Open seats", "Teachers' children", "Waitlist", "Full", "Youth class under 10 students"]]
    .concat(rows.map((c) => [c.title, c.program, PERIOD[c.offering_period] ?? c.offering_period, c.teachers, c.enrolled, c.max_enrollment ?? "", c.s.open ?? "",
      c.teacher_children, c.waitlisted, c.s.full ? "yes" : "", c.s.under ? "yes" : ""]))
    .map((r) => r.map(esc).join(","));
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `class-fill-${year}.csv` });
  a.click();
  URL.revokeObjectURL(url);
}