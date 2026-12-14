import { ExternalLink, FileText, PlayCircle, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { formatMeeting, periodLabel } from "../../data/classes";
import { ClassActionButton } from "./ClassActionDialog";
import { fundedPriceText, priceText } from "../../lib/classPrice";
import ChangeTeacherDialog from "./ChangeTeacherDialog";
import AudienceBadge from "./AudienceBadge";
import { usePermissions } from "../../contexts/PermissionContext";
import { audience } from "../../lib/classAudience";

const SHORT_PERIOD = {
  fall: "Fall",
  spring: "Spring",
  year_long: "Year Long",
  fall_session_1: "Fall 1",
  fall_session_2: "Fall 2",
  spring_session_1: "Spring 1",
  spring_session_2: "Spring 2",
};

const TYPE_STYLES = {
  Core: "bg-brand-navy/10 text-brand-navy ring-1 ring-brand-navy/20",
  Elective: "bg-brand-sky/20 text-brand-navy ring-1 ring-brand-sky/35",
  Enrichment: "bg-brand-gold/20 text-brand-navy ring-1 ring-brand-gold/35",
};

// publicMode (latterup.org): no seats, no teacher change, and a "learn about joining" link instead of Plan/Register.
export default function ClassDetailDrawer({ offering, onClose, publicMode = false, joinUrl = "/join" }) {
  const offerings = useMemo(() => {
    if (!offering) return [];
    return offering.offerings?.length ? offering.offerings : [offering];
  }, [offering]);

  const [selectedOfferingId, setSelectedOfferingId] = useState(null);
  const [changingTeacher, setChangingTeacher] = useState(false);
  const { hasPermission } = usePermissions();

  useEffect(() => {
    if (!offering) {
      setSelectedOfferingId(null);
      return;
    }
    setSelectedOfferingId((offering.offerings?.[0] ?? offering).id);
  }, [offering]);

  useEffect(() => {
    if (!offering) return undefined;
    const onKey = (e) => e.key === "Escape" && !changingTeacher && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [offering, changingTeacher, onClose]);

  if (!offering) return null;

  const selected = offerings.find((item) => item.id === selectedOfferingId) ?? offerings[0];
  const multiple = offerings.length > 1;
  const type = classType(offering.category);
  const teacherNames =
    (selected?.instructors?.length ? selected.instructors : offering.instructors)
      ?.map((i) => i.name)
      .join(", ") || "Instructor TBD";
  const funded = fundedPriceText(selected);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" onClick={onClose} className="absolute inset-0 bg-brand-navy/45" aria-label="Close class details" />

      <aside className="relative flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl">
        <div className={`h-1.5 shrink-0 ${audience(offering).accent}`} />

        {/* Header: title and the same tags as the card */}
        <div className="sticky top-0 z-10 border-b border-brand-sand/35 bg-white/95 px-6 py-4 backdrop-blur">
          <div className="flex items-start justify-between gap-3">
            <h2 className="brand-title text-2xl leading-tight text-brand-navy">{offering.title}</h2>
            <button type="button" onClick={onClose} className="focus-ring -mr-2 rounded-lg p-1.5 text-brand-navy hover:bg-brand-sand/15" aria-label="Close">
              <X size={20} />
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <AudienceBadge offering={offering} />
            {type && (
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${TYPE_STYLES[type]}`}>{type}</span>
            )}
            {!multiple && selected?.offeringPeriod && (
              <span className="rounded-full bg-brand-sand/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-brand-navy">
                {periodLabel(selected.offeringPeriod)}
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 space-y-5 px-6 py-5">
          {/* Sessions with seats, to compare at a glance */}
          {multiple && (
            <div role="tablist" aria-label="Sessions" className="flex flex-wrap gap-1.5">
              {offerings.map((item) => {
                const active = item.id === selected?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedOfferingId(item.id)}
                    className={`focus-ring rounded-xl border px-3 py-1.5 text-left text-xs transition ${
                      active ? "border-brand-navy bg-brand-navy text-white" : "border-brand-sand/60 bg-white text-brand-navy hover:border-brand-sky"
                    }`}
                  >
                    <span className="block font-extrabold">{sessionName(item, offerings)}</span>
                    {!publicMode && (
                      <span className={`block font-semibold ${active ? "text-white/80" : item.isFull ? "text-[#9f3d39]" : "text-brand-taupe"}`}>
                        {seatsText(item)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Facts for the chosen session */}
          {selected && (
            <dl className="grid gap-x-6 gap-y-3 rounded-2xl border border-brand-sand/40 bg-stone-50 p-4 text-sm sm:grid-cols-2">
              <Fact label="Teacher">
                {teacherNames}
                {!publicMode && hasPermission("admin.classes.approve") && (
                  <button type="button" onClick={() => setChangingTeacher(true)} className="ml-2 text-xs font-bold text-brand-navy underline">
                    Change
                  </button>
                )}
              </Fact>
              <Fact label="Meets">
                {selected.scheduleMode === "flexible"
                  ? "Flexible / anytime"
                  : selected.meetings?.length
                    ? selected.meetings.map((m, i) => <span key={i} className="block">{formatMeeting(m)}</span>)
                    : "Schedule TBD"}
              </Fact>
              <Fact label="Price">
                {priceText(selected)}
                {funded && <span className="block text-xs font-semibold text-brand-taupe">State-funded: {funded}</span>}
              </Fact>
              {!publicMode && <Fact label="Seats">{seatsText(selected, true)}</Fact>}
            </dl>
          )}

          <section>
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-brand-taupe">About this class</h3>
            <p className="mt-1.5 whitespace-pre-line text-sm leading-7 text-brand-navy/80">
              {offering.description || "Class description coming soon."}
            </p>
          </section>

          {selected?.prerequisites && (
            <section>
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-brand-taupe">Prerequisites</h3>
              <p className="mt-1.5 text-sm leading-6 text-brand-navy/80">{selected.prerequisites}</p>
            </section>
          )}

          {(selected?.syllabusUrl || selected?.introVideoUrl) && (
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold">
              {selected.syllabusUrl && <ResourceLink href={selected.syllabusUrl} icon={FileText}>Syllabus</ResourceLink>}
              {selected.introVideoUrl && <ResourceLink href={selected.introVideoUrl} icon={PlayCircle}>Intro video</ResourceLink>}
            </div>
          )}
        </div>

        <div className="px-6">
          {publicMode ? (
            <div className="mb-6 rounded-2xl border border-brand-gold/40 bg-brand-gold/10 p-4 text-sm text-brand-navy">
              <p className="font-extrabold">Classes are open to Latter UP member families.</p>
              <a href={joinUrl} target="_blank" rel="noopener" className="mt-2 inline-flex rounded-lg bg-brand-navy px-4 py-2 font-bold text-white hover:bg-brand-navy/90">
                Learn about joining
              </a>
            </div>
          ) : (
            <ClassActionButton course={offering} offerings={offerings} />
          )}
        </div>
      </aside>

      {changingTeacher && selected && (
        <ChangeTeacherDialog classOfferingId={selected.id} onClose={() => setChangingTeacher(false)} />
      )}
    </div>
  );
}

function Fact({ label, children }) {
  return (
    <div>
      <dt className="text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">{label}</dt>
      <dd className="mt-0.5 font-bold text-brand-navy">{children}</dd>
    </div>
  );
}

function ResourceLink({ href, icon: Icon, children }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="focus-ring inline-flex items-center gap-1.5 text-brand-navy underline-offset-2 hover:underline">
      <Icon size={16} className="text-brand-sky" />
      {children}
      <ExternalLink size={12} className="text-brand-taupe" />
    </a>
  );
}

// "Spring 1", or with the age group when two sessions share a term.
function sessionName(item, all) {
  const base = SHORT_PERIOD[item.offeringPeriod] || periodLabel(item.offeringPeriod) || "Session";
  const same = all.filter((o) => o.offeringPeriod === item.offeringPeriod);
  if (same.length === 1) return base;
  return `${base} · ${audience(item).short}`;
}

function seatsText(item, long = false) {
  if (item.isFull) return long ? "Full — waitlist available" : "Waitlist";
  if (item.seatsRemaining == null) return long ? "No class size limit" : "Open";
  const n = item.seatsRemaining;
  return `${n} ${n === 1 ? "seat" : "seats"} left`;
}

function classType(value) {
  const v = String(value ?? "").toLowerCase();
  if (v.includes("core")) return "Core";
  if (v.includes("elective")) return "Elective";
  if (v.includes("enrichment")) return "Enrichment";
  return null;
}