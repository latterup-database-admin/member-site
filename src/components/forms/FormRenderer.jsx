import { useMemo, useState } from "react";
import { visibleStructure, isEmpty } from "../../data/forms";
import LinkedText from "./LinkedText";

const inputClass =
  "mt-2 w-full rounded-lg border border-brand-sand/60 bg-white px-3 py-2 text-sm text-brand-navy";

export function Answer({ q, value, onChange }) {
  const id = `q-${q.question_key}`;
  switch (q.question_type) {
    case "long_text":
      return (
        <textarea
          id={id}
          rows={5}
          maxLength={5000}
          className={inputClass}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "number":
      return (
        <input
          id={id}
          type="number"
          className={inputClass}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "date":
      return (
        <input
          id={id}
          type="date"
          className={inputClass}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "dropdown":
      return (
        <select
          id={id}
          className={inputClass}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Choose…</option>
          {q.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
    case "single_choice":
    case "yes_no": {
      const options = q.question_type === "yes_no" ? ["Yes", "No"] : q.options;
      return (
        <div
          className="mt-2 space-y-1.5"
          role="radiogroup"
          aria-labelledby={`${id}-label`}
        >
          {options.map((o) => (
            <label
              key={o}
              className="flex cursor-pointer items-center gap-2 text-sm text-brand-navy"
            >
              <input
                type="radio"
                name={id}
                checked={value === o}
                onChange={() => onChange(o)}
                className="h-4 w-4 accent-brand-navy"
              />
              {o}
            </label>
          ))}
        </div>
      );
    }
    case "multiple_choice": {
      const selected = Array.isArray(value) ? value : [];
      return (
        <div className="mt-2 space-y-1.5">
          {q.options.map((o) => (
            <label
              key={o}
              className="flex cursor-pointer items-center gap-2 text-sm text-brand-navy"
            >
              <input
                type="checkbox"
                checked={selected.includes(o)}
                className="h-4 w-4 accent-brand-navy"
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? [...selected, o]
                      : selected.filter((x) => x !== o),
                  )
                }
              />
              {o}
            </label>
          ))}
        </div>
      );
    }
    default:
      return (
        <input
          id={id}
          type="text"
          maxLength={500}
          className={inputClass}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}

export default function FormRenderer({
  sections,
  facts,
  subjectType,
  initialAnswers,
  submitLabel = "Submit",
  onSubmit,
  disabled = false,
}) {
  const [answers, setAnswers] = useState(initialAnswers ?? {});
  const [step, setStep] = useState(0);
  const [missing, setMissing] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const visible = useMemo(
    () =>
      visibleStructure(sections, answers, facts, subjectType).filter(
        (s) => s.questions.length > 0,
      ),
    [sections, answers, facts, subjectType],
  );
  const current = visible[Math.min(step, visible.length - 1)];
  const isLast = step >= visible.length - 1;

  function checkSection() {
    const gaps = current.questions
      .filter((q) => q.is_required && isEmpty(answers[q.question_key]))
      .map((q) => q.question_key);
    setMissing(gaps);
    return gaps.length === 0;
  }

  async function next() {
    if (!checkSection()) return;
    if (!isLast) {
      setStep((s) => s + 1);
      window.scrollTo(0, 0);
      return;
    }
    // Send only answers to questions that are visible.
    const shownKeys = new Set(
      visible.flatMap((s) => s.questions.map((q) => q.question_key)),
    );
    const payload = Object.fromEntries(
      Object.entries(answers).filter(
        ([k, v]) => shownKeys.has(k) && !isEmpty(v),
      ),
    );
    setSubmitting(true);
    setError("");
    try {
      await onSubmit(payload);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!current)
    return (
      <p className="text-sm text-brand-taupe">
        This form has no questions for you.
      </p>
    );

  return (
    <div className="space-y-5">
      {visible.length > 1 && (
        <p className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">
          Section {step + 1} of {visible.length}
        </p>
      )}
      <section className="space-y-5 rounded-2xl border border-brand-sand/45 bg-white p-6 shadow-sm">
        {current.title && (
          <h2 className="text-xl font-extrabold text-brand-navy">
            {current.title}
          </h2>
        )}
        {current.description && (
          <p className="whitespace-pre-wrap text-sm text-brand-taupe">
            {current.description && (
              <LinkedText
                text={current.description}
                className="text-sm text-brand-taupe"
              />
            )}{" "}
          </p>
        )}
        {current.questions.map((q) => (
          <div key={q.question_key}>
            <p
              id={`q-${q.question_key}-label`}
              className="text-sm font-bold text-brand-navy"
            >
              <label htmlFor={`q-${q.question_key}`}>{q.prompt}</label>
              {q.is_required && (
                <span className="ml-1 text-brand-junior" aria-hidden="true">
                  *
                </span>
              )}
              {q.is_required && <span className="sr-only"> (required)</span>}
            </p>
            {q.help_text && (
              <p className="mt-1 whitespace-pre-wrap text-xs text-brand-taupe">
                {q.help_text && (
                  <LinkedText
                    text={q.help_text}
                    className="mt-1 text-xs text-brand-taupe"
                  />
                )}{" "}
              </p>
            )}{" "}
            <Answer
              q={q}
              value={answers[q.question_key]}
              onChange={(v) =>
                setAnswers((a) => ({ ...a, [q.question_key]: v }))
              }
            />
            {missing.includes(q.question_key) && (
              <p className="mt-1 text-xs font-semibold text-red-700">
                This question is required.
              </p>
            )}
          </div>
        ))}
      </section>

      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        {step > 0 && (
          <button
            type="button"
            className="btn-secondary"
            disabled={submitting}
            onClick={() => {
              setStep((s) => s - 1);
              setMissing([]);
            }}
          >
            Back
          </button>
        )}
        <button
          type="button"
          className="btn-primary"
          disabled={submitting || disabled}
          onClick={next}
        >
          {isLast ? (submitting ? "Submitting…" : submitLabel) : "Next"}
        </button>
      </div>
    </div>
  );
}
