import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, Loader2, UserPlus } from "lucide-react";
import {
  admitMyTeacherWaitlistedStudent,
  loadMyTeacherClassManagement,
  reviewMyTeacherClassException,
} from "../data/teacherClasses";
import ClassInfoPanel from "../components/classes/ClassInfoPanel";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const birthday = (r) => (r.birth_month && r.birth_day ? `${MONTHS[r.birth_month - 1]} ${r.birth_day}` : "");
const studentFacts = (r) => [r.age != null ? `Age ${r.age}` : "", birthday(r) ? `Birthday ${birthday(r)}` : ""].filter(Boolean).join(" · ");

export default function TeacherClassManagementPage() {
  const { classOfferingId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState(null);
  const [actionError, setActionError] = useState("");

  async function refresh() {
    setData(await loadMyTeacherClassManagement(classOfferingId));
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const next = await loadMyTeacherClassManagement(classOfferingId);
        if (active) setData(next);
      } catch (err) {
        if (active) setError(err?.message || "This class could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [classOfferingId]);

  async function handleReview(request, decision, notes) {
    setActionId(request.exception_request_id);
    setActionError("");
    try {
      await reviewMyTeacherClassException({ exceptionRequestId: request.exception_request_id, decision, reviewNotes: notes });
      await refresh();
    } catch (err) {
      setActionError(err?.message || "The exception request could not be reviewed.");
    } finally {
      setActionId(null);
    }
  }

  async function handleWaitlistAdmission(row, allowOverCapacity, reason = "") {
    setActionId(row.waitlist_entry_id);
    setActionError("");
    try {
      await admitMyTeacherWaitlistedStudent({ waitlistEntryId: row.waitlist_entry_id, allowOverCapacity, reason });
      await refresh();
    } catch (err) {
      setActionError(err?.message || "The student could not be admitted from the waitlist.");
    } finally {
      setActionId(null);
    }
  }

  const classInfo = data?.class ?? null;
  const enrollments = data?.enrollments ?? [];
  const waitlist = data?.waitlist ?? [];
  const exceptions = data?.exceptions ?? [];
  const pendingCount = useMemo(() => exceptions.filter((x) => x.status === "pending").length, [exceptions]);

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-taupe">
          <Loader2 size={18} className="animate-spin" /> Loading class roster…
        </div>
      </div>
    );
  }

  if (error || !classInfo) {
    return (
      <div className="space-y-4">
        <BackLink />
        <div className="flex items-start gap-3 rounded-2xl border border-brand-junior/30 bg-white p-6 shadow-sm">
          <AlertCircle size={20} className="mt-0.5 text-brand-junior" />
          <p className="text-sm text-brand-navy">{error || "Class management information is unavailable."}</p>
        </div>
      </div>
    );
  }

  const enrolledCount = classInfo.enrolled_count ?? enrollments.length;

  return (
    <div className="space-y-6">
      <header>
        <BackLink />
        <p className="mt-3 text-xs font-extrabold uppercase tracking-wide text-brand-taupe">
          {[titleCase(classInfo.program), formatPeriod(classInfo.offering_period)].filter(Boolean).join(" · ")}
        </p>
        <h1 className="brand-title mt-1 text-3xl text-brand-navy">{classInfo.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="text-sm text-brand-navy">
            <span className="font-bold">Class size:</span>{" "}
            {classInfo.max_enrollment == null
              ? `No limit · ${enrolledCount} enrolled`
              : `${enrolledCount} of ${classInfo.max_enrollment} seats filled`}
          </p>
          {waitlist.length > 0 && <Chip>{waitlist.length} waiting</Chip>}
          {pendingCount > 0 && <Chip emphasis>{pendingCount} exception {pendingCount === 1 ? "request" : "requests"} to review</Chip>}
        </div>
      </header>

      {actionError && (
        <div className="rounded-xl border border-brand-junior/30 bg-brand-junior/5 px-4 py-3 text-sm text-brand-navy">{actionError}</div>
      )}

      <ClassInfoPanel classInfo={classInfo} enrolledCount={enrolledCount} onSaved={refresh} />

      {/* 1. Enrolled students */}
      <section>
        <SectionHeading title={`Enrolled students (${enrollments.length})`} />
        {enrollments.length === 0 ? (
          <Empty>No students are enrolled yet.</Empty>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-brand-sand/35 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-brand-sand/10 text-left text-[11px] font-extrabold uppercase tracking-wide text-brand-taupe">
                  <th className="px-4 py-2">Student</th>
                  <th className="px-4 py-2">Age</th>
                  <th className="px-4 py-2">Birthday</th>
                </tr>
              </thead>
              <tbody>
                {enrollments.map((row) => (
                  <tr key={row.enrollment_id} className="border-t border-brand-sand/25">
                    <td className="px-4 py-2 font-bold text-brand-navy">{row.student_name}</td>
                    <td className="px-4 py-2 text-brand-navy">{row.age ?? "—"}</td>
                    <td className="px-4 py-2 text-brand-taupe">{birthday(row) || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 2. Exceptions */}
      <section>
        <SectionHeading
          title="Eligibility exceptions"
          description="Approve or deny any time. During registration, approved students wait in line and are added after registration closes, if there's room."
        />
        {exceptions.length === 0 ? (
          <Empty>No exception requests.</Empty>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-brand-sand/35 bg-white shadow-sm">
            {exceptions.map((request, index) => (
              <ExceptionRow
                key={request.exception_request_id}
                request={request}
                index={index}
                classInfo={classInfo}
                loading={actionId === request.exception_request_id}
                onReview={handleReview}
              />
            ))}
          </div>
        )}
      </section>

      {/* 3. Waitlist */}
      <section>
        <SectionHeading title={`Waitlist${waitlist.length ? ` (${waitlist.length})` : ""}`} description={waitlist.length ? "In waitlist order." : undefined} />
        {waitlist.length === 0 ? (
          <Empty>No one is waiting.</Empty>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-brand-sand/35 bg-white shadow-sm">
            {waitlist.map((row, index) => (
              <WaitlistRow
                key={row.waitlist_entry_id}
                row={row}
                index={index}
                classInfo={classInfo}
                enrolledCount={enrolledCount}
                loading={actionId === row.waitlist_entry_id}
                onAdmit={handleWaitlistAdmission}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function WaitlistRow({
  row,
  index,
  classInfo,
  enrolledCount,
  loading,
  onAdmit,
}) {
  const [expanded, setExpanded] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const maxEnrollment = classInfo.max_enrollment;
  const isFull =
    maxEnrollment != null && Number(enrolledCount) >= Number(maxEnrollment);

  function handleAdmit() {
    if (isFull && !reason.trim()) return;
    setConfirmOpen(true);
  }

  async function confirmAdmission() {
    await onAdmit(row, isFull, reason.trim());
    setConfirmOpen(false);
    setExpanded(false);
    setReason("");
  }

  return (
    <div className={index ? "border-t border-brand-sand/25" : ""}>
      <div className="flex items-center justify-between gap-4 px-4 py-2.5">
        <div className="min-w-0">
          <div className="font-bold text-brand-navy">{row.student_name}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-brand-taupe">
            <span>{titleCase(row.status)}</span>
            {studentFacts(row) && <span>· {studentFacts(row)}</span>}
            {isFull && (
              <span className="rounded-full bg-brand-gold/12 px-2 py-0.5 font-bold text-brand-navy">
                Class full
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div className="text-sm font-extrabold text-brand-navy">
            #{row.position ?? index + 1}
          </div>
          <button
            type="button"
            onClick={() => setExpanded((current) => !current)}
            disabled={loading}
            className="focus-ring rounded-xl border border-brand-sand/45 bg-white px-3 py-2 text-xs font-extrabold text-brand-navy hover:bg-brand-sand/5 disabled:opacity-50"
          >
            {expanded ? "Cancel" : isFull ? "Override & admit" : "Admit"}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-brand-sand/20 bg-brand-sand/5 px-5 py-4">
          {isFull ? (
            <>
              <div className="rounded-xl border border-brand-gold/35 bg-white px-3 py-2.5 text-xs leading-relaxed text-brand-navy">
                This class currently has {enrolledCount} enrolled student{Number(enrolledCount) === 1 ? "" : "s"}
                {maxEnrollment != null ? ` with a maximum of ${maxEnrollment}` : ""}. This action will enroll the student without changing the class maximum.
              </div>

              <label className="mt-3 block">
                <div className="text-[11px] font-extrabold uppercase tracking-wide text-brand-taupe">
                  Override reason · required
                </div>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  disabled={loading}
                  placeholder="Why are you admitting this student over capacity?"
                  className="focus-ring mt-1.5 w-full rounded-xl border border-brand-sand/45 bg-white px-3 py-2 text-sm text-brand-navy disabled:bg-brand-sand/10"
                />
              </label>
            </>
          ) : (
            <p className="text-sm text-brand-navy">
              This class currently has room. Admitting this student will create the enrollment, generate the normal class charge if applicable, and mark the waitlist entry promoted.
            </p>
          )}

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleAdmit}
              disabled={loading || (isFull && !reason.trim())}
              className="focus-ring inline-flex items-center gap-2 rounded-xl bg-brand-navy px-4 py-2 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <UserPlus size={15} />
              )}
              {isFull ? "Admit over capacity" : "Admit student"}
            </button>
          </div>
        </div>
      )}

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-navy/25 px-4 backdrop-blur-[1px]">
          <button
            type="button"
            aria-label="Cancel admission"
            className="absolute inset-0"
            onClick={() => !loading && setConfirmOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-brand-sand/40 bg-white p-5 shadow-2xl">
            <div className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">
              Confirm admission
            </div>
            <h3 className="brand-title mt-1 text-xl text-brand-navy">
              Admit {row.student_name}{isFull ? " over capacity" : " from the waitlist"}?
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-brand-taupe">
              {isFull ? (
                <>
                  This class currently has <span className="font-bold text-brand-navy">{enrolledCount}</span> enrolled students with a maximum of <span className="font-bold text-brand-navy">{maxEnrollment}</span>. {row.student_name} will become student <span className="font-bold text-brand-navy">{Number(enrolledCount) + 1}</span>. The class maximum will remain {maxEnrollment}.
                </>
              ) : (
                <>
                  {row.student_name} will be moved from the waitlist into the enrolled roster.
                </>
              )}
            </p>
            {isFull && reason.trim() && (
              <div className="mt-3 rounded-xl border border-brand-sand/30 bg-brand-sand/5 px-3 py-2.5 text-xs text-brand-navy">
                <span className="font-extrabold">Override reason:</span> {reason.trim()}
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={loading}
                className="focus-ring rounded-xl border border-brand-sand/45 bg-white px-4 py-2 text-sm font-extrabold text-brand-navy disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAdmission}
                disabled={loading}
                className="focus-ring inline-flex items-center gap-2 rounded-xl bg-brand-navy px-4 py-2 text-sm font-extrabold text-white disabled:opacity-50"
              >
                {loading && <Loader2 size={15} className="animate-spin" />}
                Confirm admission
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ExceptionRow({ request, index, classInfo, loading, onReview }) {
  const pending = request.status === "pending";
  const [expanded, setExpanded] = useState(pending);
  const [notes, setNotes] = useState("");
  const first = request.student_name?.split(" ")[0] || "the student";

  return (
    <div className={index ? "border-t border-brand-sand/25" : ""}>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="focus-ring flex w-full items-center justify-between gap-4 px-4 py-2.5 text-left hover:bg-brand-sand/5"
      >
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-brand-navy">{request.student_name}</span>
          {studentFacts(request) && <span className="text-xs text-brand-taupe">{studentFacts(request)}</span>}
          <StatusPill status={request.status} />
        </span>
        <span className="text-xs font-bold text-brand-taupe">{expanded ? "Hide" : pending ? "Review" : "Details"}</span>
      </button>

      {expanded && (
        <div className="border-t border-brand-sand/20 bg-brand-sand/5 px-4 py-3">
          <p className="text-sm text-brand-navy"><span className="font-bold">Reason:</span> {request.reason}</p>

          {pending ? (
            <>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={loading}
                placeholder="Notes for the family (optional)"
                className="focus-ring mt-2 w-full rounded-xl border border-brand-sand/45 bg-white px-3 py-2 text-sm text-brand-navy"
              />
              {classInfo.registration_closes_at && !classInfo.registration_is_closed && (
                <p className="mt-1 text-xs text-brand-taupe">
                  If you approve, {first} is added after registration closes ({formatEasternDateTime(classInfo.registration_closes_at)}), if there's room.
                </p>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => onReview(request, "approved", notes)} disabled={loading}
                  className="focus-ring inline-flex items-center gap-2 rounded-xl bg-brand-navy px-4 py-1.5 text-sm font-extrabold text-white disabled:opacity-40">
                  {loading && <Loader2 size={15} className="animate-spin" />} Approve
                </button>
                <button type="button" onClick={() => onReview(request, "denied", notes)} disabled={loading}
                  className="focus-ring rounded-xl border border-brand-junior/35 bg-white px-4 py-1.5 text-sm font-extrabold text-[#9f3d39] hover:bg-brand-junior/5 disabled:opacity-50">
                  Deny
                </button>
              </div>
            </>
          ) : (
            <p className="mt-1 text-xs text-brand-taupe">
              {titleCase(request.status)} by <span className="font-bold text-brand-navy">{request.reviewed_by_name || "Unknown"}</span>
              {request.reviewed_at ? ` · ${formatEasternDateTime(request.reviewed_at)}` : ""}
              {request.review_notes ? <> · “{request.review_notes}”</> : null}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function SectionHeading({ title, description }) {
  return (
    <div className="mb-2">
      <h2 className="text-lg font-extrabold text-brand-navy">{title}</h2>
      {description && <p className="text-sm text-brand-taupe">{description}</p>}
    </div>
  );
}

function Empty({ children }) {
  return <p className="rounded-xl border border-dashed border-brand-sand/60 px-4 py-3 text-sm text-brand-taupe">{children}</p>;
}

function Chip({ children, emphasis = false }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${emphasis ? "bg-brand-gold/25 text-brand-navy" : "bg-brand-sand/15 text-brand-taupe"}`}>{children}</span>;
}

function StatusPill({ status }) {
  const style = status === "approved" ? "bg-emerald-50 text-emerald-800" : status === "denied" ? "bg-red-50 text-red-800" : "bg-brand-gold/25 text-brand-navy";
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${style}`}>{titleCase(status)}</span>;
}

function BackLink() {
  return <Link to="/my-classes" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy"><ArrowLeft size={14} />Back to Teaching</Link>;
}

function formatEasternDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const formatted = new Intl.DateTimeFormat(undefined, {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  return `${formatted} ET`;
}

function formatPeriod(value) {
  const labels = {
    fall: "Fall",
    spring: "Spring",
    year_long: "Year Long",
    fall_session_1: "Fall Session 1",
    fall_session_2: "Fall Session 2",
    spring_session_1: "Spring Session 1",
    spring_session_2: "Spring Session 2",
  };
  return labels[value] || titleCase(value);
}

function titleCase(value) {
  return String(value || "").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}