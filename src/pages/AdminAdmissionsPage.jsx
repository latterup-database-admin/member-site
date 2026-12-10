import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Copy, X } from "lucide-react";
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

const STATUS = {
  interest_received: "Interest received",
  calendar_sent: "Calendar sent",
  application_submitted: "Application submitted",
  meeting_scheduled: "Meeting scheduled",
  meeting_completed: "Meeting completed",
  under_review: "Under review",
  approved: "Approved",
  denied: "Denied",
  withdrawn: "Withdrawn",
  converted: "Member household",
};

const OPEN = [
  "interest_received",
  "calendar_sent",
  "application_submitted",
  "meeting_scheduled",
  "meeting_completed",
  "under_review",
  "approved",
];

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

function formatDateTime(value) {
  return value
    ? new Date(value).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
      })
    : "—";
}

function StatusPill({ status }) {
  const tone = ["approved", "converted"].includes(status)
    ? "bg-emerald-50 text-emerald-700"
    : ["denied", "withdrawn"].includes(status)
      ? "bg-brand-sand/20 text-brand-taupe"
      : "bg-brand-gold/15 text-brand-navy";
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${tone}`}>
      {STATUS[status] ?? status}
    </span>
  );
}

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

export default function AdminAdmissionsPage() {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("open");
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

  const visible = useMemo(
    () =>
      cases.filter((c) =>
        filter === "open"
          ? OPEN.includes(c.status)
          : filter === "all"
            ? true
            : !OPEN.includes(c.status),
      ),
    [cases, filter],
  );

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin"
          className="text-sm font-semibold text-brand-navy underline"
        >
          ← Back to Admin
        </Link>
        <p className="mt-4 text-xs font-extrabold uppercase tracking-widest text-brand-junior">
          Admissions
        </p>
        <h1 className="brand-title mt-2 text-3xl text-brand-navy">
          Prospective Families
        </h1>
      </div>

      {links && (
        <LinksEditor links={links} onSaved={() => setReloadKey((k) => k + 1)} />
      )}

      <div className="flex flex-wrap gap-2">
        {[
          ["open", "In progress"],
          ["closed", "Closed"],
          ["all", "All"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={filter === key ? "btn-primary" : "btn-secondary"}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-brand-taupe">Loading…</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-brand-sand/45 bg-white shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-brand-sand/40 text-xs uppercase tracking-wide text-brand-taupe">
              <tr>
                <th className="px-4 py-3">Family</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Interest form</th>
                <th className="px-4 py-3">Application</th>
                <th className="px-4 py-3">Meeting</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-sand/25 text-brand-navy">
              {visible.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-6 text-center text-brand-taupe"
                  >
                    No families here.
                  </td>
                </tr>
              ) : (
                visible.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedId(c.id)}
                        className="text-left font-semibold underline-offset-2 hover:underline"
                      >
                        {c.name || c.email}
                      </button>
                      <p className="text-xs text-brand-taupe">{c.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={c.status} />
                    </td>
                    <td className="px-4 py-3 text-brand-taupe">
                      {formatDateTime(c.interest_submitted_at)}
                    </td>
                    <td className="px-4 py-3 text-brand-taupe">
                      {formatDateTime(c.application_submitted_at)}
                    </td>
                    <td className="px-4 py-3 text-brand-taupe">
                      {c.meeting_status
                        ? `${c.meeting_status} · ${formatDateTime(c.meeting_scheduled_at)}`
                        : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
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
  const [meetingAt, setMeetingAt] = useState("");
  const [decisionNote, setDecisionNote] = useState("");
  const [copied, setCopied] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [googleEmail, setGoogleEmail] = useState("");
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (detail?.case?.status !== "approved") {
      setPreview(null);
      return;
    }
    loadConversionPreview(caseId).then((p) => {
      setPreview(p);
      setGoogleEmail(
        p?.suggested_taken ? "" : (p?.suggested_google_email ?? ""),
      );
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

  async function act(action, extra = {}) {
    setBusy(true);
    setError("");
    try {
      await updateAdmissionCase({ caseId, action, ...extra });
      setRefresh((r) => r + 1);
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function convert() {
    setBusy(true);
    setError("");
    try {
      await convertAdmissionCase(caseId, googleEmail.trim() || null);
      setRefresh((r) => r + 1);
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function googleCreated() {
    setBusy(true);
    setError("");
    try {
      await markGoogleAccountCreated(detail.member.person_id);
      setRefresh((r) => r + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const c = detail?.case;
  const applicationLink = c
    ? `${window.location.origin}/apply?token=${c.application_token}`
    : "";
  const firstName =
    detail?.interest_forms?.[0]?.answers?.first_name ||
    c?.name?.split(" ")[0] ||
    "";
  const emailBody =
    `Hi ${firstName},\n\nThank you for your interest in Latter UP! Please use this link to schedule your welcome meeting with a board member:\n${calendarUrl || "[calendar link]"}\n\n` +
    `Before your meeting, please complete your New Family Application (at least 24 hours before your scheduled meeting):\n${applicationLink}\n\n` +
    `We look forward to meeting you!\nLatter UP Admissions`;
  const mailto = c
    ? `mailto:${c.email}?subject=${encodeURIComponent("Latter UP: Schedule your welcome meeting")}&body=${encodeURIComponent(emailBody)}`
    : "#";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-brand-navy/30"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Prospective family"
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-2xl overflow-y-auto bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold text-brand-navy">
              {c?.name ?? "Loading…"}
            </h2>
            {c && (
              <p className="mt-1 text-sm text-brand-taupe">
                {c.email} · {c.phone}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-4 text-sm font-semibold text-red-700">
            {error}
          </p>
        )}

        {c && (
          <div className="mt-6 space-y-6">
            <StatusPill status={c.status} />

            {c.status === "approved" && (
              <section className="space-y-3 rounded-xl border border-brand-sand/40 p-4">
                <h3 className="font-extrabold text-brand-navy">
                  Create member household
                </h3>
                {preview && (
                  <ul className="space-y-1 text-sm text-brand-navy">
                    <li>
                      Household: <strong>{preview.family_name}</strong> · Family
                      ID <strong>{preview.next_family_id}</strong>
                    </li>
                    <li>
                      Primary contact: <strong>{preview.person_name}</strong> ·
                      Profile <strong>{preview.next_profile_id}</strong>
                    </li>
                    <li>
                      A pending membership for the enrollment year, with their
                      welcome meeting counted as the annual meeting
                    </li>
                  </ul>
                )}
                {preview?.suggested_taken && (
                  <p
                    role="alert"
                    className="text-sm font-semibold text-red-700"
                  >
                    {preview.suggested_google_email} is already taken. Enter a
                    different Latter UP address.
                  </p>
                )}
                <label className="block text-sm font-semibold text-brand-navy">
                  Latter UP Google account
                  <input
                    type="email"
                    value={googleEmail}
                    onChange={(e) => setGoogleEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 font-normal"
                  />
                </label>
                <p className="text-xs font-semibold text-brand-navy">
                  Create {googleEmail || "the account"} in Google Admin before
                  creating the household.
                </p>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={busy || !googleEmail.trim()}
                  onClick={convert}
                >
                  {busy ? "Creating…" : "Create Member Household"}
                </button>
              </section>
            )}

            {detail.member && (
              <section className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <h3 className="font-extrabold text-brand-navy">
                  Member household
                </h3>
                <p className="text-sm text-brand-navy">
                  {detail.member.family_name} · Family ID{" "}
                  {detail.member.legacy_family_id}
                </p>
                <p className="text-sm text-brand-navy">
                  {detail.member.person_name} · Profile{" "}
                  {detail.member.legacy_profile_id}
                </p>
                <p className="text-sm text-brand-navy">
                  Google account: <strong>{detail.member.google_email}</strong>{" "}
                  {detail.member.google_status === "active"
                    ? "· active"
                    : "· requested, not yet created"}
                </p>
              </section>
            )}

            {c.status === "interest_received" && (
              <section className="space-y-3 rounded-xl border border-brand-sand/40 p-4">
                <h3 className="font-extrabold text-brand-navy">
                  Send the calendar link
                </h3>
                {!calendarUrl && (
                  <p className="text-sm font-semibold text-brand-navy">
                    Add the onboarding calendar link in Admissions Links first.
                  </p>
                )}
                <pre className="whitespace-pre-wrap rounded-lg bg-brand-sand/10 p-3 text-xs text-brand-navy">
                  {emailBody}
                </pre>
                <div className="flex flex-wrap gap-2">
                  <a href={mailto} className="btn-primary">
                    Open in email
                  </a>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={async () => {
                      await navigator.clipboard.writeText(emailBody);
                      setCopied(true);
                    }}
                  >
                    <Copy size={14} /> {copied ? "Copied" : "Copy message"}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={busy}
                    onClick={() => act("calendar_sent")}
                  >
                    Mark as sent
                  </button>
                </div>
              </section>
            )}

            <section className="space-y-2">
              <h3 className="font-extrabold text-brand-navy">
                Private application link
              </h3>
              <p className="break-all rounded-lg bg-brand-sand/10 p-2 text-xs text-brand-navy">
                {applicationLink}
              </p>
            </section>

            {[
              "calendar_sent",
              "application_submitted",
              "meeting_scheduled",
              "interest_received",
            ].includes(c.status) && (
              <section className="space-y-3 rounded-xl border border-brand-sand/40 p-4">
                <h3 className="font-extrabold text-brand-navy">
                  Board welcome meeting
                </h3>
                <label className="block text-sm font-semibold text-brand-navy">
                  Date and time
                  <input
                    type="datetime-local"
                    value={meetingAt}
                    onChange={(e) => setMeetingAt(e.target.value)}
                    className="mt-1 block rounded-lg border border-brand-sand/60 px-3 py-2 font-normal"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={busy || !meetingAt}
                    onClick={() =>
                      act("meeting_scheduled", {
                        scheduledAt: new Date(meetingAt).toISOString(),
                      })
                    }
                  >
                    Save meeting time
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={busy}
                    onClick={() =>
                      act("meeting_completed", {
                        scheduledAt: meetingAt
                          ? new Date(meetingAt).toISOString()
                          : null,
                      })
                    }
                  >
                    Meeting held
                  </button>
                  {c.status === "meeting_scheduled" && (
                    <>
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={busy}
                        onClick={() => act("meeting_cancelled")}
                      >
                        Cancelled
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={busy}
                        onClick={() => act("meeting_no_show")}
                      >
                        No-show
                      </button>
                    </>
                  )}
                </div>
              </section>
            )}

            {[
              "application_submitted",
              "meeting_scheduled",
              "meeting_completed",
              "under_review",
            ].includes(c.status) && (
              <section className="space-y-3 rounded-xl border border-brand-sand/40 p-4">
                <h3 className="font-extrabold text-brand-navy">Decision</h3>
                <textarea
                  rows={2}
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Decision note (optional)"
                  className="w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-sm text-brand-navy"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={busy}
                    onClick={() => act("approved", { notes: decisionNote })}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="btn-danger"
                    disabled={busy}
                    onClick={() => act("denied", { notes: decisionNote })}
                  >
                    Deny
                  </button>
                </div>
              </section>
            )}

            <section className="space-y-2">
              <h3 className="font-extrabold text-brand-navy">Internal notes</h3>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-sm text-brand-navy"
              />
              <button
                type="button"
                className="btn-secondary"
                disabled={busy}
                onClick={() => act("notes", { notes })}
              >
                Save notes
              </button>
            </section>

            {detail.meetings.length > 0 && (
              <section>
                <h3 className="font-extrabold text-brand-navy">Meetings</h3>
                <ul className="mt-2 space-y-1 text-sm text-brand-navy">
                  {detail.meetings.map((m) => (
                    <li key={m.id}>
                      <span className="capitalize">
                        {m.status.replace("_", " ")}
                      </span>{" "}
                      · {formatDateTime(m.scheduled_at)}
                      {m.board_member && ` · ${m.board_member}`}
                      {m.notes && (
                        <span className="text-brand-taupe"> · {m.notes}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {detail.applications.map((a) => (
              <details
                key={a.id}
                open
                className="rounded-xl border border-brand-sand/40 p-4"
              >
                <summary className="cursor-pointer font-extrabold text-brand-navy">
                  Application · {a.school_year} · {a.status} ·{" "}
                  {formatDateTime(a.submitted_at)}
                </summary>
                {a.decision_notes && (
                  <p className="mt-2 text-sm text-brand-taupe">
                    Decision note: {a.decision_notes}
                  </p>
                )}
                <div className="mt-3">
                  <Answers
                    answers={a.answers}
                    formAnswers={a.form_answers}
                  />{" "}
                </div>
              </details>
            ))}

            {detail.interest_forms.map((f, i) => (
              <details
                key={i}
                className="rounded-xl border border-brand-sand/40 p-4"
              >
                <summary className="cursor-pointer font-extrabold text-brand-navy">
                  Interest form · {formatDateTime(f.submitted_at)}
                </summary>
                <div className="mt-3">
                  <Answers
                    answers={f.answers}
                    formAnswers={f.form_answers}
                  />{" "}
                </div>
              </details>
            ))}

            {!["denied", "withdrawn", "converted"].includes(c.status) && (
              <button
                type="button"
                className="btn-secondary"
                disabled={busy}
                onClick={() => act("withdrawn")}
              >
                Mark as withdrawn
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

function LinksEditor({ links, onSaved }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(links);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const fields = [["onboarding_calendar_url", "Onboarding calendar link"]];

  async function save() {
    setSaving(true);
    setMessage("");
    try {
      await saveAdmissionsLinks(form);
      setMessage("Links saved.");
      onSaved();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-brand-sand/40 bg-white p-5 shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 text-left"
      >
        <span>
          <span className="block text-lg font-extrabold text-brand-navy">
            Calendar Link
          </span>
          <span className="block text-sm text-brand-taupe">
            Included in the calendar email to new families
            {!links.onboarding_calendar_url && " · not set"}. The questions and
            links on /join are edited in Forms → Latter UP Interest Form.
          </span>
        </span>
        <ChevronDown
          size={20}
          className={`shrink-0 text-brand-navy transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="mt-4 space-y-3">
          {fields.map(([key, label]) => (
            <label
              key={key}
              className="block text-sm font-semibold text-brand-navy"
            >
              {label}
              <input
                type="url"
                value={form[key] ?? ""}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                placeholder="https://…"
                className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 font-normal"
              />
            </label>
          ))}
          {message && (
            <p role="status" className="text-sm text-brand-navy">
              {message}
            </p>
          )}
          <button
            type="button"
            className="btn-primary"
            disabled={saving}
            onClick={save}
          >
            {saving ? "Saving…" : "Save Links"}
          </button>
        </div>
      )}
    </section>
  );
}
