import { useEffect, useMemo, useState,  } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, Check, Copy, Plus, Trash2 } from "lucide-react";
import {
  loadAdminForm,
  saveAdminForm,
  setAdminFormStatus,
  loadRoleOptions,
  slugify,
} from "../data/adminForms";
import RichTextEditor from "../components/admin/RichTextEditor";

const inputClass =
  "mt-1 w-full rounded-lg border border-brand-sand/60 bg-white px-3 py-2 text-sm text-brand-navy";

const TYPES = [
  ["short_text", "Short answer"],
  ["long_text", "Paragraph"],
  ["single_choice", "Multiple choice (pick one)"],
  ["multiple_choice", "Checkboxes (pick any)"],
  ["dropdown", "Dropdown"],
  ["yes_no", "Yes / No"],
  ["number", "Number"],
  ["date", "Date"],
];
const CHOICE_TYPES = ["single_choice", "multiple_choice", "dropdown"];

const SCOPES = [
  ["household", "Once per family (a household manager answers)"],
  ["person", "Once per person"],
  ["student", "Once per student (a parent answers for each child)"],
  ["public", "Public (no sign-in; asks for name and email)"],
];

const AUDIENCES = [
  ["everyone", "Everyone"],
  ["youth_families", "Families with Youth"],
  ["junior_families", "Families with Juniors"],
  ["adults", "Adults"],
  ["youth_students", "Youth students"],
  ["roles", "Specific roles"],
];

const MEMBER_CHECKS = [
  ["has_youth", "the family has Youth students"],
  ["has_juniors", "the family has Junior students"],
  ["student_is_youth", "this student is Youth"],
  ["student_is_junior", "this student is a Junior"],
  ["has_role", "the person has a role"],
];

let tempId = 0;
const newKey = () => `tmp${Date.now().toString(36)}${(tempId += 1)}`;

function emptyQuestion() {
  return {
    _uid: newKey(),
    question_key: "",
    prompt: "",
    help_text: "",
    question_type: "short_text",
    options: [],
    is_required: false,
    condition: null,
  };
}
function emptySection() {
  return {
    _uid: newKey(),
    title: "",
    description: "",
    condition: null,
    questions: [emptyQuestion()],
  };
}

function toLocalInput(value) {
  if (!value) return "";
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function move(list, index, delta) {
  const next = [...list];
  const target = index + delta;
  if (target < 0 || target >= next.length) return list;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function LinkTextArea({ label, value, onChange, helper, headings = false }) {
  return (
    <div className="text-sm font-semibold text-brand-navy">
      <span className="mb-1 block">{label}</span>
      <div className="font-normal">
        <RichTextEditor
          compact
          headings={headings}
          ariaLabel={label}
          content={value ?? ""}
          onChange={(v) => onChange(v.trim() ? v : "")}
        />
      </div>
      {helper && <span className="mt-1 block text-xs font-normal text-brand-taupe">{helper}</span>}
    </div>
  );
}

function ConditionEditor({ condition, onChange, earlier, scope, roles }) {
  const rule = condition?.all?.[0] ?? null;
  const kind = rule?.type ?? "none";
  const earlierQ = earlier.find((q) => q.question_key === rule?.question_key);
  const answerChoices = earlierQ
    ? earlierQ.question_type === "yes_no"
      ? ["Yes", "No"]
      : CHOICE_TYPES.includes(earlierQ.question_type)
        ? earlierQ.options
        : null
    : null;
  const set = (next) => onChange(next ? { all: [next] } : null);

  return (
    <div className="mt-2 rounded-lg bg-brand-sand/10 p-3 text-sm text-brand-navy">
      <label className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">Show</span>
        <select
          value={kind}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "none") set(null);
            else if (v === "answer")
              set({
                type: "answer",
                question_key: earlier[0]?.question_key ?? "",
                op: "equals",
                value: "",
              });
            else set({ type: "member", check: "has_youth" });
          }}
          className="rounded-lg border border-brand-sand/60 px-2 py-1"
        >
          <option value="none">always</option>
          <option value="answer" disabled={earlier.length === 0}>
            only if an earlier answer…
          </option>
          <option value="member">only if…</option>
        </select>
      </label>

      {kind === "answer" && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select
            value={rule.question_key}
            onChange={(e) =>
              set({ ...rule, question_key: e.target.value, value: "" })
            }
            className="rounded-lg border border-brand-sand/60 px-2 py-1"
          >
            {earlier.map((q) => (
              <option key={q.question_key} value={q.question_key}>
                {q.prompt || q.question_key}
              </option>
            ))}
          </select>
          <select
            value={rule.op}
            onChange={(e) => set({ ...rule, op: e.target.value })}
            className="rounded-lg border border-brand-sand/60 px-2 py-1"
          >
            <option value="equals">is</option>
            <option value="not_equals">is not</option>
            <option value="includes">includes</option>
          </select>
          {answerChoices ? (
            <select
              value={rule.value}
              onChange={(e) => set({ ...rule, value: e.target.value })}
              className="rounded-lg border border-brand-sand/60 px-2 py-1"
            >
              <option value="">Choose…</option>
              {answerChoices.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          ) : (
            <input
              value={rule.value}
              onChange={(e) => set({ ...rule, value: e.target.value })}
              className="rounded-lg border border-brand-sand/60 px-2 py-1"
              placeholder="Answer"
            />
          )}
        </div>
      )}

      {kind === "member" && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select
            value={rule.check}
            onChange={(e) => set({ type: "member", check: e.target.value })}
            className="rounded-lg border border-brand-sand/60 px-2 py-1"
          >
            {MEMBER_CHECKS.filter(
              ([k]) => scope === "student" || !k.startsWith("student_"),
            ).map(([k, label]) => (
              <option
                key={k}
                value={k}
                disabled={k === "has_role" && roles.length === 0}
              >
                {label}
              </option>
            ))}
          </select>
          {rule.check === "has_role" && (
            <select
              value={rule.role_id ?? ""}
              onChange={(e) => set({ ...rule, role_id: e.target.value })}
              className="rounded-lg border border-brand-sand/60 px-2 py-1"
            >
              <option value="">Choose a role…</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminFormEditorPage() {
  const { formId } = useParams();
  const isNew = formId === "new";
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [roles, setRoles] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    loadRoleOptions().then(setRoles);
    if (isNew) {
      setForm({
        title: "",
        slug: "",
        description: "",
        response_scope: "household",
        audience: "everyone",
        audience_role_ids: [],
        opens_at: "",
        closes_at: "",
        allow_edits: false,
        confirmation_message: "",
        status: "draft",
        response_count: 0,
        sections: [emptySection()],
      });
      return;
    }
    loadAdminForm(formId)
      .then((f) =>
        setForm({
          ...f,
          opens_at: toLocalInput(f.opens_at),
          closes_at: toLocalInput(f.closes_at),
          sections: f.sections.map((s) => ({
            ...s,
            _uid: s.id,
            questions: s.questions.map((q) => ({ ...q, _uid: q.id })),
          })),
        }),
      )
      .catch((err) => setError(err.message));
  }, [formId, isNew]);

  const allQuestions = useMemo(
    () => (form?.sections ?? []).flatMap((s) => s.questions),
    [form],
  );

  if (!form) return <p className="text-brand-taupe">{error || "Loading…"}</p>;

  const update = (patch) => setForm((f) => ({ ...f, ...patch }));
  const updateSection = (si, patch) =>
    setForm((f) => ({
      ...f,
      sections: f.sections.map((s, i) => (i === si ? { ...s, ...patch } : s)),
    }));
  const updateQuestion = (si, qi, patch) =>
    updateSection(si, {
      questions: form.sections[si].questions.map((q, i) =>
        i === qi ? { ...q, ...patch } : q,
      ),
    });

  function earlierFor(si, qi) {
    const before = form.sections.slice(0, si).flatMap((s) => s.questions);
    const inSection =
      qi == null ? [] : form.sections[si].questions.slice(0, qi);
    return [...before, ...inSection].filter((q) => q.question_key && q.prompt);
  }

  function ensureKey(si, qi, prompt) {
    const q = form.sections[si].questions[qi];
    if (q.question_key) return;
    let base = slugify(prompt).replace(/-/g, "_").slice(0, 40) || "question";
    let key = base;
    let n = 2;
    const used = new Set(allQuestions.map((x) => x.question_key));
    while (used.has(key)) key = `${base}_${n++}`;
    updateQuestion(si, qi, { question_key: key });
  }

  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        id: isNew ? null : form.id,
        title: form.title,
        slug: form.slug,
        description: form.description,
        response_scope: form.response_scope,
        audience: form.response_scope === "public" ? "public" : form.audience,
        audience_role_ids:
          form.audience === "roles" ? form.audience_role_ids : [],
        opens_at: form.opens_at ? new Date(form.opens_at).toISOString() : null,
        closes_at: form.closes_at
          ? new Date(form.closes_at).toISOString()
          : null,
        allow_edits: form.allow_edits,
        confirmation_message: form.confirmation_message,
        page_text: form.page_text ?? {},
        sections: form.sections.map((s) => ({
          id: s.id ?? null,
          title: s.title,
          description: s.description,
          condition: s.condition,
          questions: s.questions.map((q) => ({
            id: q.id ?? null,
            question_key:
              q.question_key ||
              slugify(q.prompt).replace(/-/g, "_").slice(0, 40) ||
              newKey(),
            prompt: q.prompt,
            help_text: q.help_text,
            question_type: q.question_type,
            options: CHOICE_TYPES.includes(q.question_type)
              ? q.options.filter((o) => o.trim())
              : [],
            is_required: q.is_required,
            condition: q.condition,
          })),
        })),
      };
      const id = await saveAdminForm(payload);
      if (isNew) {
        navigate(`/admin/forms/${id}`, { replace: true });
      } else {
        const fresh = await loadAdminForm(id);
        setForm({
          ...fresh,
          opens_at: toLocalInput(fresh.opens_at),
          closes_at: toLocalInput(fresh.closes_at),
          sections: fresh.sections.map((s) => ({
            ...s,
            _uid: s.id,
            questions: s.questions.map((q) => ({ ...q, _uid: q.id })),
          })),
        });
        setNotice("Saved.");
      }
    } catch (err) {
      setError(err.message);
      window.scrollTo(0, 0);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(status) {
    setError("");
    try {
      await setAdminFormStatus(form.id, status);
      update({ status });
      setNotice(
        status === "published"
          ? "Published. Members in the audience can now see this form."
          : `Form ${status}.`,
      );
    } catch (err) {
      setError(err.message);
    }
  }

  const link = form.system_key
    ? `${window.location.origin}/${form.slug}`
    : `${window.location.origin}/${form.response_scope === "public" ? "f" : "forms"}/${form.slug}`;

  return (
    <div className="space-y-5">
      <header>
        <Link to="/admin/forms" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy">
          <ArrowLeft size={14} /> Forms
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="brand-title flex flex-wrap items-center gap-3 text-3xl text-brand-navy">
              {isNew ? "New form" : form.title || "Untitled form"}
              {!isNew && (
                <span className={`rounded-full px-2.5 py-0.5 font-sans text-[11px] font-extrabold uppercase tracking-wide ${EDITOR_STATUS_TONE[form.status] ?? ""}`}>
                  {form.status}
                </span>
              )}
            </h1>
            {!isNew && <FormLink link={link} />}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!isNew && (
              <Link to={`/admin/forms/${form.id}/responses`} className="mr-1 text-sm font-bold text-brand-navy underline-offset-2 hover:underline">
                {form.response_count} {form.response_count === 1 ? "response" : "responses"}
              </Link>
            )}
            {!form.system_key && !isNew && form.status !== "published" && (
              <button type="button" className="btn-secondary !px-4 !py-2 text-sm" onClick={() => changeStatus("published")}>
                Publish
              </button>
            )}
            {!form.system_key && !isNew && form.status === "published" && (
              <button type="button" className="btn-secondary !px-4 !py-2 text-sm" onClick={() => changeStatus("closed")}>
                Close
              </button>
            )}
            <button type="button" className="btn-primary !px-5 !py-2 text-sm" disabled={saving} onClick={save}>
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800"
        >
          {notice}
        </p>
      )}

      {form.system_key && (
        <p className="rounded-xl border border-brand-sky/40 bg-brand-sky/10 p-3 text-sm text-brand-navy">
          <strong>System form.</strong>{" "}
          {form.system_key === "admissions_interest"
            ? "Shown at /join. Email, name, phone and the orientation question are built in and always appear first."
            : "Shown through each family's private /apply link. Email, name, phone, address, referral and both acknowledgments are built in."}{" "}
          You can edit, add, reorder and remove the questions below.
        </p>
      )}

      <section className="space-y-4 rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-extrabold text-brand-navy">Settings</h2>
        <label className="block text-sm font-semibold text-brand-navy">
          Title
          <input
            className={inputClass}
            value={form.title}
            onChange={(e) => {
              const title = e.target.value;
              update({
                title,
                ...(slugTouched
                  ? {}
                  : { slug: slugify(`${title} ${new Date().getFullYear()}`) }),
              });
            }}
          />
        </label>
        {!form.system_key && (
          <label className="block text-sm font-semibold text-brand-navy">
            Link name
            <input
              className={inputClass}
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                update({ slug: e.target.value });
              }}
            />
            <span className="mt-1 block text-xs font-normal text-brand-taupe">
              Lowercase letters, numbers and dashes. Include the year for yearly
              forms.
            </span>
          </label>
        )}
        <LinkTextArea
          label="Description"
          value={form.description}
          onChange={(v) => update({ description: v })}
        />

        {!form.system_key && (
          <label className="block text-sm font-semibold text-brand-navy">
            Who answers
            <select
              className={inputClass}
              value={form.response_scope}
              disabled={form.response_count > 0}
              onChange={(e) =>
                update({
                  response_scope: e.target.value,
                  audience:
                    e.target.value === "public"
                      ? "public"
                      : form.audience === "public"
                        ? "everyone"
                        : form.audience,
                })
              }
            >
              {SCOPES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            {form.response_count > 0 && (
              <span className="mt-1 block text-xs font-normal text-brand-taupe">
                Can't change once responses exist.
              </span>
            )}
          </label>
        )}

        {!form.system_key && (
          <>
            {form.response_scope !== "public" && (
              <label className="block text-sm font-semibold text-brand-navy">
                Who sees this form
                <select
                  className={inputClass}
                  value={form.audience}
                  onChange={(e) => update({ audience: e.target.value })}
                >
                  {AUDIENCES.map(([v, l]) => (
                    <option
                      key={v}
                      value={v}
                      disabled={v === "roles" && roles.length === 0}
                    >
                      {l}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {form.audience === "roles" && (
              <fieldset className="flex flex-wrap gap-4">
                {roles.map((r) => (
                  <label
                    key={r.id}
                    className="flex items-center gap-2 text-sm text-brand-navy"
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-brand-navy"
                      checked={form.audience_role_ids.includes(r.id)}
                      onChange={(e) =>
                        update({
                          audience_role_ids: e.target.checked
                            ? [...form.audience_role_ids, r.id]
                            : form.audience_role_ids.filter((x) => x !== r.id),
                        })
                      }
                    />
                    {r.name}
                  </label>
                ))}
              </fieldset>
            )}
          </>
        )}

        {!form.system_key && (
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-semibold text-brand-navy">
              Opens (optional)
              <input
                type="datetime-local"
                className={inputClass}
                value={form.opens_at}
                onChange={(e) => update({ opens_at: e.target.value })}
              />
            </label>
            <label className="block text-sm font-semibold text-brand-navy">
              Closes (optional)
              <input
                type="datetime-local"
                className={inputClass}
                value={form.closes_at}
                onChange={(e) => update({ closes_at: e.target.value })}
              />
            </label>
          </div>
        )}
        {form.response_scope !== "public" && (
          <label className="flex items-center gap-2 text-sm text-brand-navy">
            <input
              type="checkbox"
              className="h-4 w-4 accent-brand-navy"
              checked={form.allow_edits}
              onChange={(e) => update({ allow_edits: e.target.checked })}
            />
            Allow people to edit their response while the form is open
          </label>
        )}
        <LinkTextArea
          label="Confirmation message (optional)"
          rows={2}
          value={form.confirmation_message}
          onChange={(v) => update({ confirmation_message: v })}
        />
      </section>

      {form.system_key === "admissions_interest" && (
        <section className="space-y-4 rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-extrabold text-brand-navy">Page text</h2>
          <LinkTextArea
            label="Orientation text"
            helper='Shown with the built-in "I have watched the Virtual Orientation" question.'
            value={form.page_text?.orientation_text}
            onChange={(v) =>
              update({
                page_text: { ...(form.page_text ?? {}), orientation_text: v },
              })
            }
          />
          <LinkTextArea
            label="Closing note"
            helper="Shown after the questions, before Submit."
            value={form.page_text?.closing_text}
            onChange={(v) =>
              update({
                page_text: { ...(form.page_text ?? {}), closing_text: v },
              })
            }
          />
        </section>
      )}

      {form.sections.map((section, si) => (
        <section
          key={section._uid}
          className="space-y-4 rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-brand-navy">
              Section {si + 1} of {form.sections.length}
            </h2>
            <div className="flex gap-1">
              <button
                type="button"
                className="btn-icon"
                aria-label="Move section up"
                onClick={() =>
                  update({ sections: move(form.sections, si, -1) })
                }
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                className="btn-icon"
                aria-label="Move section down"
                onClick={() => update({ sections: move(form.sections, si, 1) })}
              >
                <ArrowDown size={14} />
              </button>
              <button
                type="button"
                className="btn-icon-danger"
                aria-label="Remove section"
                disabled={form.sections.length === 1}
                onClick={() =>
                  update({ sections: form.sections.filter((_, i) => i !== si) })
                }
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
          <label className="block text-sm font-semibold text-brand-navy">
            Section title (optional)
            <input
              className={inputClass}
              value={section.title ?? ""}
              onChange={(e) => updateSection(si, { title: e.target.value })}
            />
          </label>
          <LinkTextArea
            label="Section description (optional)"
            rows={2}
            value={section.description}
            onChange={(v) => updateSection(si, { description: v })}
          />
          <ConditionEditor
            condition={section.condition}
            onChange={(c) => updateSection(si, { condition: c })}
            earlier={earlierFor(si, null)}
            scope={form.response_scope}
            roles={roles}
          />

          {section.questions.map((q, qi) => (
            <div
              key={q._uid}
              className="space-y-3 rounded-xl border border-brand-sand/40 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">
                  Question {qi + 1}
                </p>
                <div className="flex gap-1">
                  <button
                    type="button"
                    className="btn-icon"
                    aria-label="Move question up"
                    onClick={() =>
                      updateSection(si, {
                        questions: move(section.questions, qi, -1),
                      })
                    }
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    aria-label="Move question down"
                    onClick={() =>
                      updateSection(si, {
                        questions: move(section.questions, qi, 1),
                      })
                    }
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon-danger"
                    aria-label="Remove question"
                    disabled={section.questions.length === 1}
                    onClick={() =>
                      updateSection(si, {
                        questions: section.questions.filter((_, i) => i !== qi),
                      })
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <label className="block text-sm font-semibold text-brand-navy">
                Question
                <input
                  className={inputClass}
                  value={q.prompt}
                  onChange={(e) =>
                    updateQuestion(si, qi, { prompt: e.target.value })
                  }
                  onBlur={(e) => ensureKey(si, qi, e.target.value)}
                />
              </label>
              <LinkTextArea
                label="Help text (optional)"
                rows={2}
                value={q.help_text}
                onChange={(v) => updateQuestion(si, qi, { help_text: v })}
              />
              <div className="flex flex-wrap items-end gap-4">
                <label className="block text-sm font-semibold text-brand-navy">
                  Type
                  <select
                    className={inputClass}
                    value={q.question_type}
                    onChange={(e) =>
                      updateQuestion(si, qi, { question_type: e.target.value })
                    }
                  >
                    {TYPES.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 pb-2 text-sm text-brand-navy">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-brand-navy"
                    checked={q.is_required}
                    onChange={(e) =>
                      updateQuestion(si, qi, { is_required: e.target.checked })
                    }
                  />
                  Required
                </label>
              </div>
              {CHOICE_TYPES.includes(q.question_type) && (
                <label className="block text-sm font-semibold text-brand-navy">
                  Options (one per line)
                  <textarea
                    rows={4}
                    className={inputClass}
                    value={q.options.join("\n")}
                    onChange={(e) =>
                      updateQuestion(si, qi, {
                        options: e.target.value.split("\n"),
                      })
                    }
                  />
                </label>
              )}
              <ConditionEditor
                condition={q.condition}
                onChange={(c) => updateQuestion(si, qi, { condition: c })}
                earlier={earlierFor(si, qi)}
                scope={form.response_scope}
                roles={roles}
              />
            </div>
          ))}

          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              updateSection(si, {
                questions: [...section.questions, emptyQuestion()],
              })
            }
          >
            <Plus size={14} /> Add Question
          </button>
        </section>
      ))}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-secondary"
          onClick={() =>
            update({ sections: [...form.sections, emptySection()] })
          }
        >
          <Plus size={14} /> Add Section
        </button>
        <button
          type="button"
          className="btn-primary"
          disabled={saving}
          onClick={save}
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}

const EDITOR_STATUS_TONE = {
  draft: "bg-brand-sand/20 text-brand-taupe",
  published: "bg-emerald-50 text-emerald-700",
  closed: "bg-brand-gold/15 text-brand-navy",
  archived: "bg-brand-sand/20 text-brand-taupe",
};

function FormLink({ link }) {
  const [copied, setCopied] = useState(false);
  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-brand-taupe">
      <a href={link} target="_blank" rel="noreferrer" className="break-all underline-offset-2 hover:underline">{link}</a>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            /* select it by hand */
          }
        }}
        className="focus-ring inline-flex items-center gap-1 rounded-lg border border-brand-sand/50 px-2 py-0.5 text-xs font-bold text-brand-navy hover:bg-brand-sand/10"
      >
        {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? "Copied" : "Copy link"}
      </button>
    </p>
  );
}