import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, CheckCircle2, Lock } from "lucide-react";
import FormRenderer from "../components/forms/FormRenderer";
import { loadMyForm, submitMyForm } from "../data/forms";
import LinkedText from "../components/forms/LinkedText";

// Filling in one form. Family forms: one response per family. Student forms: one per student, picked with the chips.
export default function FormFillPage() {
  const { slug } = useParams();
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [studentId, setStudentId] = useState("");
  const [done, setDone] = useState(null); // { confirmation_message } after submitting
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setError("");
    loadMyForm(slug)
      .then((data) => {
        if (!active) return;
        setForm(data);
        // Start on the first student who still needs a response (or the only student).
        if (data?.response_scope === "student") {
          setStudentId((current) => {
            if (current && data.students.some((s) => s.person_id === current)) return current;
            const answered = new Set(data.responses.map((r) => r.person_id));
            return (data.students.find((s) => !answered.has(s.person_id)) ?? data.students[0])?.person_id ?? "";
          });
        }
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [slug, reload]);

  const isStudent = form?.response_scope === "student";
  const answeredIds = useMemo(() => new Set((form?.responses ?? []).map((r) => r.person_id)), [form]);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl space-y-3">
        <BackLink />
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800">{error}</p>
      </div>
    );
  }
  if (!form) return <p className="text-brand-taupe">Loading…</p>;

  const student = isStudent ? form.students.find((s) => s.person_id === studentId) : null;
  const existing = form.responses.find((r) => (isStudent ? r.person_id === studentId : true));
  const submitted = Boolean(existing);
  const canEdit = form.can_answer && (!submitted || form.allow_edits);
  const nextStudent = isStudent ? form.students.find((s) => s.person_id !== studentId && !answeredIds.has(s.person_id)) : null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <BackLink />
        <h1 className="brand-title mt-3 text-3xl text-brand-navy">{form.title}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-brand-taupe">
          <span>{isStudent ? "One response per student" : form.response_scope === "household" ? "One response per family" : "Your own response"}</span>
          <span aria-hidden>·</span>
          {form.is_open ? (
            <span>{form.closes_at ? `Due ${formatDate(form.closes_at)}` : "No due date"}</span>
          ) : (
            <span className="inline-flex items-center gap-1 text-brand-navy"><Lock size={12} /> Closed</span>
          )}
          {form.allow_edits && form.is_open && (
            <>
              <span aria-hidden>·</span>
              <span>You can change your answers until it closes</span>
            </>
          )}
        </p>
        {form.description && <LinkedText text={form.description} className="mt-3 text-sm leading-relaxed text-brand-navy/80" />}
      </header>

      {isStudent && form.students.length > 0 && (
        <div role="tablist" aria-label="Student" className="flex flex-wrap gap-2">
          {form.students.map((s) => {
            const active = s.person_id === studentId;
            const answered = answeredIds.has(s.person_id);
            return (
              <button
                key={s.person_id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setDone(null);
                  setStudentId(s.person_id);
                }}
                className={`focus-ring inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-bold transition ${
                  active ? "border-brand-navy bg-brand-navy text-white" : "border-brand-sand/60 bg-white text-brand-navy hover:border-brand-sky"
                }`}
              >
                {answered && <Check size={14} className={active ? "text-brand-gold" : "text-emerald-700"} />}
                {s.name}
              </button>
            );
          })}
        </div>
      )}
      {isStudent && form.students.length === 0 && (
        <Note>None of your students are part of this form.</Note>
      )}

      {done ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <p className="flex items-center gap-2 font-extrabold text-emerald-900">
            <CheckCircle2 size={18} /> Thank you! {isStudent && student ? `${student.name}'s response was submitted.` : "Your response was submitted."}
          </p>
          {done.confirmation_message && <p className="mt-2 whitespace-pre-wrap text-sm text-emerald-800">{done.confirmation_message}</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            {nextStudent && (
              <button
                type="button"
                className="btn-primary !px-4 !py-2 text-sm"
                onClick={() => {
                  setDone(null);
                  setStudentId(nextStudent.person_id);
                }}
              >
                Next: {nextStudent.name}
              </button>
            )}
            <Link to="/forms" className="btn-secondary !px-4 !py-2 text-sm">Back to Forms</Link>
          </div>
        </div>
      ) : (
        (!isStudent || student) && (
          <>
            {!form.is_open && !submitted && <Note>This form is closed.</Note>}
            {form.response_scope === "household" && !form.can_answer && form.is_open && (
              <Note>A parent who manages your family's account answers this form.</Note>
            )}
            {submitted && !canEdit && (
              <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
                <CheckCircle2 size={17} />
                {isStudent ? `${student.name}'s response` : "Your response"} was submitted
                {existing?.submitted_at ? ` on ${formatDate(existing.submitted_at)}` : ""}.
              </p>
            )}
            {canEdit && (
              <div>
                {submitted && (
                  <p className="mb-4 rounded-xl bg-brand-sky/10 px-3 py-2 text-sm text-brand-navy">
                    Submitted{existing?.submitted_at ? ` ${formatDate(existing.submitted_at)}` : ""}. Saving replaces your earlier answers.
                  </p>
                )}
                <FormRenderer
                  key={studentId || "form"}
                  sections={form.sections}
                  facts={form.facts}
                  subjectType={isStudent ? student.member_type : form.my_type}
                  initialAnswers={existing?.answers ?? {}}
                  submitLabel={submitted ? "Save changes" : "Submit"}
                  onSubmit={async (answers) => {
                    const result = await submitMyForm(slug, answers, isStudent ? studentId : null);
                    setDone(result ?? {});
                    setReload((r) => r + 1); // refresh the checkmarks and saved answers
                  }}
                />
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/forms" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy">
      <ArrowLeft size={14} /> Forms
    </Link>
  );
}

function Note({ children }) {
  return <p className="rounded-xl bg-brand-sand/15 p-4 text-sm text-brand-navy">{children}</p>;
}

function formatDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }).format(d);
}