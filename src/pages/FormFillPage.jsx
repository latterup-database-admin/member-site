import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import FormRenderer from "../components/forms/FormRenderer";
import { loadMyForm, submitMyForm } from "../data/forms";
import LinkedText from "../components/forms/LinkedText";

export default function FormFillPage() {
  const { slug } = useParams();
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [studentId, setStudentId] = useState("");
  const [done, setDone] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    setForm(null);
    loadMyForm(slug)
      .then(setForm)
      .catch((err) => setError(err.message));
  }, [slug, reload]);

  if (error) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
        <Link
          to="/forms"
          className="text-sm font-semibold text-brand-navy underline"
        >
          ← Back to Forms
        </Link>
      </div>
    );
  }
  if (!form) return <p className="text-brand-taupe">Loading…</p>;

  const isStudent = form.response_scope === "student";
  const student = isStudent
    ? form.students.find((s) => s.person_id === studentId)
    : null;
  const existing = form.responses.find((r) =>
    isStudent ? r.person_id === studentId : true,
  );
  const submitted = Boolean(existing);
  const canEdit = form.can_answer && (!submitted || form.allow_edits);

  if (done) {
    return (
      <div className="space-y-4">
        <h1 className="brand-title text-3xl text-brand-navy">{form.title}</h1>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <p className="font-bold text-emerald-900">
            Thank you! Your response was submitted.
          </p>
          {done.confirmation_message && (
            <p className="mt-2 whitespace-pre-wrap text-sm text-emerald-800">
              {done.confirmation_message}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          {isStudent && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setDone(null);
                setStudentId("");
                setReload((r) => r + 1);
              }}
            >
              Answer for another student
            </button>
          )}
          <Link to="/forms" className="btn-secondary">
            Back to Forms
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          to="/forms"
          className="text-sm font-semibold text-brand-navy underline"
        >
          ← Back to Forms
        </Link>
        <h1 className="brand-title mt-4 text-3xl text-brand-navy">
          {form.title}
        </h1>
        {form.description && (
          <LinkedText
            text={form.description}
            className="mt-2 text-sm text-brand-taupe"
          />
        )}{" "}
      </div>

      {isStudent && (
        <label className="block text-sm font-semibold text-brand-navy">
          Which student is this for?
          <select
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            className="mt-1 block w-full max-w-sm rounded-lg border border-brand-sand/60 bg-white px-3 py-2 font-normal"
          >
            <option value="">Choose a student…</option>
            {form.students.map((s) => {
              const answered = form.responses.some(
                (r) => r.person_id === s.person_id,
              );
              return (
                <option key={s.person_id} value={s.person_id}>
                  {s.name}
                  {answered ? " (submitted)" : ""}
                </option>
              );
            })}
          </select>
        </label>
      )}

      {(!isStudent || student) && (
        <>
          {!form.is_open && (
            <p className="rounded-xl bg-brand-sand/15 p-3 text-sm text-brand-navy">
              This form is closed.
            </p>
          )}
          {form.response_scope === "household" &&
            !form.can_answer &&
            form.is_open && (
              <p className="rounded-xl bg-brand-sand/15 p-3 text-sm text-brand-navy">
                A household manager answers this form for your family.
              </p>
            )}
          {submitted && !canEdit && (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
              {isStudent ? `${student.name}'s response` : "Your response"} has
              been submitted.
            </p>
          )}
          {canEdit && (
            <>
              {submitted && (
                <p className="text-sm text-brand-taupe">
                  You've already responded. Your changes will replace your
                  earlier answers.
                </p>
              )}
              <FormRenderer
                key={studentId || "form"}
                sections={form.sections}
                facts={form.facts}
                subjectType={isStudent ? student.member_type : form.my_type}
                initialAnswers={existing?.answers ?? {}}
                submitLabel={submitted ? "Save Changes" : "Submit"}
                onSubmit={async (answers) =>
                  setDone(
                    await submitMyForm(
                      slug,
                      answers,
                      isStudent ? studentId : null,
                    ),
                  )
                }
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
