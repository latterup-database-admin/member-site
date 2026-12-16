import { useMemo } from "react";
import {
  BASE_GROUPS,
  DAY_NAMES,
  cellBlocked,
  cellItems,
  coveredGroups,
  gridDays,
  gridHours,
  groupsOverlap,
  quartersOf,
  timeLabel,
} from "../../lib/scheduleBalance";

// A week grid (Mon–Thu by hour).
//  mode "teacher": open / busy / blocked for one age group and the chosen terms; click an open hour to use it.
//  mode "admin": colored age-group chips with counts for one term; click a cell to see its classes.

export const GROUP_STYLE = {
  "8 & Under": { short: "8 & U", chip: "bg-[#fde3e1] text-[#9b2c27] ring-[#f4716d]/40" },
  "9 through 11": { short: "9–11", chip: "bg-brand-gold/25 text-[#7a5410] ring-brand-gold/50" },
  "Middle School": { short: "Middle", chip: "bg-brand-sky/35 text-brand-navy ring-brand-sky" },
  "High School": { short: "High", chip: "bg-brand-navy/10 text-brand-navy ring-brand-navy/30" },
};

export default function ScheduleGrid({ load, mode = "admin", quarter = "F1", program = "all", ageGroup, periods, excludeProposalId, onPick, onCell, selected }) {
  const days = useMemo(() => gridDays(load), [load]);
  const hours = useMemo(() => gridHours(load), [load]);
  const quarters = mode === "teacher" ? (periods?.length ? quartersOf(periods) : ["F1", "F2", "S1", "S2"]) : [quarter];
  const opts = { excludeProposalId };
  const groups = program === "junior" ? BASE_GROUPS.slice(0, 2) : program === "youth" ? BASE_GROUPS.slice(2) : BASE_GROUPS;

  function renderCell(day, hour) {
    const blocked = cellBlocked(load, day, hour);
    const items = [...new Map(quarters.flatMap((q) => cellItems(load, day, hour, q, opts)).map((i) => [i.id, i])).values()];

    if (mode === "teacher") {
      if (blocked) {
        return (
          <div className="flex h-full min-h-[3rem] items-center justify-center rounded-lg bg-[repeating-linear-gradient(135deg,#f3f1ee,#f3f1ee_6px,#e9e5df_6px,#e9e5df_12px)] px-1 text-center text-[11px] font-bold text-brand-taupe">
            {blocked.label || "No classes"}
          </div>
        );
      }
      if (!ageGroup) return <div className="min-h-[3rem] rounded-lg bg-stone-50" />;
      const busy = items.filter((i) => i.age_group && groupsOverlap(ageGroup, i.age_group));
      if (busy.length) {
        return (
          <div
            title={busy.map((b) => b.title).join(", ")}
            className={`flex h-full min-h-[3rem] flex-col justify-center rounded-lg px-1.5 py-1 text-[11px] leading-tight ${busy.length > 1 ? "bg-red-50 text-red-800 ring-1 ring-red-200" : "bg-brand-gold/20 text-brand-navy ring-1 ring-brand-gold/40"}`}
          >
            <span className="font-extrabold">{busy.length === 1 ? "Busy" : `Busy · ${busy.length}`}</span>
            <span className="truncate">{busy[0].title}{busy.length > 1 ? ` +${busy.length - 1}` : ""}</span>
          </div>
        );
      }
      return (
        <button
          type="button"
          onClick={() => onPick?.(day, hour)}
          className="flex h-full min-h-[3rem] w-full items-center justify-center rounded-lg bg-emerald-50 text-[11px] font-extrabold text-emerald-800 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
          aria-label={`Use ${DAY_NAMES[day]} ${timeLabel(hour)}`}
        >
          Open
        </button>
      );
    }

    // admin: one fixed slot per age group, in the same place in every cell, so columns line up down the week.
    const shown = items.filter((i) => program === "all" || i.program === program);
    const counts = {};
    for (const i of shown) for (const g of coveredGroups(i.age_group)) counts[g] = (counts[g] || 0) + 1;
    const unknown = shown.filter((i) => !i.age_group).length;
    const over = blocked && shown.length > 0; // a class in a no-classes hour
    const isSel = selected && selected.day === day && selected.hour === hour;
    return (
      <button
        type="button"
        onClick={() => onCell?.(day, hour, shown)}
        title={shown.map((i) => i.title).join("\n") || undefined}
        className={`relative grid h-11 w-full items-center gap-1 rounded-lg px-1 transition ${
          blocked ? "bg-[repeating-linear-gradient(135deg,#f3f1ee,#f3f1ee_6px,#e9e5df_6px,#e9e5df_12px)]" : "bg-stone-50/70"
        } ${over ? "ring-2 ring-red-300" : "ring-1 ring-brand-sand/25"} ${isSel ? "!ring-2 !ring-brand-navy" : ""} hover:ring-brand-sky`}
        style={{ gridTemplateColumns: `repeat(${groups.length}, minmax(0, 1fr))` }}
      >
        {blocked && shown.length === 0 ? (
          <span className="text-center text-[11px] font-bold text-brand-taupe" style={{ gridColumn: "1 / -1" }}>{blocked.label || "No classes"}</span>
        ) : (
          groups.map((g) => {
            const n = counts[g] || 0;
            return (
              <span
                key={g}
                className={`flex h-7 items-center justify-center rounded-md text-xs font-extrabold tabular-nums ${
                  n === 0 ? "text-brand-sand/70" : n > 1 ? "bg-red-500 text-white" : `ring-1 ${GROUP_STYLE[g].chip}`
                }`}
              >
                {n === 0 ? "·" : n}
              </span>
            );
          })
        )}
        {unknown > 0 && (
          <span className="absolute -right-1 -top-1 rounded-full bg-stone-500 px-1 text-[9px] font-bold text-white" title="No age group">?{unknown > 1 ? unknown : ""}</span>
        )}
      </button>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-separate border-spacing-x-1.5 border-spacing-y-1 text-sm">
        <thead>
          <tr>
            <th className="w-16" />
            {days.map((d) => (
              <th key={d} className="pb-1 align-bottom">
                <span className="block text-xs font-extrabold uppercase tracking-wide text-brand-taupe">{DAY_NAMES[d]}</span>
                {mode === "admin" && (
                  <span className="mt-1 grid gap-1 px-1" style={{ gridTemplateColumns: `repeat(${groups.length}, minmax(0, 1fr))` }}>
                    {groups.map((g) => (
                      <span key={g} className={`rounded px-0.5 py-0.5 text-[10px] font-bold leading-none ring-1 ${GROUP_STYLE[g].chip}`}>{GROUP_STYLE[g].short}</span>
                    ))}
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {hours.map((h) => (
            <tr key={h}>
              <td className="whitespace-nowrap pr-1 text-right align-middle text-xs font-semibold tabular-nums text-brand-taupe">{timeLabel(h)}</td>
              {days.map((d) => (
                <td key={d} className="align-top">{renderCell(d, h)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}