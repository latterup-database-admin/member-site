import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ChevronDown, ChevronRight, ExternalLink, Loader2, X, XCircle } from "lucide-react";

import { usePermissions } from "../contexts/PermissionContext";
import {
  loadAdminContributionApplications,
  reviewAdminContributionApplication,
} from "../data/adminContributionApplications";
import { loadAdminSchoolYearOptions } from "../data/adminMembershipEnrollment";

// Contribution Approvals: members' claims for contribution spots (teaching, committees, board…).
// Pick a school year, review what's waiting, approve or deny. Class proposals are reviewed on their own page.

const WAITING = ["submitted", "under_review"];

const FILTERS = [
  { value: "needs_review", label: "Needs review", match: (a) => WAITING.includes(a.status) },
  { value: "approved", label: "Approved", match: (a) => a.status === "approved" },
  { value: "denied", label: "Denied", match: (a) => a.status === "denied" },
  { value: "all", label: "All", match: () => true },
];

// Same sections as the Contributions pages.
const SECTIONS = {
  leadership: { title: "Leadership & Board", tag: "bg-brand-navy/10 text-brand-navy" },
  committees: { title: "Committees", tag: "bg-brand-sky/20 text-brand-navy" },
  specialists: { title: "Specialists", tag: "bg-brand-gold/20 text-brand-navy" },
  junior_teaching: { title: "Junior Teaching", tag: "bg-brand-junior/15 text-[#9f3d39]" },
  youth_teaching: { title: "Youth Teaching", tag: "bg-brand-sand/30 text-brand-navy" },
  other: { title: "Other", tag: "bg-stone-100 text-brand-taupe" },
};

function sectionFor(a) {
  const t = a.contribution_type;
  if (t === "Administration") return "leadership";
  if (t === "Committee") return "committees";
  if (t === "Specialist") return "specialists";
  if (t === "Junior Teacher") return "junior_teaching";
  if (t === "Youth Teacher") return "youth_teaching";
  if (t === "Teaching") {
    const hint = `${a.age_group ?? ""} ${a.opportunity_title ?? ""}`;
    return /junior/i.test(hint) ? "junior_teaching" : "youth_teaching";
  }
  return "other";
}

export default function AdminContributionApplicationsPage() {
  const { hasPermission } = usePermissions();

  if (!hasPermission("admin.contributions.view")) {
    return (
      <div className="rounded-2xl border border-brand-sand/40 bg-white p-6 shadow-sm">
        <h1 className="brand-title text-2xl text-brand-navy">Contribution Approvals</h1>
        <p className="mt-2 text-sm text-brand-taupe">You don't have permission to view contribution approvals.</p>
        <BackLink />
      </div>
    );
  }

  return <ApprovalsQueue canApprove={hasPermission("admin.contributions.approve")} />;
}

function ApprovalsQueue({ canApprove }) {
  const [applications, setApplications] = useState([]);
  const [years, setYears] = useState([]);
  const [yearId, setYearId] = useState("");
  const [filter, setFilter] = useState("needs_review");
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function refresh() {
    setError("");
    try {
      const [rows, yearList] = await Promise.all([loadAdminContributionApplications(), loadAdminSchoolYearOptions()]);
      setApplications(rows);
      setYears(yearList);
      setYearId((current) => current || (yearList.find((y) => y.is_current) ?? yearList[0])?.id || "");
    } catch (err) {
      setError(err?.message || "Contribution claims could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const inYear = useMemo(
    () => applications.filter((a) => !yearId || a.school_year_id === yearId),
    [applications, yearId],
  );
  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.value, inYear.filter(f.match).length])),
    [inYear],
  );
  const shown = useMemo(() => {
    const f = FILTERS.find((x) => x.value === filter) ?? FILTERS[0];
    const list = inYear.filter(f.match);
    // Waiting claims: oldest first. Everything else: newest first.
    const dir = filter === "needs_review" ? 1 : -1;
    return [...list].sort((a, b) => dir * String(a.submitted_at ?? "").localeCompare(String(b.submitted_at ?? "")));
  }, [inYear, filter]);

  const selected = applications.find((a) => a.id === selectedId) ?? null;
  const otherYearsWaiting = applications.filter((a) => a.school_year_id !== yearId && WAITING.includes(a.status));

  return (
    <div className="space-y-5">
      <header>
        <BackLink />
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="brand-title flex flex-wrap items-center gap-3 text-3xl text-brand-navy">
              Contribution Approvals
              {!loading && counts.needs_review > 0 && (
                <span className="rounded-full bg-brand-gold/20 px-2.5 py-1 font-sans text-xs font-extrabold text-brand-navy">
                  {counts.needs_review} need review
                </span>
              )}
            </h1>
            <p className="mt-1 text-sm text-brand-taupe">Members' claims for contribution spots. Class proposals are reviewed on their own page.</p>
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

      {otherYearsWaiting.length > 0 && (
        <p className="rounded-xl border border-brand-gold/40 bg-brand-gold/10 px-4 py-2.5 text-sm text-brand-navy">
          {otherYearsWaiting.length} {otherYearsWaiting.length === 1 ? "claim is" : "claims are"} also waiting in{" "}
          {[...new Set(otherYearsWaiting.map((a) => a.school_year_name))].join(", ")}.
        </p>
      )}

      <div className="flex flex-wrap gap-1 rounded-xl bg-brand-sand/15 p-1 sm:inline-flex">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={`focus-ring rounded-lg px-3 py-1.5 text-sm font-semibold ${
              filter === f.value ? "bg-white text-brand-navy shadow-sm" : "text-brand-taupe hover:text-brand-navy"
            }`}
          >
            {f.label}
            {!loading && <span className="ml-1.5 text-xs opacity-70">{counts[f.value]}</span>}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-brand-junior/35 bg-brand-junior/5 p-4 text-sm text-brand-navy">{error}</div>
      )}

      {loading ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-brand-taupe">
          <Loader2 size={16} className="animate-spin" /> Loading…
        </p>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-brand-sand/40 bg-white p-8 text-center shadow-sm">
          <CheckCircle2 size={26} className="mx-auto text-brand-gold" />
          <p className="mt-2 font-extrabold text-brand-navy">{filter === "needs_review" ? "All caught up" : "Nothing here"}</p>
          <p className="mt-1 text-sm text-brand-taupe">
            {filter === "needs_review" ? "No claims are waiting for review this year." : "No claims match this filter."}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-brand-sand/25 overflow-hidden rounded-2xl border border-brand-sand/40 bg-white shadow-sm">
          {shown.map((a) => {
            const section = SECTIONS[sectionFor(a)];
            return (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(a.id)}
                  className="focus-ring group flex w-full items-center gap-4 px-4 py-3 text-left transition hover:bg-brand-sand/5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-brand-navy">{a.opportunity_title || "Contribution claim"}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${section.tag}`}>{section.title}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-brand-taupe">
                      {[a.submitted_by_name || "Unknown member", a.household_name, a.submitted_at && `Submitted ${shortDate(a.submitted_at)}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <StatusBadge status={a.status} />
                  <ChevronRight size={18} className="shrink-0 text-brand-sand group-hover:text-brand-sky" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selected && (
        <ClaimPanel
          application={selected}
          canApprove={canApprove}
          onClose={() => setSelectedId(null)}
          onChanged={refresh}
        />
      )}
    </div>
  );
}

function ClaimPanel({ application: a, canApprove, onClose, onChanged }) {
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [showOpportunity, setShowOpportunity] = useState(false);
  const waiting = WAITING.includes(a.status);
  const section = SECTIONS[sectionFor(a)];

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [busy, onClose]);

  async function review(action) {
    setBusy(action);
    setError("");
    try {
      await reviewAdminContributionApplication({ applicationId: a.id, action, reviewNotes: notes });
      await onChanged();
      onClose();
    } catch (err) {
      setError(err?.message || "The review could not be saved.");
    } finally {
      setBusy("");
    }
  }

  const facts = [
    ["Type", a.contribution_type],
    ["Program", a.age_group],
    ["School year", a.school_year_name],
    ["Coverage", coverageText(a)],
    ["Committee", a.committee],
    ["Cycle", a.cycle],
    ["Oversight", a.oversight_group],
    ["Registration benefits", benefitsText(a.registration_benefits)],
    ["Junior sessions", (a.junior_session_coverage ?? []).map(periodLabel).join(", ")],
  ].filter(([, v]) => v);
  const answers = memberAnswers(a.responses);
  const proposals = Array.isArray(a.linked_class_proposals) ? a.linked_class_proposals : [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close" onClick={() => !busy && onClose()} className="absolute inset-0 bg-brand-navy/40" />

      <aside className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-brand-sand/30 px-6 py-4">
          <div className="min-w-0">
            <h2 className="brand-title text-2xl leading-tight text-brand-navy">{a.opportunity_title || "Contribution claim"}</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${section.tag}`}>{section.title}</span>
              <StatusBadge status={a.status} />
            </div>
            <p className="mt-1.5 text-sm text-brand-taupe">
              {[a.submitted_by_name, a.household_name, a.submitted_at && `submitted ${shortDate(a.submitted_at)}`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={Boolean(busy)} className="focus-ring -mr-2 rounded-lg p-1.5 text-brand-navy hover:bg-brand-sand/15" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <Block title="What they're claiming">
            <dl className="grid gap-x-6 gap-y-3 rounded-2xl border border-brand-sand/40 bg-stone-50 p-4 text-sm sm:grid-cols-2">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">{label}</dt>
                  <dd className="mt-0.5 font-semibold text-brand-navy">{value}</dd>
                </div>
              ))}
            </dl>
            {a.opportunity_description && (
              <div className="mt-2">
                <button type="button" onClick={() => setShowOpportunity((v) => !v)} className="inline-flex items-center gap-1 text-xs font-bold text-brand-navy underline">
                  {showOpportunity ? "Hide" : "Show"} opportunity details
                  <ChevronDown size={13} className={showOpportunity ? "rotate-180" : ""} />
                </button>
                {showOpportunity && (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-brand-navy/80">{a.opportunity_description}</p>
                )}
              </div>
            )}
          </Block>

          {answers.length > 0 && (
            <Block title="Their answers">
              <dl className="space-y-2.5 text-sm">
                {answers.map(([label, value]) => (
                  <div key={label}>
                    <dt className="font-bold text-brand-navy">{label}</dt>
                    <dd className="mt-0.5 whitespace-pre-wrap text-brand-navy/80">{value}</dd>
                  </div>
                ))}
              </dl>
            </Block>
          )}

          {proposals.length > 0 && (
            <Block title={proposals.length > 1 ? "Class proposals" : "Class proposal"}>
              <div className="space-y-2">
                {proposals.map((p) => (
                  <Link
                    key={p.id}
                    to="/admin/classes/proposals"
                    className="focus-ring flex items-center justify-between gap-3 rounded-xl border border-brand-sand/40 px-3 py-2.5 transition hover:border-brand-sky"
                  >
                    <span>
                      <span className="block text-sm font-bold text-brand-navy">{p.title}</span>
                      <span className="block text-xs text-brand-taupe">{titleCase(p.program)} · {titleCase(p.status)}</span>
                    </span>
                    <ExternalLink size={15} className="text-brand-sky" />
                  </Link>
                ))}
              </div>
            </Block>
          )}

          {!waiting && (a.reviewed_at || a.review_notes) && (
            <Block title="Review">
              <p className="text-sm text-brand-navy">
                {titleCase(a.status)}
                {a.reviewed_by_name ? ` by ${a.reviewed_by_name}` : ""}
                {a.reviewed_at ? ` on ${shortDate(a.reviewed_at)}` : ""}
              </p>
              {a.review_notes && <p className="mt-2 whitespace-pre-wrap rounded-xl bg-stone-50 p-3 text-sm text-brand-navy/80">{a.review_notes}</p>}
            </Block>
          )}
        </div>

        {waiting && (
          <div className="border-t border-brand-sand/30 bg-stone-50 px-6 py-4">
            {canApprove ? (
              <div className="space-y-3">
                <label className="block">
                  <span className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">Review notes (optional)</span>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={Boolean(busy)}
                    rows={2}
                    className="mt-1.5 w-full rounded-xl border border-brand-sand/45 bg-white px-3 py-2 text-sm text-brand-navy outline-none focus:border-brand-sky focus:ring-2 focus:ring-brand-sky/20"
                  />
                </label>
                {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => review("approve")}
                    disabled={Boolean(busy)}
                    className="focus-ring inline-flex items-center gap-2 rounded-xl bg-brand-navy px-4 py-2 text-sm font-extrabold text-white hover:bg-brand-navy/90 disabled:opacity-50"
                  >
                    {busy === "approve" ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => review("deny")}
                    disabled={Boolean(busy)}
                    className="focus-ring inline-flex items-center gap-2 rounded-xl border border-brand-junior/35 bg-white px-4 py-2 text-sm font-extrabold text-[#9f3d39] hover:bg-brand-junior/5 disabled:opacity-50"
                  >
                    {busy === "deny" ? <Loader2 size={16} className="animate-spin" /> : <XCircle size={16} />}
                    Deny
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-brand-taupe">You can view claims. Approving or denying needs the Approve Contributions permission.</p>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

// ---------- pieces ----------

function BackLink() {
  return (
    <Link to="/admin" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy">
      <ArrowLeft size={14} /> Admin
    </Link>
  );
}

function Block({ title, children }) {
  return (
    <section>
      <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">{title}</h3>
      {children}
    </section>
  );
}

function StatusBadge({ status }) {
  const waiting = WAITING.includes(status);
  const style = waiting
    ? "bg-brand-gold/20 text-brand-navy"
    : status === "approved"
      ? "bg-emerald-50 text-emerald-800"
      : status === "denied"
        ? "bg-brand-junior/10 text-[#9f3d39]"
        : "bg-stone-100 text-brand-taupe";
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${style}`}>
      {waiting ? "Needs review" : titleCase(status)}
    </span>
  );
}

// ---------- formatting ----------

// What the member wrote or chose, with readable labels. Internal settings are left out.
const HIDDEN_ANSWERS = new Set(["coverage_choice_mode", "selected_program", "selected_period"]);
const ANSWER_LABELS = { notes: "Notes", subject_area: "Subject area", program: "Program" };

function memberAnswers(responses) {
  if (!responses || typeof responses !== "object") return [];
  return Object.entries(responses)
    .filter(([key, value]) => !HIDDEN_ANSWERS.has(key) && value !== null && value !== "" && !(Array.isArray(value) && !value.length))
    .map(([key, value]) => [ANSWER_LABELS[key] || titleCase(key), answerText(value)]);
}

function answerText(value) {
  if (Array.isArray(value)) return value.map((v) => (typeof v === "object" ? JSON.stringify(v) : titleCase(String(v)))).join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  const s = String(value);
  return /^[a-z_]+$/.test(s) ? titleCase(s) : s;
}

// "Junior · Fall 1 + Fall 2", "Youth · Full Year", or the member's own choice.
function coverageText(a) {
  const r = a.responses ?? {};
  if (a.coverage_choice_mode === "choose_program" && r.selected_program) return `${titleCase(r.selected_program)} (member's choice)`;
  if (a.coverage_choice_mode === "choose_period" && (r.selected_program || r.selected_period)) {
    return `${[titleCase(r.selected_program), periodLabel(r.selected_period)].filter(Boolean).join(" · ")} (member's choice)`;
  }
  const rows = Array.isArray(a.structured_coverage) ? a.structured_coverage : [];
  if (!rows.length) return "";
  const parts = [];
  const youth = rows.filter((x) => x.program === "youth").map((x) => x.period);
  const junior = rows.filter((x) => x.program === "junior").map((x) => x.period);
  if (youth.length) parts.push(youth.includes("fall") && youth.includes("spring") ? "Youth · Full Year" : `Youth · ${youth.map(periodLabel).join(" + ")}`);
  if (junior.length) {
    const full = ["fall_session_1", "fall_session_2", "spring_session_1", "spring_session_2"].every((p) => junior.includes(p));
    parts.push(full ? "Junior · Full Year" : `Junior · ${junior.map(periodLabel).join(" + ")}`);
  }
  return parts.join("; ");
}

function benefitsText(list) {
  if (!Array.isArray(list) || !list.length) return "";
  return list.map((b) => `${titleCase(b.program)}: ${titleCase(b.benefit_type)}`).join("; ");
}

function periodLabel(value) {
  return (
    { fall: "Fall", spring: "Spring", year_long: "Year Long", fall_session_1: "Fall 1", fall_session_2: "Fall 2", spring_session_1: "Spring 1", spring_session_2: "Spring 2" }[value] ||
    titleCase(value)
  );
}

function titleCase(value) {
  if (!value) return "";
  return String(value).replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function shortDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}