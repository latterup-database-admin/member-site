import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  PublicShell,
  Section,
  Field,
  TextInput,
} from "../components/public/FormFields";
import FormRenderer from "../components/forms/FormRenderer";
import { loadPublicForm, submitPublicForm } from "../data/forms";
import LinkedText from "../components/forms/LinkedText";

export default function PublicFormPage() {
  const { slug } = useParams();
  const [form, setForm] = useState(undefined);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(null);

  useEffect(() => {
    loadPublicForm(slug)
      .then(setForm)
      .catch(() => setForm(null));
  }, [slug]);

  if (form === undefined)
    return <PublicShell eyebrow="Latter UP" title="Loading…" />;
  if (!form) {
    return (
      <PublicShell eyebrow="Latter UP" title="Form not found">
        <Section>
          <p className="text-sm text-brand-navy">This form isn't available.</p>
        </Section>
      </PublicShell>
    );
  }
  if (done) {
    return (
      <PublicShell eyebrow="Latter UP" title="Thank you!">
        <Section>
          <p className="text-sm text-brand-navy">
            Your response was submitted.
          </p>
          {done.confirmation_message && (
            <p className="whitespace-pre-wrap text-sm text-brand-taupe">
              {done.confirmation_message}
            </p>
          )}
        </Section>
      </PublicShell>
    );
  }

  return (
    <PublicShell
      eyebrow="Latter UP"
      title={form.title}
      intro={form.description && <LinkedText text={form.description} />}
    >
      {!form.is_open ? (
        <Section>
          <p className="text-sm text-brand-navy">
            This form is not open for responses.
          </p>
        </Section>
      ) : (
        <>
          <Section title="Your information">
            <Field id="pf-name" label="Name" required>
              <TextInput
                id="pf-name"
                value={name}
                onChange={setName}
                autoComplete="name"
              />
            </Field>
            <Field id="pf-email" label="Email" required>
              <TextInput
                id="pf-email"
                type="email"
                value={email}
                onChange={setEmail}
                autoComplete="email"
              />
            </Field>
          </Section>
          <FormRenderer
            sections={form.sections}
            facts={{}}
            subjectType={null}
            disabled={!name.trim() || !email.trim()}
            onSubmit={async (answers) =>
              setDone(await submitPublicForm(slug, name, email, answers))
            }
          />
        </>
      )}
    </PublicShell>
  );
}
