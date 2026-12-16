import { useEffect, useState } from "react";
import { AlertTriangle, CalendarRange, CheckCircle2, ChevronDown, Ban, Loader2, Pencil, Plus, X } from "lucide-react";
import MeetingListField from "../contributions/MeetingListField";
import CharCount from "./CharCount";
import { loadClassBasePrices, loadMyClassProposals, submitClassProposal, resubmitClassProposal } from "../../data/classProposals";
import { money as formatMoney } from "../../lib/classPrice";
import { useAuth } from "../../contexts/AuthContext";
import { formatClassMeetingRow } from "../../lib/classTime";
import { loadScheduleLoad, setProposalAgeGroup } from "../../data/classSchedule";
import { AGE_GROUPS, meetingCheck } from "../../lib/scheduleBalance";
import ScheduleGrid from "./ScheduleGrid";

const YOUTH = [["fall", "Fall"], ["spring", "Spring"], ["year_long", "Year Long"]];
const JUNIOR = [["fall_session_1", "Fall Session 1"], ["fall_session_2", "Fall Session 2"], ["spring_session_1", "Spring Session 1"], ["spring_session_2", "Spring Session 2"]];
const initialForm = () => ({ title: "", program: "youth", offeringPeriods: [], meetings: [{ dayOfWeek: 1, startTime: "", durationMinutes: 60 }], description: "", syllabusUrl: "", introVideoUrl: "", prerequisites: "", maxEnrollment: "", unlimited: false, proposedFee: "", category: "", ageGroup: "" });
const fieldClass = "mt-1.5 w-full rounded-xl border border-brand-sand/60 bg-white px-3 py-2.5 text-sm text-brand-navy outline-none focus:border-brand-sky focus:ring-2 focus:ring-brand-sky/20";
const labelClass = "block text-sm font-bold text-brand-navy";
const statusLabel = (status) => ({ revision_requested: "Revision requested", under_review: "Under review" }[status] || status?.replaceAll("_", " ") || "Unknown");

// Class proposals: propose a new class and track its review.
// Lives at the top of My Classes. startOpen opens the form right away (/my-classes?propose=1).

const CLASS_TYPES = [
  ["Core", "core academic subject"],
  ["Elective", "elective subject"],
  ["Enrichment", "enrichment or activity"],
];

const priceGroup = (program, category) =>
  program === "junior" ? "junior" : category ? `youth_${category.toLowerCase()}` : null;

// "Base $20 + materials $25 = $45 per student" (and the state-funded total while that pricing is on).
function PriceSummary({ form, prices }) {
  if (!prices) return null;
  const group = priceGroup(form.program, form.category);
  if (!group) return <p className="text-xs text-brand-taupe">Choose a class type to see the class price.</p>;
  const materials = Number(form.proposedFee || 0);
  const line = (base) => materials > 0
    ? `Base ${formatMoney(base)} + materials ${formatMoney(materials)} = ${formatMoney(Number(base) + materials)} per student`
    : `${formatMoney(base)} per student`;
  return (
    <div className="rounded-xl bg-brand-sky/10 px-3 py-2 text-sm text-brand-navy">
      <p><span className="font-bold">Class price:</span> {line(prices.standard?.[group] ?? 0)}</p>
      {prices.state_funded && (
        <p className="mt-0.5"><span className="font-bold">State-funded price:</span> {line(prices.state_funded[group] ?? 0)}</p>
      )}
    </div>
  );
}

// Base price for the proposal's type + its materials fee, e.g. "$45 ($20 class + $25 materials) per student".
function proposalPrice(proposal, table, money) {
  if (!table) return "";
  const group = priceGroup(proposal.program, proposal.proposed_category);
  if (!group) return "Set when the class type is chosen";
  const base = Number(table[group] ?? 0);
  const materials = Number(proposal.proposed_fee || 0);
  const total = base + materials;
  if (total === 0) return "No class fee";
  return materials > 0 && base > 0
    ? `${money(total)} (${money(base)} class + ${money(materials)} materials) per student`
    : `${money(total)} per student`;
}

const STATUS_STYLE = {
  approved: "bg-emerald-100 text-emerald-800",
  revision_requested: "bg-brand-gold/30 text-brand-navy",
  rejected: "bg-stone-200 text-brand-taupe",
  declined: "bg-stone-200 text-brand-taupe",
};

export default function ClassProposalsPanel({ startOpen = false, onLoaded }) {
  const [proposals, setProposals] = useState([]);
  const { portalContext } = useAuth();
  const teacher = portalContext?.person;
  const teacherName = teacher ? ([teacher.preferred_name || teacher.first_name, teacher.last_name].filter(Boolean).join(" ") || "Signed-in member") : "Loading member…";
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [basePrices, setBasePrices] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [notice, setNotice] = useState("");
  const [schedule, setSchedule] = useState(null); // classes, pending proposals and blocked hours
  const [showGrid, setShowGrid] = useState(false);

  // Load the schedule while the form is open, so each meeting time can say busy / open / blocked.
  useEffect(() => {
    if (!open) return;
    loadScheduleLoad().then(setSchedule).catch(() => setSchedule(null));
  }, [open]);

  async function refresh() {
    setLoading(true);
    setLoadError("");
    try { setProposals(await loadMyClassProposals(teacher?.id)); }
    catch (error) { setLoadError(error.message || "Could not load your proposals."); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    if (!teacher?.id) return;
    refresh();
  }, [teacher?.id]);
  useEffect(() => { if (startOpen) startNew(); }, []);
  // Prices load after the form may already be open: fill in the default class size then.
  useEffect(() => {
    const size = basePrices?.default_max_enrollment?.[form.program];
    if (open && !editingId && form.maxEnrollment === "" && size) set("maxEnrollment", String(size));
  }, [basePrices]);
  useEffect(() => { onLoaded?.(proposals); }, [proposals]);
  useEffect(() => { loadClassBasePrices().then(setBasePrices).catch(() => setBasePrices(null)); }, []);
  function set(name, value) { setForm((previous) => ({ ...previous, [name]: value })); }
  function togglePeriod(period) {
    setForm((previous) => ({ ...previous, offeringPeriods: previous.offeringPeriods.includes(period) ? previous.offeringPeriods.filter((p) => p !== period) : [...previous.offeringPeriods, period] }));
  }
  function startNew() {
    const start = initialForm();
    setEditingId(null);
    setForm({ ...start, maxEnrollment: String(basePrices?.default_max_enrollment?.[start.program] ?? "") });
    setSubmitError(""); setOpen(true);
  }
  function startRevision(proposal) {
    const responses = proposal.responses || {};
    setEditingId(proposal.id);
    setForm({
      title: proposal.proposed_title || "",
      program: proposal.program || "youth",
      offeringPeriods: Array.isArray(responses.offering_periods) ? responses.offering_periods : [],
      meetings: Array.isArray(responses.meetings) && responses.meetings.length
        ? responses.meetings.map((m) => ({ dayOfWeek: m.day_of_week, startTime: m.start_time || "", durationMinutes: m.duration_minutes || 60 }))
        : [{ dayOfWeek: 1, startTime: "", durationMinutes: 60 }],
      description: proposal.description || "",
      syllabusUrl: proposal.syllabus_url || "",
      introVideoUrl: proposal.intro_video_url || "",
      prerequisites: proposal.prerequisites || "",
      maxEnrollment: proposal.max_enrollment ?? "",
      unlimited: Boolean(proposal.unlimited_enrollment),
      proposedFee: proposal.proposed_fee ?? "",
      category: proposal.proposed_category || "",
      ageGroup: responses.age_group || "",
    });
    setSubmitError(""); setNotice(""); setOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function submit(event) {
    event.preventDefault();
    setSubmitError(""); setNotice("");
    if (!teacher?.id) { setSubmitError("Your member profile is not available. Please refresh the page."); return; }
    if (!form.offeringPeriods.length) { setSubmitError("Select at least one term or session."); return; }
    if (form.meetings.length === 0 || form.meetings.some((m) => !m.startTime)) { setSubmitError("Add at least one complete meeting time."); return; }
    if (!form.ageGroup) { setSubmitError("Choose the age group this class is for."); return; }
    if (schedule && form.meetings.some((m) => meetingCheck(m, { ageGroup: form.ageGroup, periods: form.offeringPeriods }, schedule, { excludeProposalId: editingId }).blocked.length)) {
      setSubmitError("One of your meeting times falls in a time with no classes. Please choose another time.");
      return;
    }
    setSaving(true);
    try {
      if (form.program === "youth" && !form.category) { setSubmitError("Choose whether this class is Core, Elective or Enrichment."); return; }
    const payload = { ...form, category: form.program === "youth" ? form.category : null, teacherPersonId: teacher.id, maxEnrollment: form.unlimited || form.maxEnrollment === "" ? null : Number(form.maxEnrollment), proposedFee: form.proposedFee === "" ? null : Number(form.proposedFee) };
      let proposalId = editingId;
      if (editingId) await resubmitClassProposal({ ...payload, proposalId: editingId });
      else proposalId = (await submitClassProposal(payload))?.class_proposal_id;
      if (proposalId) await setProposalAgeGroup(proposalId, form.ageGroup);
      setForm(initialForm()); setOpen(false); setEditingId(null);
      setNotice(editingId ? "Your revised class proposal was resubmitted for review." : "Your class proposal was submitted for review.");
      await refresh();
    } catch (error) { setSubmitError(error.message || "Could not submit the proposal."); }
    finally { setSaving(false); }
  }
  const needsAttention = proposals.filter((p) => p.status === "revision_requested");
  const others = proposals.filter((p) => p.status !== "revision_requested");
  const shown = showAll ? others : others.slice(0, 3);

  const termField = <fieldset><legend className={labelClass}>{form.program === "youth" ? "Term *" : "Sessions *"} <span className="font-normal text-xs text-brand-taupe">{form.program === "youth" ? "(choose one)" : "(choose one or more)"}</span></legend><div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">{(form.program === "youth" ? YOUTH : JUNIOR).map(([value, label]) => <label key={value} className="flex items-center gap-2 text-sm text-brand-navy"><input type={form.program === "youth" ? "radio" : "checkbox"} name="offeringPeriods" checked={form.offeringPeriods.includes(value)} onChange={() => form.program === "youth" ? set("offeringPeriods", [value]) : togglePeriod(value)} />{label}</label>)}</div></fieldset>;

  return (
    <section className="rounded-2xl border border-brand-sand/40 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-brand-navy">Class Proposals</h2>
          <p className="mt-0.5 text-sm text-brand-taupe">Propose a Junior or Youth class to teach. An admin reviews it before it goes in the catalog.</p>
        </div>
        {!open && (
          <button type="button" onClick={startNew} className="btn-primary inline-flex items-center gap-2">
            <Plus size={16} /> Propose a class
          </button>
        )}
      </div>

      {notice && <p role="status" className="mt-3 rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{notice}</p>}
      {loadError && <p role="alert" className="mt-3 text-sm text-red-700">{loadError}</p>}

      {open && <div className="mt-4 rounded-2xl border border-brand-sky/40 bg-brand-sky/5 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3"><h3 className="text-lg font-extrabold text-brand-navy">{editingId ? "Edit & resubmit class proposal" : "New class proposal"}</h3><button type="button" className="btn-icon !p-1.5" aria-label="Close form" onClick={() => { setOpen(false); setEditingId(null); }}><X size={16} /></button></div>
        <p className="mt-0.5 mb-4 text-sm text-brand-taupe">Teacher: <span className="font-semibold text-brand-navy">{teacherName}</span> (primary; an admin can add co-teachers). An admin reviews the class before it goes in the catalog. This is separate from applying for a teaching contribution.</p>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <label className={labelClass}>Class title *<input className={fieldClass} required maxLength={250} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g., American Literature" /></label>
            <label className={labelClass}>Program *<select className={fieldClass} value={form.program} onChange={(e) => setForm((v) => {
              const defaults = basePrices?.default_max_enrollment || {};
              const next = e.target.value;
              // Swap in the new program's default size unless the teacher already typed their own.
              const keep = v.maxEnrollment !== "" && String(v.maxEnrollment) !== String(defaults[v.program] ?? "");
              return { ...v, program: next, offeringPeriods: [], ageGroup: "", maxEnrollment: keep ? v.maxEnrollment : String(defaults[next] ?? "") };
            })}><option value="youth">Youth</option><option value="junior">Junior</option></select></label>
          </div>
          <div className={`grid gap-4 ${form.program === "youth" ? "sm:grid-cols-2" : "sm:grid-cols-[1fr_2fr]"}`}>
            <label className={labelClass}>Age group *
              <select className={fieldClass} value={form.ageGroup} onChange={(e) => set("ageGroup", e.target.value)}>
                <option value="">Choose…</option>
                {AGE_GROUPS[form.program].map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </label>
            {form.program === "youth" && (
              <label className={labelClass}>Class type *
                <select className={fieldClass} value={form.category} onChange={(e) => set("category", e.target.value)}>
                  <option value="">Choose…</option>
                  {CLASS_TYPES.map(([value, help]) => <option key={value} value={value}>{value} · {help}</option>)}
                </select>
              </label>
            )}
            {form.program !== "youth" && termField}
          </div>
          {form.program === "youth" && termField}
          <div>
            <MeetingListField
              meetings={form.meetings}
              onChange={(value) => set("meetings", value)}
              disabled={saving}
              renderNote={(meeting) => <MeetingNote meeting={meeting} form={form} schedule={schedule} excludeId={editingId} />}
              headerAction={schedule && (
                <button type="button" onClick={() => setShowGrid((v) => !v)} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-navy underline">
                  <CalendarRange size={15} /> {showGrid ? "Hide open times" : "See open times"}
                </button>
              )}
            />
            {schedule && showGrid && (
              <div className="mt-3 rounded-2xl border border-brand-sand/40 bg-white p-3">
                {!form.ageGroup ? (
                  <p className="text-sm text-brand-taupe">Choose an age group above to see which times are open.</p>
                ) : (
                  <>
                    <p className="mb-2 text-xs text-brand-taupe">
                      Open times for {form.ageGroup} · {form.offeringPeriods.length ? "your chosen term" : "all terms"} · Eastern Time. Click an open time to use it.
                    </p>
                    <ScheduleGrid
                      mode="teacher"
                      load={schedule}
                      ageGroup={form.ageGroup}
                      periods={form.offeringPeriods}
                      excludeProposalId={editingId}
                      onPick={(day, hour) => {
                        const time = `${String(Math.floor(hour / 60)).padStart(2, "0")}:00`;
                        setForm((v) => {
                          const i = Math.max(0, v.meetings.findIndex((m) => !m.startTime));
                          return { ...v, meetings: v.meetings.map((m, n) => (n === i ? { ...m, dayOfWeek: day, startTime: time } : m)) };
                        });
                      }}
                    />
                  </>
                )}
              </div>
            )}
          </div>
          <label className={labelClass}>Description<textarea className={fieldClass} rows={4} maxLength={1000} value={form.description} onChange={(e) => set("description", e.target.value)} /><CharCount value={form.description} max={1000} /></label>
          <label className={labelClass}>Prerequisites<textarea className={fieldClass} rows={2} maxLength={300} value={form.prerequisites} onChange={(e) => set("prerequisites", e.target.value)} placeholder="Leave blank if there are none" /><CharCount value={form.prerequisites} max={300} /></label>
          <div className="grid gap-4 sm:grid-cols-2"><label className={labelClass}>Syllabus URL<input className={fieldClass} type="url" value={form.syllabusUrl} onChange={(e) => set("syllabusUrl", e.target.value)} /></label><label className={labelClass}>Intro video URL<input className={fieldClass} type="url" value={form.introVideoUrl} onChange={(e) => set("introVideoUrl", e.target.value)} /></label></div>
          <div className="grid gap-4 sm:grid-cols-2"><div><label className={labelClass}>Class size (maximum students)<input className={`${fieldClass} disabled:bg-stone-100 disabled:text-brand-taupe`} type="number" min="1" step="1" disabled={form.unlimited} value={form.unlimited ? "" : form.maxEnrollment} onChange={(e) => set("maxEnrollment", e.target.value)} placeholder={form.unlimited ? "No limit" : String(basePrices?.default_max_enrollment?.[form.program] ?? "")} /></label>
            <label className="mt-2 flex items-center gap-2 text-sm text-brand-navy">
              <input type="checkbox" checked={form.unlimited} onChange={(e) => set("unlimited", e.target.checked)} />
              No limit
            </label>
            <span className="mt-1 block text-xs text-brand-taupe">You can change it later from your class page.</span></div><label className={labelClass}>Materials fee per student ($, optional)<input className={fieldClass} type="number" min="0" step="0.01" value={form.proposedFee} onChange={(e) => set("proposedFee", e.target.value)} placeholder="0" /><span className="mt-1 block text-xs font-normal text-brand-taupe">For paid resources students need. It's added to the base class price.</span></label></div>
          <PriceSummary form={form} prices={basePrices} />
          {submitError && <p role="alert" className="text-sm text-red-700">{submitError}</p>}
          <button type="submit" disabled={saving || !teacher?.id} className="inline-flex items-center gap-2 rounded-xl bg-brand-navy px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{saving && <Loader2 size={16} className="animate-spin" />}{saving ? "Saving…" : editingId ? "Resubmit class proposal" : "Submit class proposal"}</button>
        </form>
      </div>}

      {!loading && proposals.length > 0 && (
        <ul className="mt-4 divide-y divide-brand-sand/30 border-t border-brand-sand/30">
          {[...needsAttention, ...shown].map((proposal) => (
            <li key={proposal.id} className="py-2.5">
              <button
                type="button"
                onClick={() => setExpandedId((id) => (id === proposal.id ? null : proposal.id))}
                aria-expanded={expandedId === proposal.id}
                className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-lg text-left hover:bg-brand-sky/5"
              >
                <ChevronDown size={16} className={`shrink-0 text-brand-taupe transition-transform ${expandedId === proposal.id ? "rotate-180" : "-rotate-90"}`} />
                <span className="font-bold text-brand-navy">{proposal.proposed_title}</span>
                <span className="text-xs text-brand-taupe">
                  {proposal.program === "junior" ? "Junior" : "Youth"} · {proposal.submitted_at ? `Submitted ${new Date(proposal.submitted_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` : "Draft"}
                </span>
                <span className={`ml-auto rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STATUS_STYLE[proposal.status] || "bg-brand-sky/20 text-brand-navy"}`}>
                  {statusLabel(proposal.status).replace(/^./, (c) => c.toUpperCase())}
                </span>
              </button>
              {expandedId === proposal.id && <ProposalDetails proposal={proposal} prices={basePrices} />}
              {proposal.status === "approved" && (
                <p className="mt-1 pl-7 text-xs text-emerald-800">Published in the class catalog. Registration opens on the registration schedule.</p>
              )}
              {proposal.review_notes && (
                <p className="mt-1.5 ml-6 rounded-lg bg-brand-sand/10 px-3 py-2 text-sm text-brand-navy"><strong>Review notes:</strong> {proposal.review_notes}</p>
              )}
              {proposal.status === "revision_requested" && (
                <button type="button" onClick={() => startRevision(proposal)} className="mt-2 ml-6 inline-flex items-center gap-1.5 rounded-lg border border-brand-navy px-3 py-1.5 text-xs font-bold text-brand-navy">
                  <Pencil size={13} /> Edit &amp; resubmit
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {others.length > 3 && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand-navy underline">
          {showAll ? "Show fewer" : `Show all ${proposals.length} proposals`}
          <ChevronDown size={14} className={showAll ? "rotate-180" : ""} />
        </button>
      )}
    </section>
  );
}

const PERIOD_LABELS = {
  fall: "Fall", spring: "Spring", year_long: "Year Long",
  fall_session_1: "Fall Session 1", fall_session_2: "Fall Session 2",
  spring_session_1: "Spring Session 1", spring_session_2: "Spring Session 2",
};

// Under each meeting time: blocked, busy for this age group, or open.
function MeetingNote({ meeting, form, schedule, excludeId }) {
  if (!schedule || !meeting.startTime) return null;
  const { blocked, busy } = meetingCheck(meeting, { ageGroup: form.ageGroup, periods: form.offeringPeriods }, schedule, { excludeProposalId: excludeId });
  const base = "mt-2 flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-xs";
  if (blocked.length) {
    return (
      <p className={`${base} bg-red-50 font-semibold text-red-800`}>
        <Ban size={14} className="mt-px shrink-0" /> {blocked[0]}. Please choose another time.
      </p>
    );
  }
  if (!form.ageGroup) return <p className={`${base} text-brand-taupe`}>Choose an age group above to see if this time is busy.</p>;
  if (busy.length) {
    return (
      <p className={`${base} bg-brand-gold/15 text-brand-navy`}>
        <AlertTriangle size={14} className="mt-px shrink-0 text-[#a77412]" />
        <span>
          <strong>Busy:</strong> {form.ageGroup} already has {busy.map((b) => b.title).join(", ")} at this time.
          Another time is better if you can; if you keep it, an admin will decide.
        </span>
      </p>
    );
  }
  return (
    <p className={`${base} bg-emerald-50 font-semibold text-emerald-800`}>
      <CheckCircle2 size={14} className="mt-px shrink-0" /> Open for {form.ageGroup}
    </p>
  );
}

// Read-only view of what was proposed.
function ProposalDetails({ proposal, prices }) {
  const r = proposal.responses || {};
  const periods = Array.isArray(r.offering_periods) ? r.offering_periods : [];
  const meetings = Array.isArray(r.meetings) ? r.meetings : [];
  const money = (v) => `$${Number(v).toFixed(2).replace(/\.00$/, "")}`;
  const rows = [
    ["Program", proposal.program === "junior" ? "Junior" : "Youth"],
    ["Term or sessions", periods.map((p) => PERIOD_LABELS[p] || p).join(", ")],
    ["Meets", meetings.map((m) => formatClassMeetingRow({ timezone: "America/New_York", ...m })).join("; ")],
    ["Class size", proposal.unlimited_enrollment ? "No limit" : proposal.max_enrollment ? `${proposal.max_enrollment} students` : "Year default"],
    ["Class type", proposal.program === "youth" ? proposal.proposed_category || "Not chosen" : ""],
    ["Age group", r.age_group || ""],
    ["Materials fee", Number(proposal.proposed_fee) > 0 ? `${money(proposal.proposed_fee)} per student` : "None"],
    ["Class price", proposalPrice(proposal, prices?.standard, money)],
    ["State-funded price", prices?.state_funded ? proposalPrice(proposal, prices.state_funded, money) : ""],
    ["Prerequisites", proposal.prerequisites],
  ].filter(([, v]) => v !== "" && v != null);
  const link = (url, text) => (
    <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-brand-navy underline break-all">{text}</a>
  );

  return (
    <div className="mt-2 ml-6 rounded-xl border border-brand-sand/40 bg-stone-50 p-4 text-sm">
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-bold text-brand-navy">{label}</dt>
            <dd className="whitespace-pre-wrap text-brand-taupe">{value}</dd>
          </div>
        ))}
        {proposal.syllabus_url && (
          <div className="contents"><dt className="font-bold text-brand-navy">Syllabus</dt><dd>{link(proposal.syllabus_url, "Open syllabus")}</dd></div>
        )}
        {proposal.intro_video_url && (
          <div className="contents"><dt className="font-bold text-brand-navy">Intro video</dt><dd>{link(proposal.intro_video_url, "Watch video")}</dd></div>
        )}
      </dl>
      {proposal.description && (
        <div className="mt-3 border-t border-brand-sand/40 pt-3">
          <p className="font-bold text-brand-navy">Description</p>
          <p className="mt-1 whitespace-pre-wrap text-brand-taupe">{proposal.description}</p>
        </div>
      )}
    </div>
  );
}