import { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import {
  loadMembershipEnrollment,
  loadMembershipEnrollmentWindow,
  beginMembershipReenrollment,
  loadMyHouseholdDues,
  loadMyEnrollmentSummary,
} from "../data/membershipEnrollment";
import { formatEnrollmentDate } from "../components/dashboard/EnrollmentCard";
import { Link } from "react-router-dom";

function RequirementRow({
  title,
  status,
  done,
  muted = false,
  description,
  action,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-sand/30 py-3">
      <div>
        <p className="text-sm font-semibold text-brand-navy">{title}</p>
        <span
          className={
            done && !muted
              ? "text-sm font-bold text-emerald-700"
              : "text-sm font-semibold text-brand-taupe"
          }
        >
          {status}
        </span>
        {description && (
          <p className="mt-1 text-xs text-brand-taupe">{description}</p>
        )}
      </div>

      {action &&
        (action.to ? (
          <Link
            to={action.to}
            className={done ? "btn-secondary" : "btn-primary"}
          >
            {action.label}
          </Link>
        ) : (
          <button
            type="button"
            className={done ? "btn-secondary" : "btn-primary"}
            disabled={action.disabled}
            title={action.title}
            onClick={action.onClick}
          >
            {action.label}
          </button>
        ))}
    </div>
  );
}

export default function MembershipEnrollmentPage() {
  const { portalContext, isDevPreview } = useAuth();
  const householdId = portalContext?.households?.[0]?.id;

  const [schoolYear, setSchoolYear] = useState(null);
  const [enrollmentWindow, setEnrollmentWindow] = useState(null);
  const [enrollment, setEnrollment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [dues, setDues] = useState(null);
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
  }, [householdId, enrollment]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        if (isDevPreview) {
          throw new Error(
            "Live enrollment data is unavailable in preview mode.",
          );
        }

        if (!householdId) {
          throw new Error("No household was found for your account.");
        }

        const enrollmentWindow = await loadMembershipEnrollmentWindow();

        if (!enrollmentWindow) {
          throw new Error(
            "No membership enrollment window has been configured.",
          );
        }

        const schoolYear = enrollmentWindow.school_years;

        const result = await loadMembershipEnrollment({
          householdId,
          schoolYearId: schoolYear.id,
        });

        if (!cancelled) {
          setSchoolYear(schoolYear);
          setEnrollmentWindow(enrollmentWindow);
          setEnrollment(result);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [householdId, isDevPreview]);

  useEffect(() => {
    if (!householdId || !schoolYear?.id) return;
    let cancelled = false;
    loadMyHouseholdDues({ householdId, schoolYearId: schoolYear.id })
      .then((d) => !cancelled && setDues(d))
      .catch(() => !cancelled && setDues(null));
    return () => {
      cancelled = true;
    };
  }, [householdId, schoolYear?.id]);

  async function handleBeginReenrollment() {
    if (!householdId || !schoolYear?.id || starting) return;

    setStarting(true);
    setActionError(null);

    try {
      await beginMembershipReenrollment({
        householdId,
        schoolYearId: schoolYear.id,
      });

      const result = await loadMembershipEnrollment({
        householdId,
        schoolYearId: schoolYear.id,
      });

      setEnrollment(result);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setStarting(false);
    }
  }

  if (loading) {
    return <p className="text-brand-taupe">Loading enrollment…</p>;
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5">
        <p className="font-semibold text-red-700">{error}</p>
      </div>
    );
  }

  const membership = enrollment?.membership;
  const progress = enrollment?.progress;

  const requirements =
    progress && schoolYear
      ? [
          {
            key: "meeting",
            title: "Annual Meeting",
            done: progress.materialsAcknowledged,
            status: progress.materialsAcknowledged
              ? "Complete"
              : "Not yet recorded",
            description:
              "Attend the Member Reenrollment Meeting, or arrange a one-on-one meeting or the recording with the Board. The Board records attendance.",
            action: null,
          },
          {
            key: "contribution",
            title: "Contribution",
            done: progress.contributionApproved,
            status: progress.contributionApproved
              ? "Approved"
              : progress.contributionDeclared
                ? "Submitted, awaiting approval"
                : "Pending",
            description: `Choose how your family will contribute for ${schoolYear.name}.`,
            action: {
              label: progress.contributionApproved
                ? "View Contributions"
                : "Choose a Contribution",
              to: "/contributions",
            },
          },
          {
            key: "profile",
            title: "Annual Profile Review",
            done: progress.annualReviewComplete,
            status: progress.annualReviewComplete ? "Complete" : "Pending",
            description: `Review and confirm your family's information for ${schoolYear.name}.`,
            action: {
              label: progress.annualReviewComplete
                ? "View Family Information"
                : "Review Family Information",
              to: `/annual-profile-review?schoolYear=${encodeURIComponent(schoolYear.name)}`,
            },
          },
          {
            key: "agreements",
            title: "Agreements & Acknowledgments",
            done: progress.agreementsAccepted,
            status: progress.agreementsAccepted ? "Complete" : "Pending",
            description: `Review and sign the annual member agreements for ${schoolYear.name}.`,
            action: {
              label: progress.agreementsAccepted
                ? "View Agreements"
                : "Review Agreements",
              to: `/annual-agreements?schoolYearId=${encodeURIComponent(schoolYear.id)}`,
            },
          },
          {
            key: "feedback",
            title: "Annual Feedback",
            done: progress.feedbackComplete,
            muted: !progress.feedbackRequired,
            status: !progress.feedbackRequired
              ? "Not required for new families"
              : progress.feedbackComplete
                ? "Complete"
                : "Pending",
            description:
              "Share your thoughts on the past year's classes and programs.",
            action: progress.feedbackRequired
              ? {
                  label: progress.feedbackComplete
                    ? "View Feedback"
                    : "Give Feedback",
                  to: `/annual-feedback?schoolYearId=${encodeURIComponent(schoolYear.id)}`,
                }
              : null,
          },
          {
            key: "dues",
            title: "Membership Dues",
            done: progress.duesSatisfied,
            status: progress.duesSatisfied
              ? dues?.status === "waived"
                ? "Waived"
                : "Paid"
              : dues?.amount != null
                ? `$${Number(dues.amount).toFixed(2)} due`
                : "Pending",
            description: (() => {
              const eb = dues?.early_bird;
              if (progress.duesSatisfied || !eb?.last_day) {
                return `Annual enrollment fee for ${schoolYear.name}.`;
              }
              const lastDay = new Date(
                `${eb.last_day}T12:00:00`,
              ).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
              });
              const early = `$${Number(eb.early_amount).toFixed(2)}`;
              const regular = `$${Number(eb.regular_amount).toFixed(2)}`;
              if (!eb.before_deadline) {
                return `The early-bird fee ended ${lastDay}. The enrollment fee is ${regular}.`;
              }
              if (eb.missing?.length > 0) {
                return `Finish ${eb.missing.join(", ")} and pay by ${lastDay} (11:59 PM ET) for the ${early} early-bird fee. ${regular} after.`;
              }
              return `You qualify for the ${early} early-bird fee if you pay by ${lastDay} (11:59 PM ET).`;
            })(),
            action: progress.duesSatisfied
              ? null
              : {
                  label: "Pay Dues",
                  disabled: true,
                  title: "Online payment coming soon",
                },
          },
        ]
      : [];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-widest text-brand-junior">
          Annual Membership
        </p>
        <h1 className="brand-title mt-2 text-3xl text-brand-navy">
          Membership Enrollment
        </h1>
        <p className="mt-2 text-brand-taupe">School year: {schoolYear?.name}</p>
      </div>

      <section className="rounded-2xl border border-brand-sand/45 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold text-brand-navy">Your Enrollment</h2>

        <p className="mt-3 text-sm text-brand-taupe">
          Status:{" "}
          {membership?.status
            ? membership.status.charAt(0).toUpperCase() +
              membership.status.slice(1)
            : "Not started"}
        </p>

        {summary && (
          <p className="mt-3 text-sm text-brand-taupe">
            {summary.window_state === "upcoming" &&
              `Enrollment opens ${formatEnrollmentDate(summary.window_opens_at)} and runs through ${formatEnrollmentDate(summary.window_closes_at, { lastDay: true })}, 11:59 PM ET.`}
            {summary.window_state === "open" &&
              `Enrollment is open through ${formatEnrollmentDate(summary.window_closes_at, { lastDay: true })}, 11:59 PM ET.`}
            {summary.window_state === "extended" &&
              `Enrollment is open for your family through ${formatEnrollmentDate(summary.exception_until)}, 11:59 PM ET (extended by the Board).`}
            {summary.window_state === "closed" &&
              `Enrollment closed ${formatEnrollmentDate(summary.window_closes_at, { lastDay: true })}. Please contact the Board if you still need to enroll.`}
            {summary.window_state === "unscheduled" &&
              "Enrollment dates will be announced."}
          </p>
        )}

        {!enrollment?.hasStarted && enrollment?.enrollmentOpen && (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-brand-navy">
              Your family is eligible to begin reenrollment.
            </p>

            <button
              type="button"
              onClick={handleBeginReenrollment}
              disabled={starting}
              className="btn-primary"
            >
              {starting ? "Starting…" : "Begin Reenrollment"}
            </button>
          </div>
        )}

        {actionError && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {actionError}
          </p>
        )}

        {progress && (
          <div className="mt-6 space-y-3">
            <h3 className="font-bold text-brand-navy">
              Enrollment Requirements
            </h3>

            {requirements.map(({ key, ...row }) => (
              <RequirementRow key={key} {...row} />
            ))}

            {progress.enrollmentComplete && (
              <p className="mt-4 font-bold text-emerald-700">
                All enrollment requirements are complete!
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
