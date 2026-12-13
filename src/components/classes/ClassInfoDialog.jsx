import { useEffect, useState } from "react";
import { CalendarDays, ExternalLink, FileText, Mail, PlayCircle, School, X } from "lucide-react";
import AudienceBadge from "./AudienceBadge";
import { PeriodBadge, TypeBadge, groupAcrossSessions } from "./WeeklySchedule";
import { clockLabel, localSlot, userIsOnClassTime, zoneLongName, CLASS_TIME_ZONE } from "../../lib/classTime";

// Class details opened from a student's schedule (dashboard).
// `item` is a class from get_my_class_plans; `allClasses` (optional) is the student's
// full list, so a Junior class shows every session the student is in ("All sessions").

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// showClassroom / showIntroVideo: each page chooses which links to offer
// (the dashboard leaves out the intro video; /registration leaves out the Classroom).
export default function ClassInfoDialog({ item, allClasses = [], onClose, showClassroom = true, showIntroVideo = true }) {
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!item) return undefined;
    setShowAll(false);
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [item, onClose]);

  if (!item) return null;

  // Only group with the student's classes of the same kind (registered, planned or waitlisted).
  const kind = item.kind ?? "enrolled";
  const sameKind = allClasses.filter((c) => (c.kind ?? "enrolled") === kind);
  const group =
    groupAcrossSessions(sameKind.length ? sameKind : [item]).find((g) =>
      g.offerings.some((o) => o.class_offering_id === item.class_offering_id),
    ) ?? { ...item, periods: [item.offering_period], offerings: [item] };

  const instructors = item.instructors ?? [];
  const onEastern = userIsOnClassTime();
  const description = item.description?.trim();
  const longDescription = description && description.length > 240;
  const dates = dateRange(group.offerings);
  // The Classroom is only for students who are registered.
  const classroomUrl = showClassroom && kind === "enrolled" ? item.classroom_url : null;
  const videoUrl = showIntroVideo ? item.intro_video_url : null;
  const hasLinks = classroomUrl || item.syllabus_url || videoUrl;
  const status = { planned: "Planned · not registered yet", waitlisted: "On the waitlist" }[kind];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-brand-navy/55 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="class-info-title" className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-4 border-brand-gold bg-brand-navy px-6 py-4 text-white">
          <h2 id="class-info-title" className="brand-title text-2xl leading-tight">{item.title}</h2>
          <button type="button" onClick={onClose} className="focus-ring -mr-2 rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto px-6 py-5">
          <div className="flex flex-wrap items-center gap-1.5">
            <AudienceBadge offering={{ program: item.program, catalogGroup: item.catalog_group }} />
            <TypeBadge category={item.category} />
            <PeriodBadge periods={group.periods} />
            {status && (
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                kind === "planned" ? "bg-brand-sky/25 text-brand-navy" : "border border-dashed border-brand-taupe text-brand-taupe"
              }`}>
                {status}
              </span>
            )}
          </div>

          {/* Teacher */}
          <Section label={instructors.length > 1 ? "Teachers" : "Teacher"}>
            {instructors.length ? (
              <ul className="space-y-2">
                {instructors.map((t) => (
                  <li key={`${t.name}-${t.role}`} className="rounded-xl border-l-4 border-brand-sky bg-brand-sky/10 px-4 py-2.5">
                    <p className="font-bold text-brand-navy">
                      {t.name}
                      {t.role === "co_teacher" && <span className="ml-2 text-xs font-semibold text-brand-taupe">Co-teacher</span>}
                    </p>
                    {t.email && (
                      <a href={`mailto:${t.email}`} className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-brand-navy/80 underline-offset-2 hover:underline">
                        <Mail size={13} className="text-brand-sky" />
                        {t.email}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-brand-taupe">Teacher to be announced.</p>
            )}
          </Section>

          {/* Class time */}
          <Section label="Class time">
            <div className="rounded-xl border border-brand-sand/50 px-4 py-3">
              {item.meetings?.length ? (
                <ul className="space-y-2">
                  {item.meetings.map((m, i) => {
                    const local = localSlot(m);
                    const etMinutes = toMinutes(m.start_time);
                    return (
                      <li key={i}>
                        <p className="font-bold text-brand-navy">
                          {DAY_NAMES[local.day]} · {clockLabel(local.minutes)} {zoneLongName()}
                          {m.duration_minutes && m.duration_minutes !== 60 && (
                            <span className="ml-1 font-semibold text-brand-taupe">· {m.duration_minutes} min</span>
                          )}
                        </p>
                        {!onEastern && (
                          <p className="text-sm text-brand-taupe">
                            {local.day !== m.day_of_week ? `${DAY_NAMES[m.day_of_week]} ` : ""}
                            {clockLabel(etMinutes)} {zoneLongName(CLASS_TIME_ZONE)}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="font-bold text-brand-navy">No set meeting time</p>
              )}
              {dates && (
                <p className="mt-2 flex items-center gap-1.5 border-t border-brand-sand/40 pt-2 text-xs font-semibold text-brand-taupe">
                  <CalendarDays size={13} /> {dates}
                </p>
              )}
            </div>
          </Section>

          {description && (
            <Section label="About this class">
              <p className={`whitespace-pre-line text-sm leading-6 text-brand-navy/80 ${longDescription && !showAll ? "line-clamp-4" : ""}`}>
                {description}
              </p>
              {longDescription && (
                <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-1 text-xs font-bold text-brand-navy underline">
                  {showAll ? "Show less" : "Show more"}
                </button>
              )}
            </Section>
          )}

          {/* Resources: left out entirely when there's nothing to link to */}
          {hasLinks && (
            <Section label="Resources">
              <div className="flex flex-wrap gap-2">
                {classroomUrl && (
                  <Resource href={classroomUrl} icon={School} primary>Open Google Classroom</Resource>
                )}
                {item.syllabus_url && <Resource href={item.syllabus_url} icon={FileText}>View Class Syllabus</Resource>}
                {videoUrl && <Resource href={videoUrl} icon={PlayCircle}>Intro Video</Resource>}
              </div>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}

function Section({ label, children }) {
  return (
    <section>
      <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">{label}</h3>
      {children}
    </section>
  );
}

function Resource({ href, icon: Icon, primary = false, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`focus-ring inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
        primary
          ? "bg-brand-navy text-white hover:bg-brand-navy/90"
          : "border border-brand-sky/50 bg-brand-sky/10 text-brand-navy hover:bg-brand-sky/20"
      }`}
    >
      <Icon size={16} />
      {children}
      <ExternalLink size={12} className="opacity-60" />
    </a>
  );
}

function toMinutes(t) {
  const [h = 0, m = 0] = String(t || "0:0").split(":").map(Number);
  return h * 60 + m;
}

// "Aug 31 – Dec 4, 2026" across the sessions shown (date-only, no time zone shifts).
function dateRange(offerings) {
  const starts = offerings.map((o) => o.starts_on).filter(Boolean).sort();
  const ends = offerings.map((o) => o.ends_on).filter(Boolean).sort();
  if (!starts.length || !ends.length) return null;
  const parse = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  const a = parse(starts[0]);
  const b = parse(ends[ends.length - 1]);
  const short = { month: "short", day: "numeric" };
  const left = a.toLocaleDateString("en-US", a.getFullYear() === b.getFullYear() ? short : { ...short, year: "numeric" });
  const right = b.toLocaleDateString("en-US", { ...short, year: "numeric" });
  return `${left} – ${right}`;
}