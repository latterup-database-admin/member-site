import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import ScheduleGrid, { GROUP_STYLE } from "../classes/ScheduleGrid";
import { loadScheduleLoad } from "../../data/classSchedule";
import { DAY_NAMES, TERMS, coveredGroups, timeLabel } from "../../lib/scheduleBalance";

// Admin → Class Proposals → Schedule: how many classes each age group has at each hour, per term.
// Goal is 1 per age group per hour; more than 1 (or anything in a blocked hour) shows red.

const PERIOD_LABELS = {
  fall: "Fall", spring: "Spring", year_long: "Year Long",
  fall_session_1: "Fall Session 1", fall_session_2: "Fall Session 2",
  spring_session_1: "Spring Session 1", spring_session_2: "Spring Session 2",
};

export default function ClassScheduleBoard({ schoolYearId }) {
  const [load, setLoad] = useState(null);
  const [error, setError] = useState("");
  const [quarter, setQuarter] = useState("F1");
  const [program, setProgram] = useState("all");
  const [cell, setCell] = useState(null); // { day, hour, items }

  useEffect(() => {
    if (!schoolYearId) return;
    setLoad(null);
    setError("");
    setCell(null);
    loadScheduleLoad(schoolYearId).then(setLoad).catch((e) => setError(e.message));
  }, [schoolYearId]);

  useEffect(() => {
    if (!cell) return;
    const onKey = (e) => e.key === "Escape" && setCell(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cell]);

  const chip = (active) =>
    `rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${active ? "bg-brand-navy text-white" : "bg-white text-brand-navy ring-1 ring-brand-sand hover:bg-brand-sand/20"}`;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {TERMS.map((t) => (
          <button key={t.key} type="button" onClick={() => { setQuarter(t.key); setCell(null); }} className={chip(quarter === t.key)}>
            {t.label}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-brand-sand/60" />
        {[["all", "All"], ["junior", "Junior"], ["youth", "Youth"]].map(([key, label]) => (
          <button key={key} type="button" onClick={() => { setProgram(key); setCell(null); }}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${program === key ? "bg-brand-sky/40 text-brand-navy ring-1 ring-brand-sky" : "bg-white text-brand-navy ring-1 ring-brand-sand hover:bg-brand-sand/20"}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-brand-taupe">
        <span>Each hour shows how many classes each age group has.</span>
        <span className="inline-flex items-center gap-1.5"><span className="flex h-5 w-5 items-center justify-center rounded bg-brand-gold/25 text-[11px] font-extrabold text-[#7a5410] ring-1 ring-brand-gold/50">1</span> On target</span>
        <span className="inline-flex items-center gap-1.5"><span className="flex h-5 w-5 items-center justify-center rounded bg-red-500 text-[11px] font-extrabold text-white">2</span> Too many</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-4 w-6 rounded bg-[repeating-linear-gradient(135deg,#f3f1ee,#f3f1ee_3px,#e2ddd5_3px,#e2ddd5_6px)]" /> No classes</span>
        <span className="inline-flex items-center gap-1.5"><span className="rounded-full bg-stone-500 px-1 text-[9px] font-bold text-white">?</span> No age group</span>
      </div>
      <p className="text-xs text-brand-taupe">JR All Ages counts for 8 &amp; Under and 9–11; All Youth counts for Middle and High. Proposals waiting for review are included. Click an hour to see its classes.</p>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
      {!load && !error && <p className="flex items-center gap-2 text-sm text-brand-taupe"><Loader2 size={16} className="animate-spin" /> Loading…</p>}

      {load && (
        <div className="rounded-2xl border border-brand-sand/45 bg-white p-3 shadow-sm sm:p-4">
          <ScheduleGrid
            mode="admin"
            load={load}
            quarter={quarter}
            program={program}
            selected={cell}
            onCell={(day, hour, items) => setCell({ day, hour, items })}
          />
        </div>
      )}

      {cell && (
        <>
          <div className="fixed inset-0 z-40 bg-brand-navy/10" onClick={() => setCell(null)} aria-hidden="true" />
          <aside role="dialog" aria-label={`${DAY_NAMES[cell.day]} ${timeLabel(cell.hour)} classes`} className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-2 border-b border-brand-sand/40 p-5">
              <div>
                <h3 className="text-lg font-extrabold text-brand-navy">{DAY_NAMES[cell.day]} {timeLabel(cell.hour)}</h3>
                <p className="text-sm text-brand-taupe">{TERMS.find((t) => t.key === quarter)?.label} · {cell.items.length} {cell.items.length === 1 ? "class" : "classes"}</p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setCell(null)} className="rounded-lg p-1 text-brand-taupe hover:bg-brand-sand/20"><X size={18} /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {cell.items.length === 0 ? (
                <p className="text-sm text-brand-taupe">No classes at this time.</p>
              ) : (
                <ul className="space-y-2.5">
                  {cell.items.map((i) => (
                    <li key={i.id} className="rounded-xl border border-brand-sand/40 p-3 text-sm">
                      <p className="font-bold text-brand-navy">
                        {i.title}
                        {i.kind === "proposal" && <span className="ml-1.5 rounded-full bg-brand-gold/25 px-1.5 py-0.5 text-[10px] font-extrabold uppercase">Proposed</span>}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-brand-taupe">
                        {(coveredGroups(i.age_group).length ? coveredGroups(i.age_group) : [null]).map((g) =>
                          g ? (
                            <span key={g} className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ring-1 ${GROUP_STYLE[g].chip}`}>{g}</span>
                          ) : (
                            <span key="none" className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold">No age group</span>
                          ),
                        )}
                        <span>{(i.periods ?? []).map((p) => PERIOD_LABELS[p] || p).join(", ")}</span>
                      </p>
                      {i.teachers?.length > 0 && <p className="mt-0.5 text-xs text-brand-taupe">{i.teachers.join(", ")}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </>
      )}
    </section>
  );
}