import { AlertTriangle, Clock } from "lucide-react";
import { periodLabel } from "../../data/classes";
import {
  clockLabel,
  formatClassMeetingRow,
  localSlot,
  userIsOnClassTime,
  zoneLabel,
  zoneLongName,
} from "../../lib/classTime";

// Shared weekly calendar + helpers for the Class Planner and the dashboard.
// Classes use the shape returned by get_my_class_plans, plus a `kind`:
// "enrolled" | "planned" | "waitlisted".

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const PERIOD_ORDER = [
  "year_long",
  "fall", "fall_session_1", "fall_session_2",
  "spring", "spring_session_1", "spring_session_2",
];
const JUNIOR_SESSIONS = ["fall_session_1", "fall_session_2", "spring_session_1", "spring_session_2"];

// ---------- helpers ----------

export const toMinutes = (t) => {
  const [h = 0, m = 0] = String(t || "0:0").split(":").map(Number);
  return h * 60 + m;
};

export function timeLabel(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h >= 12 ? "PM" : "AM"}`;
}

// Member's time zone, with Eastern time in parentheses when different.
export const meetingText = (m) => formatClassMeetingRow(m);

export const periodSort = (a, b) => PERIOD_ORDER.indexOf(a) - PERIOD_ORDER.indexOf(b);

// What part of the year a period covers, in Junior-session-sized pieces.
const PERIOD_PARTS = {
  year_long: ["f1", "f2", "s1", "s2"],
  fall: ["f1", "f2"],
  spring: ["s1", "s2"],
  fall_session_1: ["f1"],
  fall_session_2: ["f2"],
  spring_session_1: ["s1"],
  spring_session_2: ["s2"],
};

// Uses real dates when both classes have them; otherwise compares their terms.
export function datesOverlap(a, b) {
  const haveDates = a.starts_on && a.ends_on && b.starts_on && b.ends_on;
  if (!haveDates && a.offering_period && b.offering_period) {
    const aParts = PERIOD_PARTS[a.offering_period] || [a.offering_period];
    const bParts = PERIOD_PARTS[b.offering_period] || [b.offering_period];
    return aParts.some((p) => bParts.includes(p));
  }
  const aStart = a.starts_on || "0000-01-01";
  const aEnd = a.ends_on || "9999-12-31";
  const bStart = b.starts_on || "0000-01-01";
  const bEnd = b.ends_on || "9999-12-31";
  return aStart <= bEnd && bStart <= aEnd;
}

export function classesConflict(a, b) {
  if (a.class_offering_id === b.class_offering_id || !datesOverlap(a, b)) return false;
  return (a.meetings || []).some((ma) =>
    (b.meetings || []).some((mb) => {
      if (ma.day_of_week !== mb.day_of_week) return false;
      const aStart = toMinutes(ma.start_time);
      const bStart = toMinutes(mb.start_time);
      return aStart < bStart + mb.duration_minutes && bStart < aStart + ma.duration_minutes;
    }),
  );
}

// Terms to view: every period used, except year-long classes, which show in every term.
// Youth: Fall + Spring. Junior: all four sessions. (Year-long classes show in every term.)
export function termsFor(classes, program) {
  const prog = program || classes.find((c) => c.program)?.program;
  if (prog === "junior") return [...JUNIOR_SESSIONS];
  if (prog === "youth") return ["fall", "spring"];
  const periods = [...new Set(classes.map((c) => c.offering_period).filter((p) => p && p !== "year_long"))];
  periods.sort(periodSort);
  return periods.length ? periods : ["year_long"];
}

// Two periods share any part of the year (a Youth "fall" term includes Junior Fall Session 1 and 2, and the reverse).
export function periodsOverlap(a, b) {
  const pa = PERIOD_PARTS[a] || [];
  const pb = PERIOD_PARTS[b] || [];
  return a === b || pa.some((x) => pb.includes(x));
}

// Classes from the other program show too (a Youth student in a Junior session class, or the reverse).
export const inTerm = (c, term) => periodsOverlap(c.offering_period, term);

// "All sessions" / "Fall Session 1 · Fall Session 2" etc.
export function sessionsLabel(periods) {
  const unique = [...new Set(periods)].sort(periodSort);
  if (JUNIOR_SESSIONS.every((p) => unique.includes(p))) return "All sessions";
  if (unique.length === 2 && unique.includes("fall_session_1") && unique.includes("fall_session_2")) return "Fall (both sessions)";
  if (unique.length === 2 && unique.includes("spring_session_1") && unique.includes("spring_session_2")) return "Spring (both sessions)";
  return unique.map(periodLabel).join(" · ");
}

// Youth length badge: Year long / Fall only / Spring only. Junior sessions get none.
export function lengthBadge(period) {
  if (period === "year_long") return { label: "Year long", className: "bg-brand-sand/30 text-brand-navy" };
  if (period === "fall") return { label: "Fall only", className: "bg-brand-gold/25 text-brand-navy" };
  if (period === "spring") return { label: "Spring only", className: "bg-brand-sky/30 text-brand-navy" };
  return null;
}

export function LengthBadge({ period, className = "" }) {
  const badge = lengthBadge(period);
  if (!badge) return null;
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${badge.className} ${className}`}>
      {badge.label}
    </span>
  );
}

// One color-coded badge for when a class runs: "Year Long", "Spring", "All sessions", etc.
export function PeriodBadge({ periods, className = "" }) {
  const list = [...new Set((periods || []).filter(Boolean))];
  if (!list.length) return null;
  const allFall = list.every((p) => p.startsWith("fall"));
  const allSpring = list.every((p) => p.startsWith("spring"));
  const color = list.includes("year_long")
    ? "bg-brand-sand/30 text-brand-navy"
    : allFall
      ? "bg-brand-gold/25 text-brand-navy"
      : allSpring
        ? "bg-brand-sky/30 text-brand-navy"
        : "bg-brand-junior/15 text-[#aa413e]";
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${color} ${className}`}>
      {sessionsLabel(list)}
    </span>
  );
}

// Combine the same class across Junior sessions (same title + same meeting times).
export function groupAcrossSessions(classes) {
  const groups = new Map();
  for (const c of classes) {
    const meetingKey = (c.meetings || [])
      .map((m) => `${m.day_of_week}-${m.start_time}-${m.duration_minutes}`)
      .sort()
      .join("|");
    const key = `${c.program}|${c.title}|${meetingKey}`;
    if (!groups.has(key)) groups.set(key, { ...c, periods: [], offerings: [] });
    const g = groups.get(key);
    g.periods.push(c.offering_period);
    g.offerings.push(c);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, periods: [...new Set(g.periods)].sort(periodSort) }))
    .sort((a, b) => periodSort(a.periods[0], b.periods[0]) || a.title.localeCompare(b.title));
}

// ---------- which term to show first ----------

const todayEastern = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

// When a term ends: the school's calendar date for that term (if provided); otherwise the
// latest end date of its own (not year-long) classes; otherwise Dec 31 for fall terms and
// Jun 30 for spring terms of the school year (e.g. "2026-2027").
// `calendar` = [{ program, period, ends_on }] from get_my_class_plans.
export function termEnd(term, classes, yearName, calendar = [], program) {
  const cal = calendar.find((c) => c.period === term && (!program || c.program === program));
  if (cal?.ends_on) return cal.ends_on;
  const own = classes.filter((c) => c.offering_period === term);
  const ends = own.map((c) => c.ends_on).filter(Boolean).sort();
  if (ends.length) return ends[ends.length - 1];
  const [y1, y2] = String(yearName || "").split(/[-–]/).map(Number);
  if (!y1) return null;
  return String(term).startsWith("fall") ? `${y1}-12-31` : `${y2 || y1 + 1}-06-30`;
}

// First term that hasn't ended yet (the last term once the year is over).
// Same rule the printable schedule uses to pick semesters.
export function defaultTerm(terms, classes, yearName, calendar = [], program) {
  const now = todayEastern();
  return terms.find((t) => {
    const end = termEnd(t, classes, yearName, calendar, program);
    return !end || end >= now;
  }) ?? terms[terms.length - 1];
}

// ---------- color rules (same as the catalog calendar) ----------

// Left edge color by audience: Junior, Middle School, High School, other Youth.
export function audienceOf(c) {
  if (c.program === "junior") return "Junior";
  if (c.catalog_group === "Middle School") return "Middle School";
  if (c.catalog_group === "High School") return "High School";
  return "Youth";
}

const AUDIENCE_EDGE = {
  Junior: "border-l-brand-junior",
  "Middle School": "border-l-brand-sky",
  "High School": "border-l-brand-gold",
  Youth: "border-l-brand-sand",
};
const AUDIENCE_SWATCH = {
  Junior: "bg-brand-junior",
  "Middle School": "bg-brand-sky",
  "High School": "bg-brand-gold",
  Youth: "bg-brand-sand",
};

function classType(category) {
  const v = String(category ?? "").toLowerCase();
  if (v.includes("core")) return "Core";
  if (v.includes("elective")) return "Elective";
  if (v.includes("enrichment")) return "Enrichment";
  return null;
}

const TYPE_STYLE = {
  Core: "bg-brand-navy/10 text-brand-navy ring-1 ring-brand-navy/20",
  Elective: "bg-brand-sky/20 text-brand-navy ring-1 ring-brand-sky/35",
  Enrichment: "bg-brand-gold/20 text-brand-navy ring-1 ring-brand-gold/35",
};

export function TypeBadge({ category }) {
  const type = classType(category);
  if (!type) return null;
  return (
    <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide ${TYPE_STYLE[type]}`}>
      {type}
    </span>
  );
}

// ---------- components ----------

// Class list used on the dashboard, the print view and anywhere a schedule is summarized.
// `classes` should be all of the student's classes so a class shows its full span
// ("All sessions", "Fall (both sessions)"); `show` limits which periods are listed.
export function ClassListTable({ classes, compact = false, show, renderAction, onSelect }) {
  const groups = groupAcrossSessions(classes).filter(
    (g) => !show || g.periods.some((p) => p === "year_long" || show(p)),
  );
  if (!groups.length) return null;
  const pad = compact ? "py-1.5" : "py-2";
  return (
    <div className="overflow-x-auto">
      <table className={`w-full border-collapse ${compact ? "text-xs" : "text-sm"}`}>
        <thead>
          <tr className="border-b-2 border-brand-sand text-left text-[10px] uppercase tracking-wide text-brand-taupe">
            <th className={`${pad} pr-3 font-extrabold`}>Class</th>
            <th className={`${pad} pr-3 font-extrabold`}>Teacher</th>
            <th className={`${pad} pr-3 font-extrabold`}>When</th>
            <th className={`${pad} font-extrabold`}>Meets</th>
            {renderAction && <th className={pad}><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {groups.map((c) => (
            <tr key={c.offerings.map((o) => o.class_offering_id).join("-")} className="border-b border-brand-sand/50 align-top">
              <td className={`${pad} pr-3 text-brand-navy`}>
                {onSelect ? (
                  <button type="button" onClick={() => onSelect(c.offerings[0])} className="focus-ring rounded text-left font-semibold underline decoration-brand-sand underline-offset-2 hover:decoration-brand-navy">
                    {c.title}
                  </button>
                ) : (
                  <span className="font-semibold">{c.title}</span>
                )}{" "}
                <TypeBadge category={c.category} />
              </td>
              <td className={`${pad} pr-3 text-brand-taupe`}>
                {(c.instructors || []).map((i) => i.name).join(", ") || "—"}
              </td>
              <td className={`${pad} pr-3`}><PeriodBadge periods={c.periods} /></td>
              <td className={`${pad} text-brand-taupe`}>
                {c.meetings?.length ? c.meetings.map(meetingText).join("; ") : "No set meeting time"}
              </td>
              {renderAction && <td className={`${pad} pl-3 text-right`}>{renderAction(c)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ScheduleLegend({ kinds = ["enrolled", "planned", "waitlisted", "conflict"] }) {
  const items = {
    enrolled: [<span key="s" className="h-3 w-4 rounded-sm border border-brand-sand bg-white" />, "Registered"],
    planned: [<span key="s" className="h-3 w-4 rounded-sm border border-brand-sky bg-brand-sky/40" />, "Planned"],
    waitlisted: [<span key="s" className="h-3 w-4 rounded-sm border border-dashed border-brand-taupe bg-white" />, "Waitlisted"],
    conflict: [<span key="s" className="h-3 w-4 rounded-sm border-2 border-red-600 bg-brand-sky/40" />, "Time conflict"],
  };
  return (
    <div className="mt-3 flex flex-wrap gap-4 text-xs text-brand-taupe">
      {kinds.map((k) => (
        <span key={k} className="flex items-center gap-1.5">{items[k][0]} {items[k][1]}</span>
      ))}
    </div>
  );
}

// Busy hours get full height; empty hours shrink to a thin row.
function rowLayout(dayStart, dayEnd, blocks, print, printHeight = 480) {
  const rows = [];
  for (let t = dayStart; t < dayEnd; t += 60) {
    rows.push({ start: t, busy: blocks.some((b) => b.start < t + 60 && b.end > t) });
  }
  const emptyH = 22;
  const busyCount = rows.filter((r) => r.busy).length || 1;
  const emptyCount = rows.length - rows.filter((r) => r.busy).length;
  const busyH = print
    ? Math.max(44, Math.min(100, (printHeight - emptyCount * emptyH) / busyCount))
    : 76;
  let y = 0;
  for (const r of rows) {
    r.top = y;
    r.height = r.busy ? busyH : emptyH;
    y += r.height;
  }
  const yAt = (min) => {
    for (const r of rows) {
      if (min <= r.start + 60) return r.top + ((min - r.start) / 60) * r.height;
    }
    return y;
  };
  return { rows, total: y, yAt };
}

export default function WeeklySchedule({ classes, conflicts = {}, emptyText = "No classes in this term yet.", print = false, printHeight = 480, showNote = true, onSelect }) {
  const timed = classes.filter((c) => c.meetings?.length);
  const flexible = classes.filter((c) => !c.meetings?.length);

  const blocks = timed.flatMap((c) =>
    c.meetings.map((m, i) => {
      const slot = localSlot(m); // shown in the member's time zone
      return {
        key: `${c.kind}-${c.class_offering_id}-${i}`,
        day: slot.day,
        start: slot.minutes,
        end: slot.minutes + m.duration_minutes,
        etStart: toMinutes(m.start_time),
        item: c,
      };
    }),
  );

  if (blocks.length === 0 && flexible.length === 0) {
    return <p className="mt-4 text-sm text-brand-taupe">{emptyText}</p>;
  }

  const days = [...new Set([1, 2, 3, 4, ...blocks.map((b) => b.day)])].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const dayStart = blocks.length ? Math.floor(Math.min(...blocks.map((b) => b.start)) / 60) * 60 : 9 * 60;
  const dayEnd = blocks.length ? Math.ceil(Math.max(...blocks.map((b) => b.end)) / 60) * 60 : 15 * 60;
  const { rows, total, yAt } = rowLayout(dayStart, dayEnd, blocks, print, printHeight);
  const audiences = [...new Set(classes.map(audienceOf))];
  const showEt = !userIsOnClassTime();

  return (
    <div className="mt-4">
      {blocks.length > 0 && (
        <div className={print ? "" : "overflow-x-auto"}>
          <div
            className={print ? "grid" : "grid min-w-[560px]"}
            style={{ gridTemplateColumns: `4.25rem repeat(${days.length}, minmax(0, 1fr))` }}
          >
            <div className="border-b-2 border-brand-gold" />
            {days.map((d) => (
              <div key={d} className="border-b-2 border-brand-gold pb-1.5 text-center text-xs font-bold uppercase tracking-wide text-brand-taupe">
                {DAY_NAMES[d]}
              </div>
            ))}

            {/* Time labels */}
            <div className="relative" style={{ height: total }}>
              {rows.map((r) => (
                <span
                  key={r.start}
                  className={`absolute right-2 text-right text-[11px] font-bold text-brand-navy ${r.busy ? "" : "opacity-60"}`}
                  style={{ top: r.top + 3 }}
                >
                  {timeLabel(r.start)}
                </span>
              ))}
            </div>

            {days.map((d) => (
              <div key={d} className="relative border-l border-brand-sand/50" style={{ height: total }}>
                {rows.map((r) => (
                  <div
                    key={r.start}
                    className={`absolute inset-x-0 border-t border-brand-sand/50 ${r.busy ? "" : "bg-stone-50/60"}`}
                    style={{ top: r.top, height: r.height }}
                  />
                ))}
                {blocks.filter((b) => b.day === d).map((b) => {
                  const overlapping = blocks.filter((o) => o.day === d && o.start < b.end && b.start < o.end && datesOverlap(o.item, b.item));
                  const col = overlapping.indexOf(b);
                  const width = 100 / overlapping.length;
                  const split = overlapping.length > 1; // side-by-side: keep it to name + time
                  const conflict = b.item.kind === "planned" && conflicts[b.item.class_offering_id];
                  const top = yAt(b.start);
                  const height = Math.max(yAt(b.end) - top - 4, 20);
                  const roomy = height >= 52;
                  const kindStyle = conflict
                    ? "border-2 border-red-600 bg-brand-sky/30"
                    : {
                        enrolled: "border-brand-sand/70 bg-white",
                        planned: "border-brand-sky bg-brand-sky/30",
                        waitlisted: "border-dashed border-brand-taupe/70 bg-white opacity-80",
                      }[b.item.kind];
                  const badge = lengthBadge(b.item.offering_period);
                  const clickable = Boolean(onSelect) && !print;
                  const Block = clickable ? "button" : "div";
                  return (
                    <Block
                      key={b.key}
                      {...(clickable ? { type: "button", onClick: () => onSelect(b.item) } : {})}
                      title={`${b.item.title}${badge ? ` (${badge.label})` : ""} · ${clockLabel(b.start)}–${clockLabel(b.end)} ${zoneLabel()}${showEt ? ` (${clockLabel(b.etStart)} ET)` : ""}`}
                      className={`absolute overflow-hidden rounded-md border border-l-4 px-1.5 py-1 text-left leading-tight text-brand-navy ${clickable ? "focus-ring flex cursor-pointer flex-col justify-start transition hover:z-10 hover:shadow-md hover:ring-2 hover:ring-brand-sky/60" : ""} ${conflict ? "border-l-red-600" : AUDIENCE_EDGE[audienceOf(b.item)]} ${kindStyle} ${print ? "text-xs" : "text-[11px] shadow-sm"}`}
                      style={{ top: top + 2, height, left: `calc(${col * width}% + 3px)`, width: `calc(${width}% - 6px)` }}
                    >
                      <span className="block font-extrabold">
                        {conflict && (
                          <AlertTriangle size={11} className="mr-0.5 inline -translate-y-px text-red-600" aria-label="Time conflict" />
                        )}
                        {b.item.title}
                      </span>
                      {roomy && !split && (b.item.category || b.item.kind === "waitlisted" || (!print && badge)) && (
                        <span className="mt-0.5 flex flex-wrap items-center gap-1">
                          <TypeBadge category={b.item.category} />
                          {!print && badge && <span className="text-[9px] font-bold uppercase text-brand-taupe">{badge.label}</span>}
                          {b.item.kind === "waitlisted" && <span className="text-[9px] font-extrabold uppercase text-brand-taupe">Waitlist</span>}
                        </span>
                      )}
                      <span className="mt-0.5 block font-bold">
                        {clockLabel(b.start)} {zoneLabel()}
                        {showEt && !split && <span className="ml-1 font-normal text-brand-taupe">({timeLabel(b.etStart)} ET)</span>}
                      </span>
                    </Block>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {blocks.length > 0 && showNote && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-brand-taupe">
          <span>
            Times are in your time zone ({zoneLongName()}).
            {showEt && " Eastern time is in parentheses."}
          </span>
          {audiences.length > 1 && (
            <span className="flex flex-wrap items-center gap-3">
              {audiences.map((a) => (
                <span key={a} className="flex items-center gap-1">
                  <span className={`h-3 w-1.5 rounded-sm ${AUDIENCE_SWATCH[a]}`} /> {a}
                </span>
              ))}
            </span>
          )}
        </div>
      )}

      {flexible.length > 0 && (
        <div className="mt-4 rounded-xl bg-brand-sand/10 p-3 break-inside-avoid">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-brand-taupe">
            <Clock size={14} /> No set meeting time
          </p>
          <ul className="mt-1 space-y-0.5 text-sm text-brand-navy">
            {flexible.map((c) => (
              <li key={`${c.kind}-${c.class_offering_id}`} className="flex flex-wrap items-center gap-2">
                {onSelect && !print ? (
                  <button type="button" onClick={() => onSelect(c)} className="focus-ring rounded font-semibold underline decoration-brand-sand underline-offset-2 hover:decoration-brand-navy">
                    {c.title}
                  </button>
                ) : (
                  c.title
                )}
                <TypeBadge category={c.category} />
                <LengthBadge period={c.offering_period} />
                {c.kind !== "enrolled" && <span className="text-xs text-brand-taupe">({c.kind})</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}