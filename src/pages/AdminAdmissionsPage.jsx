import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, ChevronRight, Copy, Mail, Search, X } from "lucide-react";
import {
  loadAdmissionCases,
  loadAdmissionCase,
  updateAdmissionCase,
  loadAdmissionsLinks,
  saveAdmissionsLinks,
  convertAdmissionCase,
  markGoogleAccountCreated,
  loadConversionPreview,
} from "../data/adminAdmissions";

// Admissions: prospective families from interest form to member household.
// The list shows each family's next step; the drawer shows only the action for that step.

const STATUS = {
  interest_received: "Interest received",
  calendar_sent: "Calendar sent",
  application_submitted: "Application submitted",
  meeting_scheduled: "Meeting scheduled",
  meeting_completed: "Meeting held",
  under_review: "Under review",
  approved: "Approved",
  denied: "Denied",
  withdrawn: "Withdrawn",
  converted: "Member",
};

const IN_PROGRESS = ["interest_received", "calendar_sent", "application_submitted", "meeting_scheduled", "meeting_completed", "under_review", "approved"];
const NEEDS_ACTION = ["interest_received", "meeting_completed", "under_review", "approved"];

const FILTERS = [
  { value: "progress", label: "In progress", match: (c) => IN_PROGRESS.includes(c.status) },
  { value: "members", label: "Became members", match: (c) => c.status === "converted" },
  { value: "closed", label: "Denied / withdrawn", match: (c) => ["denied", "withdrawn"].includes(c.status) },
  { value: "all", label: "All", match: () => true },
];

// Progress line: Interest → Calendar → Application → Meeting → Decision → Member
const STEPS = ["Interest", "Calendar sent", "Application", "Meeting", "Decision", "Member"];
function stepIndex(c) {
  switch (c.status) {
    case "interest_received": return 0;
    case "calendar_sent": return 1;
    case "application_submitted": return 2;
    case "meeting_scheduled": return 2;
    case "meeting_completed":
    case "under_review": return 3;
    case "approved": return 4;
    case "converted": return 5;
    default: return -1;
  }
}

function nextStep(c) {
  switch (c.status) {
    case "interest_received": return "Send calendar link";
    case "calendar_sent": return c.application_submitted_at ? "Schedule the meeting" : "Waiting for application and meeting";
    case "application_submitted": return "Schedule the meeting";
    case "meeting_scheduled": return c.meeting_scheduled_at ? `Meeting ${formatDate(c.meeting_scheduled_at)}` : "Meeting scheduled";
    case "meeting_completed":
    case "under_review": return "Ready for a decision";
    case "approved": return "Create member household";
    case "converted": return "Member household created";
    case "denied": return "Denied";
    case "withdrawn": return "Withdrawn";
    default: return STATUS[c.status] ?? c.status;
  }
}

const LABELS = {
  email: "Email",
  first_name: "First name",
  last_name: "Last name",
  phone: "Phone",
  watched_orientation: "Watched orientation",
  location: "Location",
  know_anyone: "Knows anyone from Latter UP",
  heard_about: "How they heard about us",
  youth_count: "Middle & High School children",
  junior_count: "Elementary-age children",
  interests: "What interests them",
  contributions: "Family contributions",
  questions: "Questions for the open house",
  street: "Street",
  city: "City",
  state: "State/Province",
  country: "Country",
  referral: "Referral",
  family_bio: "Family bio",
  affiliation: "Affiliation",
  homeschool: "Homeschool",
  statement_of_faith_ack: "Statement of Faith",
  previous_experience: "Previous experience",
  other_experience: "Other experience",
  cooperative_ack: "Collaborative/Cooperative",
  needs: "Needs",
  expectations: "Expectations",
};

function Answers({ answers, formAnswers }) {
  const asked = new Map((formAnswers ?? []).map((a) => [a.question_key, a]));
  const show = (value) =>
    Array.isArray(value)
      ? value.join(", ")
      : value === "true"
        ? "Yes"
        : value === "false"
          ? "No"
          : value || "—";
  return (
    <dl className="space-y-3">
      {Object.entries(answers ?? {}).map(([key, value]) => (
        <div key={key}>
          <dt className="text-xs font-bold uppercase tracking-wide text-brand-taupe">
            {asked.get(key)?.prompt ?? LABELS[key] ?? key}
          </dt>
          <dd className="mt-0.5 whitespace-pre-wrap text-sm text-brand-navy">
            {show(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
}

function formatDateTime(value) {
  return value
    ? new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" })
    : "—";
}

function StatusPill({ status }) {
  const tone = ["approved", "converted"].includes(status)
    ? "bg-emerald-50 text-emerald-700"
    : ["denied", "withdrawn"].includes(status)
      ? "bg-stone-100 text-brand-taupe"
      : "bg-brand-gold/15 text-brand-navy";
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${tone}`}>{STATUS[status] ?? status}</span>;
}

export default function AdminAdmissionsPage() {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("progress");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [links, setLinks] = useState(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([loadAdmissionCases(), loadAdmissionsLinks()])
      .then(([list, l]) => {
        setCases(list);
        setLinks(l);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [reloadKey]);

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.value, cases.filter(f.match).length])), [cases]);

  const visible = useMemo(() => {
    const f = FILTERS.find((x) => x.value === filter) ?? FILTERS[0];
    const q = search.trim().toLowerCase();
    return cases
      .filter(f.match)
      .filter((c) => !q || [c.name, c.email].some((v) => String(v ?? "").toLowerCase().includes(q)))
      .sort((a, b) => Number(NEEDS_ACTION.includes(b.status)) - Number(NEEDS_ACTION.includes(a.status)));
  }, [cases, filter, search]);

  return (
    <div className="space-y-5">
      <header>
        <Link to="/admin" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy">
          <ArrowLeft size={14} /> Admin
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="brand-title text-3xl text-brand-navy">Admissions</h1>
            <p className="mt-1 text-sm text-brand-taupe">Prospective families, from interest form to member household.</p>
          </div>
          {links && <CalendarLinkSetting links={links} onSaved={() => setReloadKey((k) => k + 1)} />}
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              className={`focus-ring rounded-full border px-3 py-1.5 text-sm font-bold transition ${
                filter === f.value ? "border-brand-navy bg-brand-navy text-white" : "border-brand-sand/60 bg-white text-brand-navy hover:border-brand-sky"
              }`}
            >
              {f.label} <span className={filter === f.value ? "text-white/70" : "text-brand-taupe"}>{counts[f.value] ?? 0}</span>
            </button>
          ))}
        </div>
        <label className="relative block w-full sm:w-64">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-taupe" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email"
            className="focus-ring w-full rounded-xl border border-brand-sand/50 bg-white py-2 pl-9 pr-3 text-sm text-brand-navy"
          />
        </label>
      </div>

      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}

      {loading ? (
        <p className="text-brand-taupe">Loading…</p>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-brand-sand/60 bg-white p-6 text-center text-sm text-brand-taupe">No families here.</p>
      ) : (
        <ul className="divide-y divide-brand-sand/30 overflow-hidden rounded-2xl border border-brand-sand/40 bg-white shadow-sm">
          {visible.map((c) => {
            const action = NEEDS_ACTION.includes(c.status);
            return (
              <li key={c.id}>
                <button type="button" onClick={() => setSelectedId(c.id)} className="group flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-brand-sky/5">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-brand-navy group-hover:underline">{c.name || c.email}</span>
                      <StatusPill status={c.status} />
                    </p>
                    <p className="mt-0.5 truncate text-xs text-brand-taupe">
                      {[c.email, c.interest_submitted_at && `interest ${formatDate(c.interest_submitted_at)}`, c.application_submitted_at && `application ${formatDate(c.application_submitted_at)}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <span className={`hidden shrink-0 text-sm sm:block ${action ? "font-extrabold text-brand-navy" : "text-brand-taupe"}`}>
                    {action && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-brand-gold align-middle" />}
                    {nextStep(c)}
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-brand-sand group-hover:text-brand-sky" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selectedId && (
        <CasePanel
          caseId={selectedId}
          calendarUrl={links?.onboarding_calendar_url}
          onClose={() => setSelectedId(null)}
          onChanged={() => setReloadKey((k) => k + 1)}
        />
      )}
    </div>
  );
}

function CasePanel({ caseId, calendarUrl, onClose, onChanged }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState("");
  const [notesSaved, setNotesSaved] = useState(false);
  const [meetingAt, setMeetingAt] = useState("");
  const [decisionNote, setDecisionNote] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [googleEmail, setGoogleEmail] = useState("");
  const [preview, setPreview] = useState(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);

  useEffect(() => {
    if (detail?.case?.status !== "approved") {
      setPreview(null);
      return;
    }
    loadConversionPreview(caseId).then((p) => {
      setPreview(p);
      setGoogleEmail(p?.suggested_taken ? "" : (p?.suggested_google_email ?? ""));
    });
  }, [caseId, detail?.case?.status]);

  useEffect(() => {
    loadAdmissionCase(caseId)
      .then((d) => {
        setDetail(d);
        setNotes(d.case.internal_notes ?? "");
      })
      .catch((err) => setError(err.message));
  }, [caseId, refresh]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function run(fn) {
    setBusy(true);
    setError("");
    try {
      await fn();
      setRefresh((r) => r + 1);
      onChanged();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const act = (action, extra = {}) => run(() => updateAdmissionCase({ caseId, action, ...extra }));

  const c = detail?.case;
  const applicationLink = c ? `${window.location.origin}/apply?token=${c.application_token}` : "";
  const firstName = detail?.interest_forms?.[0]?.answers?.first_name || c?.name?.split(" ")[0] || "";
  const emailBody =
    `Hi ${firstName},\n\nThank you for your interest in Latter UP! Please use this link to schedule your welcome meeting with a board member:\n${calendarUrl || "[calendar link]"}\n\n` +
    `Before your meeting, please complete your New Family Application (at least 24 hours before your scheduled meeting):\n${applicationLink}\n\n` +
    `We look forward to meeting you!\nLatter UP Admissions`;
  const mailto = c ? `mailto:${c.email}?subject=${encodeURIComponent("Latter UP: Schedule your welcome meeting")}&body=${encodeURIComponent(emailBody)}` : "#";
  const closed = c && ["denied", "withdrawn", "converted"].includes(c.status);
  const step = c ? stepIndex(c) : -1;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-brand-navy/35" />
      <aside role="dialog" aria-modal="true" aria-label="Prospective family" className="relative flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        <div className="border-b border-brand-sand/30 px-6 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="brand-title text-2xl leading-tight text-brand-navy">{c?.name ?? "Loading…"}</h2>
              {c && (
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-brand-taupe">
                  <StatusPill status={c.status} />
                  <a href={`mailto:${c.email}`} className="underline-offset-2 hover:underline">{c.email}</a>
                  {c.phone && <span>· {c.phone}</span>}
                </p>
              )}
            </div>
            <button type="button" onClick={onClose} className="focus-ring -mr-2 rounded-lg p-1.5 text-brand-navy hover:bg-brand-sand/15" aria-label="Close">
              <X size={20} />
            </button>
          </div>
          {step >= 0 && (
            <ol className="mt-3 flex flex-wrap items-center gap-1 text-[11px] font-bold">
              {STEPS.map((s, i) => (
                <li key={s} className="flex items-center gap-1">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                      i < step ? "bg-emerald-50 text-emerald-700" : i === step ? "bg-brand-navy text-white" : "bg-stone-100 text-brand-taupe"
                    }`}
                  >
                    {i < step && <Check size={11} />}
                    {s}
                  </span>
                  {i < STEPS.length - 1 && <span className="text-brand-sand">›</span>}
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}

          {c && (
            <>
              {/* ---- The action for the current step ---- */}
              {c.status === "interest_received" && (
                <Box title="Next: send the calendar link" highlight>
                  {!calendarUrl && <p className="text-sm font-semibold text-[#9f3d39]">Set the calendar link at the top of the Admissions page first.</p>}
                  <pre className="whitespace-pre-wrap rounded-lg bg-stone-50 p-3 font-sans text-xs leading-relaxed text-brand-navy">{emailBody}</pre>
                  <div className="flex flex-wrap gap-2">
                    <a href={mailto} className="btn-primary inline-flex items-center gap-1.5 !px-4 !py-2 text-sm"><Mail size={15} /> Open in email</a>
                    <CopyButton text={emailBody} label="Copy message" />
                    <button type="button" className="btn-secondary !px-4 !py-2 text-sm" disabled={busy} onClick={() => act("calendar_sent")}>Mark as sent</button>
                  </div>
                </Box>
              )}

              {["interest_received", "calendar_sent", "application_submitted", "meeting_scheduled"].includes(c.status) && (
                <Box title={c.status === "meeting_scheduled" ? "Welcome meeting" : c.status === "interest_received" ? "Welcome meeting (once they book)" : "Next: the welcome meeting"} highlight={["calendar_sent", "application_submitted", "meeting_scheduled"].includes(c.status)}>
                  {c.status === "calendar_sent" && !detail.applications.length && (
                    <p className="text-sm text-brand-taupe">Waiting for them to book a time and send their application.</p>
                  )}
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="text-xs font-bold text-brand-navy">
                      Date and time
                      <input type="datetime-local" value={meetingAt} onChange={(e) => setMeetingAt(e.target.value)} className="mt-1 block rounded-lg border border-brand-sand/60 px-3 py-2 text-sm font-normal" />
                    </label>
                    <button type="button" className="btn-secondary !px-4 !py-2 text-sm" disabled={busy || !meetingAt} onClick={() => act("meeting_scheduled", { scheduledAt: new Date(meetingAt).toISOString() })}>
                      Save time
                    </button>
                    <button type="button" className="btn-primary !px-4 !py-2 text-sm" disabled={busy} onClick={() => act("meeting_completed", { scheduledAt: meetingAt ? new Date(meetingAt).toISOString() : null })}>
                      Meeting held
                    </button>
                  </div>
                  {c.status === "meeting_scheduled" && (
                    <p className="text-sm text-brand-taupe">
                      Didn't happen?{" "}
                      <button type="button" className="font-bold text-brand-navy underline" disabled={busy} onClick={() => act("meeting_cancelled")}>Cancelled</button>{" "}
                      ·{" "}
                      <button type="button" className="font-bold text-brand-navy underline" disabled={busy} onClick={() => act("meeting_no_show")}>No-show</button>
                    </p>
                  )}
                </Box>
              )}

              {["application_submitted", "meeting_scheduled", "meeting_completed", "under_review"].includes(c.status) && (
                <Box title={["meeting_completed", "under_review"].includes(c.status) ? "Next: decision" : "Decision"} highlight={["meeting_completed", "under_review"].includes(c.status)}>
                  <textarea rows={2} value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} placeholder="Decision note (optional)" className="w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-sm text-brand-navy" />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn-primary !px-4 !py-2 text-sm" disabled={busy} onClick={() => act("approved", { notes: decisionNote })}>Approve</button>
                    <button type="button" className="btn-danger !px-4 !py-2 text-sm" disabled={busy} onClick={() => act("denied", { notes: decisionNote })}>Deny</button>
                  </div>
                </Box>
              )}

              {c.status === "approved" && (
                <Box title="Next: create the member household" highlight>
                  {preview && (
                    <ul className="space-y-1 text-sm text-brand-navy">
                      <li>Household <strong>{preview.family_name}</strong> · Family ID <strong>{preview.next_family_id}</strong></li>
                      <li>Primary contact <strong>{preview.person_name}</strong> · Profile <strong>{preview.next_profile_id}</strong></li>
                      <li className="text-brand-taupe">Plus a pending membership for the enrollment year, with the welcome meeting counted as their annual meeting.</li>
                    </ul>
                  )}
                  {preview?.suggested_taken && (
                    <p role="alert" className="text-sm font-semibold text-red-700">{preview.suggested_google_email} is already taken. Enter a different Latter UP address.</p>
                  )}
                  <label className="block text-xs font-bold text-brand-navy">
                    Latter UP Google account
                    <input type="email" value={googleEmail} onChange={(e) => setGoogleEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-sm font-normal" />
                  </label>
                  <p className="text-xs text-brand-taupe">Create {googleEmail || "the account"} in Google Admin first, then create the household.</p>
                  <button type="button" className="btn-primary !px-4 !py-2 text-sm" disabled={busy || !googleEmail.trim()} onClick={() => run(() => convertAdmissionCase(caseId, googleEmail.trim() || null))}>
                    {busy ? "Creating…" : "Create member household"}
                  </button>
                </Box>
              )}

              {detail.member && (
                <div className="space-y-1 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-brand-navy">
                  <p className="font-extrabold">Member household</p>
                  <p>{detail.member.family_name} · Family ID {detail.member.legacy_family_id}</p>
                  <p>{detail.member.person_name} · Profile {detail.member.legacy_profile_id}</p>
                  <p>
                    Google account <strong>{detail.member.google_email}</strong>{" "}
                    {detail.member.google_status === "active" ? (
                      "· active"
                    ) : (
                      <>
                        · not created yet{" "}
                        <button type="button" className="ml-1 font-bold underline" disabled={busy} onClick={() => run(() => markGoogleAccountCreated(detail.member.person_id))}>
                          I've created it
                        </button>
                      </>
                    )}
                  </p>
                </div>
              )}

              {/* ---- Notes ---- */}
              <section className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">Internal notes</h3>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    setNotesSaved(false);
                  }}
                  placeholder="Only admins see these."
                  className="w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-sm text-brand-navy"
                />
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    className="btn-secondary !px-3 !py-1.5 text-sm"
                    disabled={busy || notes === (c.internal_notes ?? "")}
                    onClick={async () => setNotesSaved(await act("notes", { notes }))}
                  >
                    Save notes
                  </button>
                  {notesSaved && <span className="text-xs font-bold text-emerald-700">Saved</span>}
                </div>
              </section>

              {/* ---- Reference ---- */}
              <section className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">Their private application link</h3>
                <div className="flex items-center gap-2">
                  <input readOnly value={applicationLink} onFocus={(e) => e.target.select()} className="min-w-0 flex-1 rounded-lg border border-brand-sand/50 bg-stone-50 px-3 py-1.5 font-mono text-xs text-brand-navy" />
                  <CopyButton text={applicationLink} label="Copy" small />
                </div>
              </section>

              {detail.meetings.length > 0 && (
                <section>
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">Meetings</h3>
                  <ul className="mt-1.5 space-y-1 text-sm text-brand-navy">
                    {detail.meetings.map((m) => (
                      <li key={m.id}>
                        <span className="capitalize">{m.status.replace("_", " ")}</span> · {formatDateTime(m.scheduled_at)}
                        {m.board_member && ` · ${m.board_member}`}
                        {m.notes && <span className="text-brand-taupe"> · {m.notes}</span>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {detail.applications.map((a) => (
                <details key={a.id} open className="rounded-xl border border-brand-sand/40 p-4">
                  <summary className="cursor-pointer font-extrabold text-brand-navy">
                    Application · {a.school_year} · {formatDate(a.submitted_at)}
                  </summary>
                  {a.decision_notes && <p className="mt-2 text-sm text-brand-taupe">Decision note: {a.decision_notes}</p>}
                  <div className="mt-3">
                    <Answers answers={a.answers} formAnswers={a.form_answers} />
                  </div>
                </details>
              ))}

              {detail.interest_forms.map((f, i) => (
                <details key={i} className="rounded-xl border border-brand-sand/40 p-4">
                  <summary className="cursor-pointer font-extrabold text-brand-navy">Interest form · {formatDate(f.submitted_at)}</summary>
                  <div className="mt-3">
                    <Answers answers={f.answers} formAnswers={f.form_answers} />
                  </div>
                </details>
              ))}

              {!closed && (
                <div className="border-t border-brand-sand/30 pt-4 text-sm">
                  {confirmWithdraw ? (
                    <span className="flex flex-wrap items-center gap-3">
                      <span className="text-brand-navy">Mark this family as withdrawn?</span>
                      <button type="button" className="font-bold text-[#9f3d39] underline" disabled={busy} onClick={() => act("withdrawn")}>Yes, withdrawn</button>
                      <button type="button" className="text-brand-taupe underline" onClick={() => setConfirmWithdraw(false)}>Cancel</button>
                    </span>
                  ) : (
                    <button type="button" className="font-bold text-brand-taupe underline hover:text-[#9f3d39]" onClick={() => setConfirmWithdraw(true)}>
                      Family withdrew
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

function Box({ title, highlight = false, children }) {
  return (
    <section className={`space-y-3 rounded-xl border p-4 ${highlight ? "border-brand-gold/50 bg-brand-gold/5" : "border-brand-sand/40"}`}>
      <h3 className="font-extrabold text-brand-navy">{title}</h3>
      {children}
    </section>
  );
}

function CopyButton({ text, label, small = false }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={`btn-secondary inline-flex items-center gap-1.5 ${small ? "!px-3 !py-1.5 text-xs" : "!px-4 !py-2 text-sm"}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          /* select the text by hand */
        }
      }}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : label}
    </button>
  );
}

// One line in the header: the calendar link that goes in the welcome email.
function CalendarLinkSetting({ links, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(links.onboarding_calendar_url ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function save() {
    setSaving(true);
    setMessage("");
    try {
      await saveAdmissionsLinks({ ...links, onboarding_calendar_url: value.trim() });
      setEditing(false);
      onSaved();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <p className="text-xs text-brand-taupe">
        Welcome-meeting calendar:{" "}
        {links.onboarding_calendar_url ? (
          <a href={links.onboarding_calendar_url} target="_blank" rel="noreferrer" className="font-bold text-brand-navy underline">set</a>
        ) : (
          <span className="font-bold text-[#9f3d39]">not set</span>
        )}{" "}
        ·{" "}
        <button type="button" onClick={() => setEditing(true)} className="font-bold text-brand-navy underline">Edit</button>
      </p>
    );
  }
  return (
    <div className="w-full max-w-md space-y-1.5">
      <label className="block text-xs font-bold text-brand-navy">
        Welcome-meeting calendar link (goes in the email to new families)
        <input type="url" value={value} onChange={(e) => setValue(e.target.value)} placeholder="https://…" className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-sm font-normal" />
      </label>
      <div className="flex items-center gap-3">
        <button type="button" className="btn-primary !px-3 !py-1.5 text-sm" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save"}</button>
        <button type="button" className="text-sm text-brand-taupe underline" onClick={() => setEditing(false)}>Cancel</button>
        {message && <span className="text-xs text-red-700">{message}</span>}
      </div>
      <p className="text-[11px] text-brand-taupe">The questions on /join are edited in Forms → Latter UP Interest Form.</p>
    </div>
  );
}