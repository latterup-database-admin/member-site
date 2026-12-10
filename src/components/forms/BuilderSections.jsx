import { Answer } from "./FormRenderer";
import { Section } from "../public/FormFields";
import { visibleStructure, isEmpty } from "../../data/forms";
import LinkedText from "./LinkedText";

export function visibleBuilderQuestions(sections, answers) {
  return visibleStructure(sections ?? [], answers, {}, null).flatMap(
    (s) => s.questions,
  );
}

export function builderComplete(sections, answers) {
  return visibleBuilderQuestions(sections, answers).every(
    (q) => !q.is_required || !isEmpty(answers[q.question_key]),
  );
}

export function builderPayload(sections, answers) {
  const keys = new Set(
    visibleBuilderQuestions(sections, answers).map((q) => q.question_key),
  );
  return Object.fromEntries(
    Object.entries(answers).filter(([k, v]) => keys.has(k) && !isEmpty(v)),
  );
}

export default function BuilderSections({
  sections,
  answers,
  onChange,
  children,
}) {
  const visible = visibleStructure(sections ?? [], answers, {}, null).filter(
    (s) => s.questions.length > 0,
  );
  return visible.map((s, index) => (
    <Section
      key={s.id}
      title={s.title}
      description={
        s.description ? <LinkedText as="span" text={s.description} /> : null
      }
    >
      {index === 0 && children}
      {s.questions.map((q) => (
        <div key={q.question_key}>
          <p className="text-sm font-bold text-brand-navy">
            <label htmlFor={`q-${q.question_key}`}>{q.prompt}</label>
            {q.is_required && (
              <span className="ml-1 text-brand-junior" aria-hidden="true">
                *
              </span>
            )}
            {q.is_required && <span className="sr-only"> (required)</span>}
          </p>
          {q.help_text && (
            <LinkedText
              text={q.help_text}
              className="mt-1 text-xs text-brand-taupe"
            />
          )}{" "}
          <Answer
            q={q}
            value={answers[q.question_key]}
            onChange={(v) => onChange(q.question_key, v)}
          />
        </div>
      ))}
    </Section>
  ));
}
