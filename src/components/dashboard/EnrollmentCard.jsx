import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, ClipboardCheck } from "lucide-react";
import { loadMyEnrollmentSummary } from "../../data/membershipEnrollment";

// closes_at is the exclusive end (midnight), so the last day is one second earlier.
export function formatEnrollmentDate(value, { lastDay = false } = {}) {
  if (!value) return "";
  const date = new Date(new Date(value).getTime() - (lastDay ? 1000 : 0));
  return date.toLocaleDateString("en-US", {
    timeZone: "America/New_York",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export default function EnrollmentCard({ householdId }) {
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    if (!householdId) return;
    let cancelled = false;
    loadMyEnrollmentSummary(householdId)
      .then((s) => !cancelled && setSummary(s))
      .catch(() => !cancelled && setSummary(null));
    return () => {
      cancelled = true;
    };
  }, [householdId]);

  if (!summary) return null;

  const state = summary.complete ? "complete" : summary.window_state;
  const requirements = (summary.requirements ?? []).filter((r) => r.required);
  const showChecklist =
    state === "complete" ||
    state === "open" ||
    state === "extended" ||
    (state === "closed" && summary.has_started);

  let headline;
  let detail = null;

  switch (state) {
    case "complete":
      headline = "Enrollment complete";
      break;
    case "upcoming":
      headline = `Opens ${formatEnrollmentDate(summary.window_opens_at)}`;
      detail = `Enrollment runs through ${formatEnrollmentDate(summary.window_closes_at, { lastDay: true })}, 11:59 PM ET.`;
      break;
    case "open":
      headline = summary.has_started
        ? `${summary.done_count} of ${summary.required_count} complete`
        : "Enrollment is open";
      detail = `Complete by ${formatEnrollmentDate(summary.window_closes_at, { lastDay: true })}, 11:59 PM ET.`;
      break;
    case "extended":
      headline = summary.has_started
        ? `${summary.done_count} of ${summary.required_count} complete`
        : "Enrollment is open";
      detail = `Extended for your family through ${formatEnrollmentDate(summary.exception_until)}, 11:59 PM ET.`;
      break;
    case "closed":
      headline = "Enrollment closed";
      detail = `Enrollment closed ${formatEnrollmentDate(summary.window_closes_at, { lastDay: true })}. Please contact the Board.`;
      break;
    default:
      headline = "Dates to be announced";
  }

  const linkLabel =
    state === "complete"
      ? "View enrollment"
      : (state === "open" || state === "extended") && !summary.has_started
        ? "Begin enrollment"
        : "Go to enrollment";

  return (
    <div className="rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-brand-junior">
            {summary.school_year_name} Enrollment
          </p>
          <p className="mt-2 text-lg font-extrabold text-brand-navy">{headline}</p>
          {detail && <p className="mt-1 text-sm text-brand-taupe">{detail}</p>}
        </div>
        <ClipboardCheck className="text-brand-sky" />
      </div>

      {showChecklist && (
        <ul className="mt-3 space-y-1.5">
          {requirements.map((r) => (
            <li key={r.key} className="flex items-center gap-2 text-sm">
              {r.done ? (
                <Check size={16} className="text-emerald-700" aria-hidden="true" />
              ) : (
                <span className="inline-block h-4 w-4 rounded-full border-2 border-brand-sand" aria-hidden="true" />
              )}
              <span className={r.done ? "text-brand-taupe" : "font-semibold text-brand-navy"}>
                {r.label}
                <span className="sr-only">{r.done ? " (complete)" : " (not complete)"}</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {state !== "upcoming" && state !== "unscheduled" && (
        <Link
          to="/membership-enrollment"
          className="focus-ring mt-4 inline-flex items-center gap-2 text-sm font-extrabold text-brand-navy hover:text-brand-junior"
        >
          {linkLabel}
          <ArrowRight size={15} />
        </Link>
      )}
    </div>
  );
}