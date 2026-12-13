import { useEffect, useState } from "react";
import { ChevronDown, ExternalLink, FileText, Lock, PlayCircle, School } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { formatClassMeetingRow } from "../../lib/classTime";
import { fundedPriceText, priceText } from "../../lib/classPrice";
import { periodLabel } from "../../data/classes";
import AudienceBadge from "./AudienceBadge";
import CharCount from "./CharCount";

// Teacher's class page: everything about the class, laid out like the proposal form.
// Description, prerequisites, syllabus link and intro video link can be edited any time
// (they belong to the class, so every session shows them). Class size is per session;
// raising it fills open seats from the waitlist right away.
// Everything else is set when the class is approved; an admin changes those.

const fieldClass =
  "mt-1.5 w-full rounded-xl border border-brand-sand/60 bg-white px-3 py-2.5 text-sm text-brand-navy outline-none focus:border-brand-sky focus:ring-2 focus:ring-brand-sky/20";
const labelClass = "block text-sm font-bold text-brand-navy";

const toForm = (c) => ({
  description: c.description ?? "",
  prerequisites: c.prerequisites ?? "",
  syllabusUrl: c.syllabus_url ?? "",
  introVideoUrl: c.intro_video_url ?? "",
  unlimited: c.max_enrollment == null,
  maxEnrollment: c.max_enrollment == null ? "" : String(c.max_enrollment),
});
const TEXT_FIELDS = ["description", "prerequisites", "syllabusUrl", "introVideoUrl"];

export default function ClassInfoPanel({ classInfo, enrolledCount = 0, onSaved }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => toForm(classInfo));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Pick up fresh values after a reload (but keep unsaved typing while open).
  useEffect(() => {
    if (!saving) setForm(toForm(classInfo));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classInfo]);

  const saved = toForm(classInfo);
  const textChanged = TEXT_FIELDS.some((k) => saved[k] !== form[k]);
  const sizeChanged = form.unlimited !== saved.unlimited || (!form.unlimited && form.maxEnrollment !== saved.maxEnrollment);
  const changed = textChanged || sizeChanged;
  const set = (name, value) => {
    setNotice("");
    setForm((f) => ({ ...f, [name]: value }));
  };

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const messages = [];
    try {
      if (sizeChanged) {
        let size = null;
        if (!form.unlimited) {
          size = Number(form.maxEnrollment);
          if (!Number.isInteger(size) || size < 1) throw new Error("Class size must be a whole number, 1 or more.");
          if (size < enrolledCount) throw new Error(`Class size can't be lower than the ${enrolledCount} students already enrolled.`);
        }
        const { data, error: e } = await supabase.rpc("set_my_class_max_enrollment", {
          p_class_offering_id: classInfo.class_offering_id,
          p_max_enrollment: size,
        });
        if (e) throw e;
        const added = Number(data?.added_from_waitlist || 0);
        const offers = Number(data?.offers_open || 0);
        messages.push(
          (size == null ? "This session now has no class size limit." : `Class size is now ${size}.`) +
            (added ? ` ${added} ${added === 1 ? "student was" : "students were"} added from the waitlist.` : "") +
            (offers ? " The next student on the waitlist has been offered a seat." : ""),
        );
      }
      if (textChanged) {
        const { error: e } = await supabase.rpc("set_my_class_info", {
          p_class_offering_id: classInfo.class_offering_id,
          p_description: form.description,
          p_prerequisites: form.prerequisites,
          p_syllabus_url: form.syllabusUrl,
          p_intro_video_url: form.introVideoUrl,
        });
        if (e) throw e;
        messages.push("The catalog and family schedules show the changes now.");
      }
      setNotice(`Saved. ${messages.join(" ")}`);
    } catch (err) {
      setError((messages.length ? `${messages.join(" ")} But: ` : "") + (err.message || "Class information could not be saved."));
    } finally {
      await onSaved?.();
      setSaving(false);
    }
  }

  const sessions = classInfo.sessions?.length ? classInfo.sessions.map((s) => s.offering_period) : [classInfo.offering_period];
  const teachers = (classInfo.instructors ?? [])
    .map((t) => `${t.name}${t.role === "co_teacher" ? " (co-teacher)" : ""}`)
    .join(", ");
  const meets =
    classInfo.schedule_mode === "flexible"
      ? "Flexible / anytime"
      : classInfo.meetings?.length
        ? classInfo.meetings.map((m) => formatClassMeetingRow(m)).join("; ")
        : "Schedule TBD";
  const ages =
    classInfo.minimum_age != null && classInfo.maximum_age != null
      ? `Ages ${classInfo.minimum_age}–${classInfo.maximum_age}`
      : classInfo.minimum_age != null
        ? `Ages ${classInfo.minimum_age} and up`
        : classInfo.maximum_age != null
          ? `Through age ${classInfo.maximum_age}`
          : "";
  const type = classInfo.program === "youth" ? classType(classInfo.category) : "";
  const funded = fundedPriceText(classInfo);

  return (
    <section className="rounded-2xl border border-brand-sand/45 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="focus-ring flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl px-5 py-4 text-left"
      >
        <span>
          <span className="block text-lg font-extrabold text-brand-navy">Class info</span>
          <span className="block text-xs text-brand-taupe">Everything families see about this class. You can edit the description, prerequisites, links and class size.</span>
        </span>
        <span className="flex items-center gap-3 text-sm">
          {!open && (
            <span className="hidden flex-wrap items-center gap-x-3 sm:flex">
              <Status ok={Boolean(classInfo.syllabus_url)} icon={FileText}>Syllabus</Status>
              <Status ok={Boolean(classInfo.intro_video_url)} icon={PlayCircle}>Intro video</Status>
            </span>
          )}
          <span className="inline-flex items-center gap-1 font-bold text-brand-navy">
            {open ? "Close" : "View & edit"}
            <ChevronDown size={16} className={`transition ${open ? "rotate-180" : ""}`} />
          </span>
        </span>
      </button>

      {open && (
        <form onSubmit={save} className="space-y-5 border-t border-brand-sand/35 px-5 pb-5 pt-4">
          {/* Set at approval: shown, not editable */}
          <div className="rounded-xl border border-brand-sand/40 bg-stone-50 p-4">
            <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-brand-taupe">
              <Lock size={13} /> Set when the class was approved. Ask an admin to change these.
            </p>
            <div className="mb-3 flex flex-wrap gap-1.5">
              <AudienceBadge offering={{ program: classInfo.program, catalogGroup: classInfo.catalog_group }} />
            </div>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Fact label="Class title">{classInfo.title}</Fact>
              <Fact label="Program">{classInfo.program === "junior" ? "Junior" : "Youth"}{type ? ` · ${type}` : ""}</Fact>
              <Fact label={sessions.length > 1 ? "Sessions" : "Term or session"}>{sessions.map(periodLabel).join(", ")}</Fact>
              <Fact label="Teachers">{teachers || "—"}</Fact>
              <Fact label="Meets">{meets}</Fact>
              {ages && <Fact label="Age range">{ages}</Fact>}
              <Fact label="Price per student">
                {priceText(classInfo)}
                {funded && <span className="block font-normal text-brand-taupe">State-funded: {funded}</span>}
              </Fact>
              <Fact label="Google Classroom">
                {classInfo.classroom_url ? (
                  <a href={classInfo.classroom_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                    <School size={14} /> Open Classroom <ExternalLink size={11} />
                  </a>
                ) : (
                  <span className="font-normal text-brand-taupe">Not set up yet</span>
                )}
              </Fact>
            </dl>
          </div>

          {/* Editable any time */}
          <label className={labelClass}>
            Description
            <textarea className={fieldClass} rows={5} maxLength={1000} value={form.description} onChange={(e) => set("description", e.target.value)} />
            <CharCount value={form.description} max={1000} />
          </label>
          <label className={labelClass}>
            Prerequisites
            <textarea className={fieldClass} rows={2} maxLength={300} value={form.prerequisites} onChange={(e) => set("prerequisites", e.target.value)} placeholder="Leave blank if there are none" />
            <CharCount value={form.prerequisites} max={300} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Syllabus link
              <input className={fieldClass} type="url" value={form.syllabusUrl} onChange={(e) => set("syllabusUrl", e.target.value)} placeholder="https://docs.google.com/…" />
            </label>
            <label className={labelClass}>
              Intro video link
              <input className={fieldClass} type="url" value={form.introVideoUrl} onChange={(e) => set("introVideoUrl", e.target.value)} placeholder="https://youtube.com/…" />
            </label>
          </div>
          {sessions.length > 1 && (
            <p className="-mt-2 text-xs text-brand-taupe">The description, prerequisites and links apply to every session of this class.</p>
          )}

          <div>
            <label className={labelClass}>
              Class size{sessions.length > 1 ? ` (${periodLabel(classInfo.offering_period)} only)` : ""}
              <input
                className={`${fieldClass} block !w-40 disabled:bg-stone-100 disabled:text-brand-taupe`}
                type="number"
                min={Math.max(1, enrolledCount)}
                step="1"
                disabled={form.unlimited}
                value={form.unlimited ? "" : form.maxEnrollment}
                placeholder={form.unlimited ? "No limit" : ""}
                onChange={(e) => set("maxEnrollment", e.target.value)}
              />
            </label>
            <label className="mt-2 flex items-center gap-2 text-sm text-brand-navy">
              <input
                type="checkbox"
                checked={form.unlimited}
                onChange={(e) => {
                  const on = e.target.checked;
                  setNotice("");
                  setForm((f) => ({ ...f, unlimited: on, maxEnrollment: on ? f.maxEnrollment : f.maxEnrollment || String(Math.max(enrolledCount, 1)) }));
                }}
              />
              No limit
            </label>
            <span className="mt-1 block text-xs text-brand-taupe">
              {enrolledCount} enrolled now. Extra seats go to students on the waitlist as soon as you save.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn-primary !px-4 !py-2 text-sm" disabled={saving || !changed}>
              {saving ? "Saving…" : "Save changes"}
            </button>
            {changed && !saving && (
              <button type="button" className="text-sm font-bold text-brand-navy underline" onClick={() => { setForm(saved); setError(""); }}>
                Undo changes
              </button>
            )}
            {notice && <p role="status" className="text-sm font-semibold text-emerald-700">{notice}</p>}
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          </div>
        </form>
      )}
    </section>
  );
}

function Fact({ label, children }) {
  return (
    <div>
      <dt className="text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">{label}</dt>
      <dd className="mt-0.5 font-semibold text-brand-navy">{children}</dd>
    </div>
  );
}

function Status({ ok, icon: Icon, children }) {
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${ok ? "text-brand-navy" : "text-brand-taupe"}`}>
      <Icon size={13} className={ok ? "text-brand-sky" : ""} />
      {children}{ok ? "" : ": none"}
    </span>
  );
}

function classType(value) {
  const v = String(value ?? "").toLowerCase();
  if (v.includes("core")) return "Core";
  if (v.includes("elective")) return "Elective";
  if (v.includes("enrichment")) return "Enrichment";
  return "";
}