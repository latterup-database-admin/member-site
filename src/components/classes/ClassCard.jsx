import { CalendarDays, UserRound } from "lucide-react";
import { formatMeeting, periodLabel } from "../../data/classes";
import { fundedPriceText, priceText } from "../../lib/classPrice";
import { audience } from "../../lib/classAudience";
import AudienceBadge from "./AudienceBadge";

// Medium-size catalog card: badges, title, two-line description, and three short facts.
export default function ClassCard({ offering, onOpen, publicMode = false }) {
  const teacherNames =
    offering.instructors?.map((instructor) => instructor.name).join(", ") || "Instructor TBD";

  const schedule =
    offering.scheduleMode === "flexible"
      ? "Flexible / anytime"
      : offering.meetings?.length
        ? offering.meetings.map(formatMeeting).join("; ")
        : "Schedule TBD";

  return (
    <button
      type="button"
      onClick={() => onOpen(offering)}
      className="focus-ring group flex h-full flex-col overflow-hidden rounded-2xl border border-brand-sand/45 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-brand-sky hover:shadow-md"
    >
      <span className={`block h-1.5 w-full ${audience(offering).accent}`} />

      <span className="flex flex-1 flex-col p-4">
        <span className="flex items-start justify-between gap-2">
          <span className="flex flex-wrap gap-1.5">
            <AudienceBadge offering={offering} />
            <ClassTypeBadge category={offering.category} />
            <Badge>{sessionBadgeLabel(offering)}</Badge>
          </span>
          {!publicMode && <AvailabilityBadge offering={offering} />}
        </span>

        <span className="mt-2.5 block text-xl font-extrabold leading-snug text-brand-navy group-hover:underline">
          {offering.title}
        </span>
        {getAvailablePeriods(offering).length > 1 && (
          <span className="mt-0.5 block text-xs font-bold text-brand-taupe">{formatAvailablePeriods(offering)}</span>
        )}

        <span className="mt-2 line-clamp-2 text-sm leading-relaxed text-brand-taupe">
          {offering.description || "Class description coming soon."}
        </span>

        <span className="mt-auto block space-y-1 pt-3 text-xs text-brand-taupe">
          <InfoRow icon={UserRound} label={teacherNames} />
          <InfoRow icon={CalendarDays} label={schedule} />
          <span className="flex items-center justify-between gap-2 border-t border-brand-sand/30 pt-2 font-semibold text-brand-navy">
            <span>{feeLabel(offering)}</span>
            {!publicMode && <span className="text-brand-taupe">{capacityLabel(offering)}</span>}
          </span>
        </span>
      </span>
    </button>
  );
}

function Badge({ children }) {
  return (
    <span className="rounded-full bg-brand-sand/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-brand-navy">
      {children}
    </span>
  );
}

function AvailabilityBadge({ offering }) {
  const offerings = offering.offerings?.length
    ? offering.offerings
    : [offering];

  if (offerings.length > 1) {
    const openCount = offerings.filter((item) => !item.isFull).length;

    if (openCount === 0) {
      return (
        <span className="rounded-full bg-brand-junior/15 shrink-0 px-2 py-0.5 text-[11px] font-extrabold text-[#9f3d39]">
          Waitlist
        </span>
      );
    }

    return (
      <span className="rounded-full bg-brand-sky/20 shrink-0 px-2 py-0.5 text-[11px] font-extrabold text-brand-navy">
        {openCount} {openCount === 1 ? "offering open" : "offerings open"}
      </span>
    );
  }

  if (offering.isFull) {
    return (
      <span className="rounded-full bg-brand-junior/15 shrink-0 px-2 py-0.5 text-[11px] font-extrabold text-[#9f3d39]">
        Waitlist
      </span>
    );
  }

  if (offering.seatsRemaining === null) {
    return (
      <span className="rounded-full bg-brand-sky/20 shrink-0 px-2 py-0.5 text-[11px] font-extrabold text-brand-navy">
        Open
      </span>
    );
  }

  return (
    <span className="rounded-full bg-emerald-50 shrink-0 px-2 py-0.5 text-[11px] font-extrabold text-emerald-800">
      {offering.seatsRemaining}{" "}
      {offering.seatsRemaining === 1 ? "seat" : "seats"} left
    </span>
  );
}

function InfoRow({ icon: Icon, label }) {
  return (
    <span className="flex items-start gap-1.5">
      <Icon size={14} className="mt-px shrink-0 text-brand-sky" />
      <span className="line-clamp-1">{label}</span>
    </span>
  );
}

function capacityLabel(offering) {
  if (offering.offerings?.length > 1) {
    return "Seats vary by session";
  }

  if (offering.maxEnrollment === null || offering.maxEnrollment === undefined) {
    return "No class size limit";
  }

  return `${offering.enrolledCount} of ${offering.maxEnrollment} filled`;
}

function feeLabel(offering) {
  const offerings = offering.offerings?.length ? offering.offerings : [offering];
  const labels = [...new Set(offerings.map((item) => priceText(item)))];
  if (labels.length > 1) return "Price varies by session";
  const funded = [...new Set(offerings.map((item) => fundedPriceText(item)).filter(Boolean))];
  return funded.length === 1 ? `${labels[0]} · State-funded ${funded[0]}` : labels[0];
}

function formatAvailablePeriods(offering) {
  const periods = offering.offeringPeriods?.length
    ? offering.offeringPeriods
    : offering.offeringPeriod
      ? [offering.offeringPeriod]
      : [];

  if (!periods.length) {
    return "Schedule TBD";
  }

  return periods.map(periodLabel).join(" · ");
}

function getAvailablePeriods(offering) {
  return offering.offeringPeriods?.length
    ? offering.offeringPeriods
    : offering.offeringPeriod
      ? [offering.offeringPeriod]
      : [];
}

function sessionBadgeLabel(offering) {
  const periods = getAvailablePeriods(offering);

  if (periods.length === 0) {
    return "Schedule TBD";
  }

  if (periods.length === 1) {
    return periodLabel(periods[0]);
  }

  return `${periods.length} Sessions`;
}

function ClassTypeBadge({ category }) {
  const type = normalizeClassType(category);

  const styles = {
    Core: "bg-brand-navy/10 text-brand-navy ring-1 ring-brand-navy/20",

    Elective: "bg-brand-sky/20 text-brand-navy ring-1 ring-brand-sky/35",

    Enrichment: "bg-brand-gold/20 text-brand-navy ring-1 ring-brand-gold/35",
  };

  if (!type) return null;

  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
        styles[type]
      }`}
    >
      {type}
    </span>
  );
}

function normalizeClassType(value) {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase();

  if (normalized.includes("core")) {
    return "Core";
  }

  if (normalized.includes("elective")) {
    return "Elective";
  }

  if (normalized.includes("enrichment")) {
    return "Enrichment";
  }

  return null;
}