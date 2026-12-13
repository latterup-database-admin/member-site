import { useMemo, useState } from "react";
import { Clock3 } from "lucide-react";
import { periodLabel } from "../../data/classes";
import { AUDIENCES, audience } from "../../lib/classAudience";
import AudienceBadge from "./AudienceBadge";
import { periodsOverlap } from "./WeeklySchedule";
import { userIsOnClassTime, zoneLabel } from "../../lib/classTime";

const TERMS = [
  ["all", "All year"],
  ["fall_session_1", "Fall 1"],
  ["fall_session_2", "Fall 2"],
  ["spring_session_1", "Spring 1"],
  ["spring_session_2", "Spring 2"],
];

const SHORT_PERIOD = {
  fall: "Fall", spring: "Spring", year_long: "Year Long",
  fall_session_1: "Fall 1", fall_session_2: "Fall 2", spring_session_1: "Spring 1", spring_session_2: "Spring 2",
};

const ROW_WITH_CLASSES = 84; // px, minimum for an hour that has classes
const EMPTY_ROW = 28; // px, an hour with nothing in it

export default function ClassCatalogCalendar({ offerings, onOpen }) {
  const [term, setTerm] = useState("all");

  const flexible = offerings.filter((course) => course.scheduleMode === "flexible");

  const entries = useMemo(
    () =>
      buildCalendarEntries(offerings.filter((course) => course.scheduleMode !== "flexible")).filter(
        (e) => term === "all" || e.periods.some((p) => periodsOverlap(p, term)),
      ),
    [offerings, term],
  );

  const days = [...new Set(entries.map(({ meeting }) => meeting.dayOfWeek))].sort((a, b) => dayOrder(a) - dayOrder(b));
  const startHours = entries.map(({ meeting }) => Number(String(meeting.startTime).split(":")[0]));
  const firstHour = startHours.length ? Math.min(...startHours) : 8;
  const lastHour = startHours.length ? Math.max(...startHours) : 17;
  const hours = [];
  for (let hour = firstHour; hour <= lastHour; hour += 1) hours.push(hour);

  const inCell = (day, hour) =>
    entries
      .filter(({ meeting }) => meeting.dayOfWeek === day && Number(String(meeting.startTime).split(":")[0]) === hour)
      .sort((a, b) => String(a.meeting.startTime).localeCompare(String(b.meeting.startTime)) || a.course.title.localeCompare(b.course.title));

  const usedAudiences = [...new Set(entries.map((e) => audienceKeyOf(e.offering)))];
  const zone = zoneLabel();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl border border-brand-sand/50 bg-white p-1" role="tablist" aria-label="Session">
          {TERMS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={term === value}
              onClick={() => setTerm(value)}
              className={`rounded-lg px-3 py-1.5 text-sm font-bold transition ${
                term === value ? "bg-brand-navy text-white" : "text-brand-navy hover:bg-brand-sand/15"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-brand-taupe">
          {Object.entries(AUDIENCES)
            .filter(([key]) => usedAudiences.includes(key))
            .map(([key, a]) => (
              <span key={key} className="inline-flex items-center gap-1.5">
                <span className={`h-3 w-1 rounded-full ${a.accent}`} />
                {a.label}
              </span>
            ))}
        </div>
      </div>

      <p className="text-xs text-brand-taupe">
        Times are in your time zone ({zone}){userIsOnClassTime() ? "" : "; class times are set in Eastern Time"}.
        {term !== "all" && " Youth semester and year-long classes show in each session they meet."}
      </p>

      {entries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-brand-sand/60 px-4 py-6 text-center text-sm text-brand-taupe">
          No classes with a set meeting time match these filters for this session.
        </p>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-brand-sand/45 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <div
              className="min-w-[880px]"
              style={{ display: "grid", gridTemplateColumns: `72px repeat(${days.length}, minmax(170px, 1fr))` }}
            >
              <div className="border-b border-r border-brand-sand/35 bg-stone-50" />
              {days.map((day) => (
                <div key={day} className="border-b border-r border-brand-sand/35 bg-stone-50 px-3 py-2.5 text-center text-sm font-extrabold text-brand-navy last:border-r-0">
                  {dayLabel(day)}
                </div>
              ))}

              {hours.flatMap((hour) => {
                const rowHasClasses = days.some((day) => inCell(day, hour).length > 0);
                return [
                  <div
                    key={`label-${hour}`}
                    style={{ minHeight: rowHasClasses ? ROW_WITH_CLASSES : EMPTY_ROW }}
                    className="border-b border-r border-brand-sand/30 bg-stone-50 px-2 py-2 text-right text-xs font-bold text-brand-taupe"
                  >
                    {formatHour(hour)}
                  </div>,
                  ...days.map((day) => {
                    const classes = inCell(day, hour);
                    return (
                      <div key={`${hour}-${day}`} className="space-y-2 border-b border-r border-brand-sand/30 p-2 last:border-r-0">
                        {classes.map(({ course, offering, meeting, periods }) => (
                          <button
                            key={`${course.id}-${day}-${meeting.startTime}`}
                            type="button"
                            onClick={() => onOpen(course)}
                            title={`${course.title} · ${audience(offering).label}`}
                            className={`focus-ring block w-full rounded-lg border-l-4 bg-stone-50 px-2.5 py-2 text-left transition hover:bg-brand-sky/10 ${audience(offering).border}`}
                          >
                            <span className="block text-[11px] font-bold text-brand-taupe">{formatTime(meeting.startTime)}</span>
                            <span className="mt-0.5 block text-[13px] font-extrabold leading-snug text-brand-navy">{course.title}</span>
                            <span className="mt-1 block text-[11px] font-semibold leading-snug text-brand-taupe">
                              {[audience(offering).short, sessionText(periods, term)].filter(Boolean).join(" · ")}
                            </span>
                          </button>
                        ))}
                      </div>
                    );
                  }),
                ];
              })}
            </div>
          </div>
        </section>
      )}

      {flexible.length > 0 && (
        <section className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-sky/30 bg-brand-sky/5 px-3 py-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-brand-navy">
            <Clock3 size={14} /> Flexible / anytime:
          </span>
          {flexible.map((course) => (
            <button
              key={course.id}
              type="button"
              onClick={() => onOpen(course)}
              className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-brand-sky/40 bg-white px-2 py-1 text-xs font-bold text-brand-navy hover:border-brand-navy"
            >
              {course.title}
              <AudienceBadge offering={course} size="xs" />
            </button>
          ))}
        </section>
      )}
    </div>
  );
}

// Sessions line; left off when one session is picked and the class meets only in that session.
function sessionText(periods, term) {
  if (!periods.length) return "";
  if (term !== "all" && periods.length === 1 && periods[0] === term) return "";
  if (periods.length === 4 && periods.every((p) => p.includes("session"))) return "All sessions";
  return periods.map((p) => SHORT_PERIOD[p] || periodLabel(p)).join(" · ");
}

function audienceKeyOf(course) {
  return Object.keys(AUDIENCES).find((k) => AUDIENCES[k] === audience(course));
}

function buildCalendarEntries(courses) {
  const entries = [];
  for (const course of courses) {
    const groups = new Map();
    for (const offering of course.offerings || [course]) {
      for (const meeting of offering.meetings || []) {
        const key = [meeting.dayOfWeek, meeting.startTime, meeting.durationMinutes, meeting.timezone].join("|");
        if (!groups.has(key)) groups.set(key, { course, offering, meeting, periods: [] });
        const group = groups.get(key);
        if (offering.offeringPeriod && !group.periods.includes(offering.offeringPeriod)) {
          group.periods.push(offering.offeringPeriod);
        }
      }
    }
    for (const group of groups.values()) {
      group.periods.sort((a, b) => periodOrder(a) - periodOrder(b));
      entries.push(group);
    }
  }
  return entries;
}

function formatHour(hour) {
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12} ${suffix}`;
}

function formatTime(value) {
  const [hourText = "0", minute = "00"] = String(value).split(":");
  const hour = Number(hourText);
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? "PM" : "AM"}`;
}

function dayLabel(value) {
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][value] || "";
}

function dayOrder(value) {
  return value === 0 ? 7 : value;
}

function periodOrder(value) {
  const order = { fall_session_1: 1, fall_session_2: 2, fall: 3, spring_session_1: 4, spring_session_2: 5, spring: 6, year_long: 7 };
  return order[value] ?? 99;
}