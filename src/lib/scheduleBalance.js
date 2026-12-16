// Schedule balance: which classes overlap in time, for which age groups, and blocked hours.
// Used by the class proposal form (busy/open times) and the admin Schedule grid.

export const AGE_GROUPS = {
  junior: ["8 & Under", "9 through 11", "JR All Ages"],
  youth: ["Middle School", "High School", "All Youth"],
};

// Mixed groups count toward every group they cover.
const COVERS = {
  "8 & Under": ["8 & Under"],
  "9 through 11": ["9 through 11"],
  "JR All Ages": ["8 & Under", "9 through 11"],
  "Middle School": ["Middle School"],
  "High School": ["High School"],
  "All Youth": ["Middle School", "High School"],
};
export const BASE_GROUPS = ["8 & Under", "9 through 11", "Middle School", "High School"];
export const coveredGroups = (group) => COVERS[group] ?? [];
export const groupsOverlap = (a, b) => {
  const ca = coveredGroups(a);
  return coveredGroups(b).some((g) => ca.includes(g));
};

// Terms as quarters of the year, so youth terms and junior sessions can be compared.
const QUARTERS = {
  fall_session_1: ["F1"],
  fall_session_2: ["F2"],
  spring_session_1: ["S1"],
  spring_session_2: ["S2"],
  fall: ["F1", "F2"],
  spring: ["S1", "S2"],
  year_long: ["F1", "F2", "S1", "S2"],
};
export const quartersOf = (periods) => [...new Set((periods ?? []).flatMap((p) => QUARTERS[p] ?? []))];
export const periodsOverlap = (a, b) => {
  const qa = quartersOf(a);
  return quartersOf(b).some((q) => qa.includes(q));
};

export const TERMS = [
  { key: "F1", label: "Fall Session 1" },
  { key: "F2", label: "Fall Session 2" },
  { key: "S1", label: "Spring Session 1" },
  { key: "S2", label: "Spring Session 2" },
];
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const toMinutes = (hhmm) => {
  const [h, m] = String(hhmm || "").slice(0, 5).split(":").map(Number);
  return Number.isFinite(h) ? h * 60 + (m || 0) : null;
};
export function timeLabel(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}

// Meetings in one shape: { day, start, end } in minutes.
function span(m) {
  const day = m.day_of_week ?? m.dayOfWeek;
  const start = toMinutes(m.start_time ?? m.startTime);
  const dur = Number(m.duration_minutes ?? m.durationMinutes ?? 60);
  return start == null ? null : { day: Number(day), start, end: start + dur };
}
const overlaps = (a, b) => a && b && a.day === b.day && a.start < b.end && b.start < a.end;

// Everything scheduled, classes and pending proposals, in one list.
export function scheduledItems(load, { excludeProposalId } = {}) {
  return [...(load?.classes ?? []), ...(load?.proposals ?? []).filter((p) => p.id !== excludeProposalId)];
}

// For one meeting of a class being planned: blocked hours it touches, and other classes for the
// same age group(s) in overlapping terms at overlapping times.
export function meetingCheck(meeting, { ageGroup, periods }, load, opts = {}) {
  const me = span(meeting);
  if (!me) return { blocked: [], busy: [] };
  const blocked = (load?.blocked ?? [])
    .filter((b) => overlaps(me, { day: b.day_of_week, start: toMinutes(b.start_time), end: toMinutes(b.end_time) }))
    .map((b) => `${b.label || "No classes"} ${DAY_NAMES[b.day_of_week]}s ${timeLabel(toMinutes(b.start_time))}–${timeLabel(toMinutes(b.end_time))}`);
  const busy = !ageGroup
    ? []
    : scheduledItems(load, opts).filter(
        (item) =>
          item.age_group &&
          groupsOverlap(ageGroup, item.age_group) &&
          periodsOverlap(periods?.length ? periods : ["year_long"], item.periods) &&
          (item.meetings ?? []).some((m) => overlaps(me, span(m))),
      );
  return { blocked, busy };
}

// Hours to show on a grid: from the earliest class to the latest, at least 9 AM – 5 PM.
export function gridHours(load) {
  let lo = 9 * 60;
  let hi = 17 * 60;
  for (const item of scheduledItems(load)) {
    for (const m of item.meetings ?? []) {
      const s = span(m);
      if (!s) continue;
      lo = Math.min(lo, Math.floor(s.start / 60) * 60);
      hi = Math.max(hi, Math.ceil(s.end / 60) * 60);
    }
  }
  const hours = [];
  for (let t = lo; t < hi; t += 60) hours.push(t);
  return hours;
}

export function gridDays(load) {
  const days = new Set([1, 2, 3, 4]);
  for (const item of scheduledItems(load)) for (const m of item.meetings ?? []) days.add(Number(m.day_of_week));
  return [...days].filter((d) => d >= 1 && d <= 5).sort();
}

// Classes meeting in a one-hour cell, in a given term.
export function cellItems(load, day, hour, quarter, opts = {}) {
  const cell = { day, start: hour, end: hour + 60 };
  return scheduledItems(load, opts).filter(
    (item) => quartersOf(item.periods).includes(quarter) && (item.meetings ?? []).some((m) => overlaps(cell, span(m))),
  );
}

export function cellBlocked(load, day, hour) {
  const cell = { day, start: hour, end: hour + 60 };
  return (load?.blocked ?? []).find((b) => overlaps(cell, { day: b.day_of_week, start: toMinutes(b.start_time), end: toMinutes(b.end_time) })) || null;
}