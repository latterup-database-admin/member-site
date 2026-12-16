import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Loader2,
  RotateCcw,
  Ban,
  X,
  Globe,
} from "lucide-react";

import { usePermissions } from "../contexts/PermissionContext";
import {
  approveAdminClassProposal,
  loadAdminClassProposals,
  loadClassProposalReviewHistory,
  reviewAdminClassProposal,
  loadTeachingOpportunitiesForProposal,
} from "../data/adminClassProposals";
import ProposalClassType from "../components/admin/ProposalClassType";
import { loadAdminSchoolYearOptions } from "../data/adminMembershipEnrollment";
import { formatClassMeetingRow } from "../lib/classTime";
import ClassScheduleBoard from "../components/admin/ClassScheduleBoard";
import ProposalScheduleCheck from "../components/admin/ProposalScheduleCheck";

const WAITING = ["submitted", "under_review"];

// 5 filters instead of 9. Withdrawn and draft proposals only show under All.
const FILTERS = [
  {
    value: "needs_review",
    label: "Needs review",
    match: (p) => WAITING.includes(p.status),
  },
  {
    value: "revision_requested",
    label: "Sent back",
    match: (p) => p.status === "revision_requested",
  },
  {
    value: "approved",
    label: "Approved",
    match: (p) => p.status === "approved",
  },
  { value: "denied", label: "Denied", match: (p) => p.status === "denied" },
  { value: "all", label: "All", match: () => true },
];

const PERIOD_LABELS = {
  fall: "Fall",
  spring: "Spring",
  year_long: "Year Long",
  fall_session_1: "Fall Session 1",
  fall_session_2: "Fall Session 2",
  spring_session_1: "Spring Session 1",
  spring_session_2: "Spring Session 2",
};

export default function AdminClassProposalsPage() {
  const { hasPermission } = usePermissions();

  if (!hasPermission("admin.classes.view")) {
    return (
      <div className="rounded-2xl border border-brand-sand/40 bg-white p-6 shadow-sm">
        <h1 className="brand-title text-2xl text-brand-navy">
          Class Proposals
        </h1>
        <p className="mt-2 text-sm text-brand-taupe">
          You don't have permission to view class proposals.
        </p>
        <Link
          to="/admin"
          className="focus-ring mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy"
        >
          <ArrowLeft size={14} /> Admin
        </Link>
      </div>
    );
  }

  return <ClassProposalsSection />;
}

function ClassProposalsSection() {
  const { hasPermission } = usePermissions();
  const [proposals, setProposals] = useState([]);
  const [years, setYears] = useState([]);
  const [yearId, setYearId] = useState("");
  const [statusFilter, setStatusFilter] = useState("needs_review");
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionId, setActionId] = useState(null);
  const [view, setView] = useState("proposals"); // "proposals" | "schedule"

  async function refresh() {
    setError("");
    try {
      const [rows, yearList] = await Promise.all([
        loadAdminClassProposals(),
        loadAdminSchoolYearOptions(),
      ]);
      setProposals(rows);
      setYears(yearList);
      setYearId(
        (current) =>
          current ||
          (yearList.find((y) => y.is_current) ?? yearList[0])?.id ||
          "",
      );
    } catch (err) {
      console.error("Failed to load admin class proposals", err);
      setError(err?.message || "Class proposals could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const inYear = useMemo(
    () => proposals.filter((p) => !yearId || p.school_year_id === yearId),
    [proposals, yearId],
  );
  const counts = useMemo(
    () =>
      Object.fromEntries(
        FILTERS.map((f) => [f.value, inYear.filter(f.match).length]),
      ),
    [inYear],
  );
  const shown = useMemo(() => {
    const f = FILTERS.find((x) => x.value === statusFilter) ?? FILTERS[0];
    // Waiting proposals: oldest first. Everything else: newest first.
    const dir = statusFilter === "needs_review" ? 1 : -1;
    const when = (p) => String(p.submitted_at ?? p.created_at ?? "");
    return inYear
      .filter(f.match)
      .sort((a, b) => dir * when(a).localeCompare(when(b)));
  }, [inYear, statusFilter]);

  const otherYearsWaiting = proposals.filter(
    (p) => p.school_year_id !== yearId && WAITING.includes(p.status),
  );
  const selectedProposal = proposals.find((p) => p.id === selectedId) ?? null;

  return (
    <div className="space-y-5">
      <header>
        <Link
          to="/admin"
          className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy"
        >
          <ArrowLeft size={14} /> Admin
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="brand-title flex flex-wrap items-center gap-3 text-3xl text-brand-navy">
              Class Proposals
              {!loading && counts.needs_review > 0 && (
                <span className="rounded-full bg-brand-gold/20 px-2.5 py-1 font-sans text-xs font-extrabold text-brand-navy">
                  {counts.needs_review} need review
                </span>
              )}
            </h1>
            <p className="mt-1 text-sm text-brand-taupe">
              Approving a proposal publishes the class in the catalog.
            </p>
            <Link
              to="/admin/public-catalog"
              className="focus-ring mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-brand-navy underline-offset-2 hover:underline"
            >
              <Globe size={15} className="text-brand-sky" /> Public catalog for
              latterup.org
            </Link>
          </div>
          <label className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-brand-taupe">
            School year
            <select
              value={yearId}
              onChange={(e) => setYearId(e.target.value)}
              className="focus-ring rounded-xl border border-brand-sand/45 bg-white px-3 py-2 text-sm normal-case tracking-normal text-brand-navy shadow-sm"
            >
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                  {y.is_current ? " (current)" : ""}
                  {y.is_enrollment_year && !y.is_current ? " (enrollment)" : ""}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <div role="tablist" aria-label="Class proposal views" className="flex gap-1 border-b border-brand-sand/40">
        {[["proposals", "Proposals"], ["schedule", "Schedule"]].map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={view === key}
            onClick={() => setView(key)}
            className={`focus-ring -mb-px rounded-t-xl border-b-2 px-4 py-2.5 text-sm font-extrabold transition ${
              view === key ? "border-brand-navy text-brand-navy" : "border-transparent text-brand-taupe hover:text-brand-navy"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {view === "schedule" && <ClassScheduleBoard schoolYearId={yearId} />}

      {view === "proposals" && otherYearsWaiting.length > 0 && (
        <p className="rounded-xl border border-brand-gold/40 bg-brand-gold/10 px-4 py-2.5 text-sm text-brand-navy">
          {otherYearsWaiting.length}{" "}
          {otherYearsWaiting.length === 1 ? "proposal is" : "proposals are"}{" "}
          also waiting in{" "}
          {[...new Set(otherYearsWaiting.map((p) => p.school_year_name))].join(
            ", ",
          )}
          .
        </p>
      )}

      {view === "proposals" && <>
      <div className="flex flex-wrap gap-1 rounded-xl bg-brand-sand/15 p-1 sm:inline-flex">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setStatusFilter(f.value)}
            className={`focus-ring rounded-lg px-3 py-1.5 text-sm font-semibold ${
              statusFilter === f.value
                ? "bg-white text-brand-navy shadow-sm"
                : "text-brand-taupe hover:text-brand-navy"
            }`}
          >
            {f.label}
            {!loading && (
              <span className="ml-1.5 text-xs opacity-70">
                {counts[f.value]}
              </span>
            )}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-brand-junior/35 bg-brand-junior/5 p-4 text-sm text-brand-navy">
          {error}
        </div>
      )}

      {loading ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-brand-taupe">
          <Loader2 size={16} className="animate-spin" /> Loading…
        </p>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-brand-sand/40 bg-white p-8 text-center shadow-sm">
          <CheckCircle2 size={26} className="mx-auto text-brand-gold" />
          <p className="mt-2 font-extrabold text-brand-navy">
            {statusFilter === "needs_review" ? "All caught up" : "Nothing here"}
          </p>
          <p className="mt-1 text-sm text-brand-taupe">
            {statusFilter === "needs_review"
              ? "No proposals are waiting for review this year."
              : "No proposals match this filter."}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-brand-sand/25 overflow-hidden rounded-2xl border border-brand-sand/40 bg-white shadow-sm">
          {shown.map((proposal) => (
            <li key={proposal.id}>
              <ProposalListItem
                proposal={proposal}
                onSelect={() => setSelectedId(proposal.id)}
              />
            </li>
          ))}
        </ul>
      )}
      </>}

      {selectedProposal && (
        <ProposalDetailDrawer
          proposal={selectedProposal}
          onClose={() => {
            setSelectedId(null);
            setActionError("");
          }}
          canApprove={hasPermission("admin.classes.approve")}
          onRefresh={refresh}
          acting={actionId === selectedProposal.id}
          actionError={actionError}
          onDecision={async (
            action,
            reviewNotes,
            contributionOpportunityId,
          ) => {
            setActionError("");
            setActionId(selectedProposal.id);
            try {
              if (action === "approved") {
                await approveAdminClassProposal(
                  selectedProposal.id,
                  reviewNotes,
                  contributionOpportunityId,
                );
              } else {
                await reviewAdminClassProposal(
                  selectedProposal.id,
                  action,
                  reviewNotes,
                );
              }
              await refresh();
            } catch (err) {
              console.error("Failed to review class proposal", err);
              setActionError(
                err?.message || "This proposal could not be reviewed.",
              );
            } finally {
              setActionId(null);
            }
          }}
        />
      )}
    </div>
  );
}

// One line per proposal: title, program/type tags, teachers, date, status.
function ProposalListItem({ proposal, onSelect }) {
  const teachers = (Array.isArray(proposal.teachers) ? proposal.teachers : [])
    .map(
      (t) =>
        t.display_name ||
        [t.preferred_name || t.first_name, t.last_name]
          .filter(Boolean)
          .join(" "),
    )
    .filter(Boolean)
    .join(", ");
  const junior = proposal.program === "junior";
  const when = proposal.submitted_at || proposal.created_at;

  return (
    <button
      type="button"
      onClick={onSelect}
      className="focus-ring group flex w-full items-center gap-4 px-4 py-3 text-left transition hover:bg-brand-sand/5"
    >
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-extrabold text-brand-navy">
            {proposal.proposed_title || "Untitled proposal"}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
              junior
                ? "bg-brand-junior/15 text-[#9f3d39]"
                : "bg-brand-sky/20 text-brand-navy"
            }`}
          >
            {junior ? "Junior" : "Youth"}
          </span>
          {!junior && proposal.proposed_category && (
            <span className="rounded-full bg-brand-navy/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-brand-navy">
              {proposal.proposed_category}
            </span>
          )}
        </p>
        <p className="mt-0.5 text-xs text-brand-taupe">
          {[
            teachers || proposal.submitted_by_name || "Unknown teacher",
            when && `Submitted ${shortDate(when)}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <ListStatus status={proposal.status} />
      <ChevronRight
        size={18}
        className="shrink-0 text-brand-sand group-hover:text-brand-sky"
      />
    </button>
  );
}

function ListStatus({ status }) {
  const waiting = WAITING.includes(status);
  const label = waiting
    ? "Needs review"
    : status === "revision_requested"
      ? "Sent back"
      : titleCase(status || "unknown");
  const style = waiting
    ? "bg-brand-gold/20 text-brand-navy"
    : status === "revision_requested"
      ? "bg-brand-sky/20 text-brand-navy"
      : status === "approved"
        ? "bg-emerald-50 text-emerald-800"
        : status === "denied"
          ? "bg-brand-junior/10 text-[#9f3d39]"
          : "bg-stone-100 text-brand-taupe";
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${style}`}
    >
      {label}
    </span>
  );
}

function shortDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function ProposalDetailDrawer({
  proposal,
  onClose,
  canApprove,
  onRefresh,
  acting,
  actionError,
  onDecision,
}) {
  const [reviewNotes, setReviewNotes] = useState(proposal.review_notes || "");
  const [countsToward, setCountsToward] = useState("");
  const [teachingOptions, setTeachingOptions] = useState([]);
  const [pendingAction, setPendingAction] = useState(null);
  const [reviewHistory, setReviewHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const waiting = WAITING.includes(proposal.status);
  const junior = proposal.program === "junior";
  const teachers = Array.isArray(proposal.teachers) ? proposal.teachers : [];
  const periods = Array.isArray(proposal.responses?.offering_periods)
    ? proposal.responses.offering_periods
    : [];
  const meetings = Array.isArray(proposal.responses?.meetings)
    ? proposal.responses.meetings
    : [];

  useEffect(() => {
    if (!waiting) return undefined;
    let cancelled = false;
    loadTeachingOpportunitiesForProposal(proposal.id)
      .then((list) => !cancelled && setTeachingOptions(list))
      .catch(() => !cancelled && setTeachingOptions([]));
    return () => {
      cancelled = true;
    };
  }, [proposal.id, waiting]);

  useEffect(() => {
    setReviewNotes(proposal.review_notes || "");
    setPendingAction(null);
  }, [proposal.id, proposal.review_notes]);

  useEffect(() => {
    let active = true;
    setHistoryLoading(true);
    setHistoryError("");
    loadClassProposalReviewHistory(proposal.id)
      .then((rows) => active && setReviewHistory(rows))
      .catch((err) => {
        console.error("Failed to load proposal review history", err);
        if (active)
          setHistoryError(
            err?.message || "Review history could not be loaded.",
          );
      })
      .finally(() => active && setHistoryLoading(false));
    return () => {
      active = false;
    };
  }, [proposal.id, proposal.status, proposal.reviewed_at]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => event.key === "Escape" && !acting && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, acting]);

  const teacherNames = teachers
    .map(
      (t) =>
        t.display_name ||
        [t.preferred_name || t.first_name, t.last_name]
          .filter(Boolean)
          .join(" "),
    )
    .filter(Boolean);
  const classSize = proposal.unlimited_enrollment
    ? "No limit"
    : proposal.max_enrollment
      ? `${proposal.max_enrollment} students`
      : "Year default";
  const fieldClass =
    "focus-ring mt-1.5 w-full rounded-xl border border-brand-sand/45 bg-white px-3 py-2 text-sm font-normal text-brand-navy shadow-sm placeholder:text-brand-taupe/55 disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        onClick={() => !acting && onClose()}
        className="absolute inset-0 bg-brand-navy/40"
        aria-label="Close proposal details"
      />

      <aside className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div
          className={`h-1.5 shrink-0 ${junior ? "bg-brand-junior" : "bg-brand-sky"}`}
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-brand-sand/30 px-6 py-4">
          <div className="min-w-0">
            <h2 className="brand-title text-2xl leading-tight text-brand-navy">
              {proposal.proposed_title}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                  junior
                    ? "bg-brand-junior/15 text-[#9f3d39]"
                    : "bg-brand-sky/20 text-brand-navy"
                }`}
              >
                {formatProgram(proposal.program)}
              </span>
              <ListStatus status={proposal.status} />
              {proposal.school_year_name && (
                <span className="text-xs font-semibold text-brand-taupe">
                  {proposal.school_year_name}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-sm text-brand-taupe">
              {[
                proposal.submitted_by_name || "Unknown submitter",
                proposal.submitted_at &&
                  `submitted ${formatDateTime(proposal.submitted_at)}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={acting}
            className="focus-ring -mr-2 shrink-0 rounded-lg p-1.5 text-brand-navy transition hover:bg-brand-sand/15"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Status note for decided / returned proposals */}
          {proposal.status === "revision_requested" && (
            <Notice
              tone="gold"
              icon={RotateCcw}
              title="Waiting for the teacher to revise"
            >
              The teacher can edit and resubmit this proposal; it comes back to
              Needs review when they do.
              {proposal.review_notes && <Quote>{proposal.review_notes}</Quote>}
            </Notice>
          )}
          {proposal.status === "denied" && (
            <Notice tone="red" icon={Ban} title="Proposal denied">
              {proposal.review_notes && <Quote>{proposal.review_notes}</Quote>}
            </Notice>
          )}
          {proposal.status === "approved" && (
            <Notice
              tone="green"
              icon={CheckCircle2}
              title="Approved and published"
            >
              The class is in the catalog and on the teacher's Teaching page.
              Registration opens on its own schedule.
            </Notice>
          )}

          {/* Class details */}
          <Block title="Schedule check">
            <ProposalScheduleCheck
              proposal={proposal}
              canEdit={canApprove && ["submitted", "under_review", "revision_requested"].includes(proposal.status)}
              onChanged={onRefresh}
            />
          </Block>

          <Block title="Class details">
            <dl className="grid gap-x-6 gap-y-3 rounded-2xl border border-brand-sand/40 bg-stone-50 p-4 text-sm sm:grid-cols-2">
              <Fact label={teacherNames.length > 1 ? "Teachers" : "Teacher"}>
                {teacherNames.length ? (
                  teacherNames.join(", ")
                ) : (
                  <Muted>No teachers attached</Muted>
                )}
              </Fact>
              <Fact label={periods.length > 1 ? "Sessions" : "Term or session"}>
                {periods.length ? (
                  periods.map(formatPeriod).join(", ")
                ) : (
                  <Muted>Not specified</Muted>
                )}
              </Fact>
              <Fact label="Meets">
                {meetings.length ? (
                  meetings.map((m, i) => (
                    <span
                      key={`${m.sequence ?? i}-${m.day_of_week}-${m.start_time}`}
                      className="block"
                    >
                      {formatClassMeetingRow({
                        timezone: "America/New_York",
                        ...m,
                      })}
                    </span>
                  ))
                ) : (
                  <Muted>No meeting times</Muted>
                )}
              </Fact>
              <Fact label="Class size">{classSize}</Fact>
              <div>
                <ProposalClassType
                  proposal={proposal}
                  canEdit={canApprove}
                  bare
                />
              </div>
              <Fact label="Materials fee">
                {Number(proposal.proposed_fee) > 0
                  ? `${formatFee(proposal.proposed_fee)} per student`
                  : "None"}
              </Fact>
              <Fact label="From a contribution claim">
                {proposal.contribution_application_id ? "Yes" : "No"}
              </Fact>
            </dl>
          </Block>

          <Block title="Description">
            {proposal.description ? (
              <p className="whitespace-pre-wrap text-sm leading-6 text-brand-navy/80">
                {proposal.description}
              </p>
            ) : (
              <Muted>Not provided</Muted>
            )}
          </Block>

          <Block title="Prerequisites">
            {proposal.prerequisites ? (
              <p className="whitespace-pre-wrap text-sm leading-6 text-brand-navy/80">
                {proposal.prerequisites}
              </p>
            ) : (
              <Muted>None</Muted>
            )}
          </Block>

          {(proposal.syllabus_url || proposal.intro_video_url) && (
            <Block title="Links">
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-bold">
                {proposal.syllabus_url && (
                  <a
                    href={proposal.syllabus_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-brand-navy underline-offset-2 hover:underline"
                  >
                    Syllabus{" "}
                    <ExternalLink size={12} className="text-brand-taupe" />
                  </a>
                )}
                {proposal.intro_video_url && (
                  <a
                    href={proposal.intro_video_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-brand-navy underline-offset-2 hover:underline"
                  >
                    Intro video{" "}
                    <ExternalLink size={12} className="text-brand-taupe" />
                  </a>
                )}
              </div>
            </Block>
          )}

          <Block title="Review history">
            {historyLoading ? (
              <p className="flex items-center gap-2 text-sm text-brand-taupe">
                <Loader2 size={14} className="animate-spin" /> Loading…
              </p>
            ) : historyError ? (
              <p className="text-sm text-red-700">{historyError}</p>
            ) : reviewHistory.length === 0 ? (
              <Muted>No review activity yet</Muted>
            ) : (
              <ol className="space-y-2 border-l-2 border-brand-sand/40 pl-3">
                {reviewHistory.map((event) => (
                  <li key={event.id} className="text-sm">
                    <p className="text-brand-navy">
                      <span className="font-bold">
                        {reviewActionLabel(event.action)}
                      </span>
                      <span className="text-brand-taupe">
                        {" · "}
                        {event.actor_name || "System"} ·{" "}
                        {formatDateTime(event.created_at)}
                      </span>
                    </p>
                    {event.notes && (
                      <p className="mt-0.5 whitespace-pre-wrap text-brand-navy/80">
                        {event.notes}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Block>
        </div>

        {/* Review decision, pinned at the bottom while the proposal is waiting */}
        {waiting && (
          <div className="max-h-[55vh] shrink-0 space-y-3 overflow-y-auto border-t border-brand-sand/30 bg-stone-50 px-6 py-4">
            {canApprove ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-extrabold text-brand-navy">
                    Counts toward{" "}
                    <span className="font-normal text-brand-taupe">
                      (required to approve)
                    </span>
                    <select
                      value={countsToward}
                      onChange={(event) => setCountsToward(event.target.value)}
                      disabled={acting}
                      className={fieldClass}
                    >
                      <option value="">Choose a teaching contribution…</option>
                      {teachingOptions.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.contribution_type} · {o.code ? `${o.code} ` : ""}
                          {o.title}
                        </option>
                      ))}
                    </select>
                    <span className="mt-1 block font-normal text-brand-taupe">
                      The teachers' families get this contribution for the
                      class's sessions.
                    </span>
                  </label>
                  <label className="block text-xs font-extrabold text-brand-navy">
                    Review note{" "}
                    <span className="font-normal text-brand-taupe">
                      (required to send back or deny)
                    </span>
                    <textarea
                      value={reviewNotes}
                      onChange={(event) => setReviewNotes(event.target.value)}
                      rows={3}
                      disabled={acting}
                      placeholder="Context for the teacher and the history…"
                      className={fieldClass}
                    />
                  </label>
                </div>

                {actionError && (
                  <p
                    role="alert"
                    className="text-sm font-semibold text-red-700"
                  >
                    {actionError}
                  </p>
                )}

                {pendingAction ? (
                  <div className="rounded-xl border border-brand-navy/20 bg-white p-3">
                    <p className="text-sm font-extrabold text-brand-navy">
                      {confirmationTitle(pendingAction)}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-brand-taupe">
                      {confirmationDescription(pendingAction)}
                    </p>
                    <div className="mt-3 flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingAction(null)}
                        disabled={acting}
                        className="focus-ring rounded-xl border border-brand-sand/50 bg-white px-3 py-2 text-xs font-extrabold text-brand-navy disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onDecision(
                            pendingAction,
                            reviewNotes,
                            countsToward || null,
                          )
                        }
                        disabled={acting}
                        className={`focus-ring inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold disabled:opacity-50 ${
                          pendingAction === "denied"
                            ? "bg-[#9f3d39] text-white"
                            : pendingAction === "revision_requested"
                              ? "bg-brand-gold text-brand-navy"
                              : "bg-brand-navy text-white"
                        }`}
                      >
                        {acting && (
                          <Loader2 size={14} className="animate-spin" />
                        )}
                        Confirm {decisionButtonLabel(pendingAction)}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingAction("approved")}
                      disabled={acting || !countsToward}
                      className="focus-ring inline-flex items-center gap-2 rounded-xl bg-brand-navy px-4 py-2 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <CheckCircle2 size={16} /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingAction("revision_requested")}
                      disabled={acting || !reviewNotes.trim()}
                      className="focus-ring inline-flex items-center gap-2 rounded-xl border border-brand-gold/60 bg-white px-4 py-2 text-sm font-extrabold text-brand-navy disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <RotateCcw size={16} /> Send back
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingAction("denied")}
                      disabled={acting || !reviewNotes.trim()}
                      className="focus-ring inline-flex items-center gap-2 rounded-xl border border-brand-junior/45 bg-white px-4 py-2 text-sm font-extrabold text-[#9f3d39] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Ban size={16} /> Deny
                    </button>
                  </div>
                )}

                <p className="text-xs leading-relaxed text-brand-taupe">
                  Approving publishes the class (sessions, teachers and meeting
                  times) but doesn't open registration. Sending back lets the
                  teacher edit and resubmit; denying closes it.
                </p>
              </>
            ) : (
              <p className="text-xs text-brand-taupe">
                You can view proposals. Reviewing them needs the class approval
                permission.
              </p>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

function Block({ title, children }) {
  return (
    <section>
      <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Fact({ label, children }) {
  return (
    <div>
      <dt className="text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">
        {label}
      </dt>
      <dd className="mt-0.5 font-semibold text-brand-navy">{children}</dd>
    </div>
  );
}

function Muted({ children }) {
  return (
    <span className="text-sm font-normal italic text-brand-taupe/80">
      {children}
    </span>
  );
}

function Quote({ children }) {
  return (
    <span className="mt-2 block whitespace-pre-wrap rounded-lg bg-white/70 p-2.5 text-sm text-brand-navy">
      {children}
    </span>
  );
}

function Notice({ tone, icon: Icon, title, children }) {
  const styles = {
    gold: "border-brand-gold/45 bg-brand-gold/10 text-brand-navy",
    red: "border-brand-junior/35 bg-brand-junior/5 text-[#9f3d39]",
    green: "border-emerald-200 bg-emerald-50 text-emerald-800",
  }[tone];
  return (
    <div className={`rounded-xl border px-4 py-3 ${styles}`}>
      <p className="flex items-center gap-2 text-sm font-extrabold">
        <Icon size={16} /> {title}
      </p>
      {children && (
        <div className="mt-1 text-xs leading-relaxed opacity-90">
          {children}
        </div>
      )}
    </div>
  );
}

function reviewActionLabel(action) {
  const labels = {
    submitted: "Submitted",
    resubmitted: "Resubmitted",
    under_review: "Marked under review",
    revision_requested: "Revision requested",
    approved: "Approved",
    denied: "Denied",
    withdrawn: "Withdrawn",
  };
  return labels[action] || titleCase(action);
}

function decisionButtonLabel(action) {
  if (action === "approved") return "approval";
  if (action === "revision_requested") return "revision request";
  if (action === "denied") return "denial";
  return "decision";
}

function confirmationTitle(action) {
  if (action === "approved") return "Approve and publish this class?";
  if (action === "revision_requested")
    return "Return this proposal for revision?";
  if (action === "denied") return "Deny this proposal?";
  return "Confirm review decision";
}

function confirmationDescription(action) {
  if (action === "approved") {
    return "This approves the proposal once, creates the course and its scheduled offerings, and publishes them immediately in the class catalog. Registration does not open automatically. This action cannot be repeated.";
  }
  if (action === "revision_requested") {
    return "The proposal will stay open and the teacher will be able to edit and resubmit the same proposal. Your review note will be preserved in history.";
  }
  if (action === "denied") {
    return "This closes the proposal as denied. The review note will be preserved in history.";
  }
  return "Confirm this action.";
}

function formatProgram(program) {
  return program === "junior"
    ? "Junior"
    : program === "youth"
      ? "Youth"
      : titleCase(program || "");
}

function formatPeriod(period) {
  return PERIOD_LABELS[period] || titleCase(period);
}

function formatFee(value) {
  if (value === null || value === undefined || value === "") {
    return "Not specified";
  }

  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return String(value);
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

function formatDateTime(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function titleCase(value) {
  return String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}