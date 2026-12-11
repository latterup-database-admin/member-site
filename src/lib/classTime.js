// Class meeting times are stored in Eastern time (class_meetings.timezone).
// Members see them in their own time zone, with the Eastern time alongside when it differs.

export const CLASS_TIME_ZONE = "America/New_York";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const SHORT_ZONES = {
  EST: "ET", EDT: "ET", CST: "CT", CDT: "CT", MST: "MT", MDT: "MT",
  PST: "PT", PDT: "PT", AKST: "AKT", AKDT: "AKT", HST: "HT",
};

export function userTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || CLASS_TIME_ZONE;
  } catch {
    return CLASS_TIME_ZONE;
  }
}

// Minutes the zone is ahead of UTC at a given moment.
function offsetMinutes(timeZone, date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"));
  const exact = Date.UTC(
    date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(),
  );
  return Math.round((asUtc - exact) / 60000);
}

// "CT", "ET", or the zone's short name (e.g. "GMT+1").
export function zoneLabel(timeZone = userTimeZone(), date = new Date()) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName")?.value || "";
  return SHORT_ZONES[name] || name;
}

export function zoneLongName(timeZone = userTimeZone(), date = new Date()) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "long" })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName")?.value || timeZone;
  return name.replace(/ (Standard|Daylight) /, " ");
}

export function userIsOnClassTime(date = new Date()) {
  return offsetMinutes(userTimeZone(), date) === offsetMinutes(CLASS_TIME_ZONE, date);
}

const toMinutes = (t) => {
  const [h = 0, m = 0] = String(t || "0:0").split(":").map(Number);
  return h * 60 + m;
};

const toTimeString = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00`;

export function clockLabel(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

// Move a weekly meeting from its stored zone into the member's zone (day can change).
function shift(dayOfWeek, startMinutes, fromZone, toZone, date = new Date()) {
  let minutes = startMinutes + offsetMinutes(toZone, date) - offsetMinutes(fromZone, date);
  let day = Number(dayOfWeek);
  while (minutes < 0) { minutes += 1440; day = (day + 6) % 7; }
  while (minutes >= 1440) { minutes -= 1440; day = (day + 1) % 7; }
  return { day, minutes };
}

// Catalog meeting (camelCase) → same shape in the member's zone, keeping the Eastern values.
export function localizeMeeting(meeting) {
  if (!meeting) return meeting;
  if (meeting.etStartTime) return meeting; // already localized
  const from = meeting.timezone || CLASS_TIME_ZONE;
  const { day, minutes } = shift(meeting.dayOfWeek, toMinutes(meeting.startTime), from, userTimeZone());
  return {
    ...meeting,
    dayOfWeek: day,
    startTime: toTimeString(minutes),
    etDayOfWeek: meeting.dayOfWeek,
    etStartTime: meeting.startTime,
  };
}

// Planner/dashboard meeting (snake_case, Eastern) → day + start minutes in the member's zone.
export function localSlot(meeting) {
  const from = meeting.timezone || CLASS_TIME_ZONE;
  return shift(meeting.day_of_week, toMinutes(meeting.start_time), from, userTimeZone());
}

// "Tuesday · 10:00 AM CT (11:00 AM ET)" — Eastern part only when the member isn't on Eastern time.
export function formatClassMeeting({ dayOfWeek, startTime, etDayOfWeek, etStartTime, durationMinutes }, { shortDays = false } = {}) {
  const dayName = (d) => (shortDays ? DAY_NAMES[d]?.slice(0, 3) : DAY_NAMES[d]) || "";
  const local = `${dayName(dayOfWeek)} · ${clockLabel(toMinutes(startTime))} ${zoneLabel()}`;
  const et =
    etStartTime && !userIsOnClassTime()
      ? ` (${etDayOfWeek !== dayOfWeek ? `${dayName(etDayOfWeek)} ` : ""}${clockLabel(toMinutes(etStartTime))} ET)`
      : "";
  const duration = durationMinutes && durationMinutes !== 60 ? ` · ${durationMinutes} min` : "";
  return `${local}${et}${duration}`;
}

// Snake_case version for planner/dashboard data.
export function formatClassMeetingRow(meeting, options) {
  return formatClassMeeting(
    localizeMeeting({
      dayOfWeek: meeting.day_of_week,
      startTime: meeting.start_time,
      durationMinutes: meeting.duration_minutes,
      timezone: meeting.timezone,
    }),
    options,
  );
}