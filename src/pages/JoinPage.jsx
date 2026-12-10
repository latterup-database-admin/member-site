import { useEffect, useState } from "react";
import {
  PublicShell,
  Section,
  Field,
  TextInput,
  TextArea,
  ORIENTATION_URL,
  INFOGRAPHIC_URL,
  CONTRIBUTIONS_URL,
} from "../components/public/FormFields";
import {
  submitInterestForm,
  getPublicAdmissionsLinks,
  getAdmissionsForm,
} from "../data/publicAdmissions";
import BuilderSections, {
  builderComplete,
  builderPayload,
} from "../components/forms/BuilderSections";
import LinkedText from "../components/forms/LinkedText";

const REQUIRED = ["email", "first_name", "last_name", "phone"];

export default function JoinPage() {
  const [form, setForm] = useState({ watched_orientation: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [builder, setBuilder] = useState(null);
  useEffect(() => {
    getAdmissionsForm("admissions_interest").then(setBuilder);
  }, []);

  const [links, setLinks] = useState({});
  useEffect(() => {
    getPublicAdmissionsLinks().then(setLinks);
  }, []);
  const orientationUrl = links.orientation_url || ORIENTATION_URL;
  const infographicUrl = links.infographic_url || INFOGRAPHIC_URL;
  const contributionsUrl = links.contributions_url || CONTRIBUTIONS_URL;

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const ready =
    form.watched_orientation === "true" &&
    REQUIRED.every((k) => String(form[k] ?? "").trim() !== "") &&
    builderComplete(builder?.sections, form);

  async function handleSubmit() {
    if (!ready || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await submitInterestForm({
        email: form.email,
        watched_orientation: form.watched_orientation,
        first_name: form.first_name,
        last_name: form.last_name,
        phone: form.phone,
        ...builderPayload(builder?.sections, form),
      });
      setDone(true);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <PublicShell eyebrow="Join Latter UP" title="Thank you!">
        <Section>
          <p className="text-sm text-brand-navy">
            We've received your interest form. Our admissions team will review
            your information and email you a link to schedule your welcome
            meeting with a board member, along with your New Family Application.
          </p>
          <p className="text-sm text-brand-taupe">
            Questions? Email{" "}
            <a className="underline" href="mailto:admissions@latterup.org">
              admissions@latterup.org
            </a>
            .
          </p>
        </Section>
      </PublicShell>
    );
  }

  return (
    <PublicShell
      eyebrow="Join Latter UP"
      title="Latter UP Interest Form"
      intro={
        <p>
          If you're interested in joining, you're in the right place! Family
          enrollment for the upcoming year begins in early April. Share a bit
          about yourself and your family, and we'll use that information to
          connect with you when the time comes.
        </p>
      }
    >
      <Section title="Virtual Orientation">
        <Field id="email" label="Email" required>
          <TextInput
            id="email"
            type="email"
            value={form.email}
            onChange={set("email")}
            autoComplete="email"
          />
        </Field>

        <fieldset>
          <legend className="text-sm font-bold text-brand-navy">
            I have watched the Virtual Orientation.
            <span className="ml-1 text-brand-junior" aria-hidden="true">
              *
            </span>
          </legend>
          <LinkedText
            text={builder?.page_text?.orientation_text}
            className="mt-1 text-xs text-brand-taupe"
          />
          <div className="mt-2 flex gap-6">
            {[
              ["true", "Yes"],
              ["false", "No"],
            ].map(([value, label]) => (
              <label
                key={value}
                className="flex cursor-pointer items-center gap-2 text-sm text-brand-navy"
              >
                <input
                  type="radio"
                  name="watched"
                  checked={form.watched_orientation === value}
                  onChange={() => set("watched_orientation")(value)}
                  className="h-4 w-4 accent-brand-navy"
                />
                {label}
              </label>
            ))}
          </div>
          {form.watched_orientation === "false" && (
            <p
              role="alert"
              className="mt-2 text-sm font-semibold text-brand-navy"
            >
              Please watch the Virtual Orientation first, then come back to
              complete this form.
            </p>
          )}
        </fieldset>
      </Section>

      {form.watched_orientation === "true" && (
        <>
          <Section
            title="Basic Information"
            description="We would love to get a little information about the families that are joining us."
          >
            <Field id="first_name" label="First Name" required>
              <TextInput
                id="first_name"
                value={form.first_name}
                onChange={set("first_name")}
                autoComplete="given-name"
              />
            </Field>
            <Field id="last_name" label="Last Name" required>
              <TextInput
                id="last_name"
                value={form.last_name}
                onChange={set("last_name")}
                autoComplete="family-name"
              />
            </Field>
            <Field id="phone" label="Phone Number" required>
              <TextInput
                id="phone"
                type="tel"
                value={form.phone}
                onChange={set("phone")}
                autoComplete="tel"
              />
            </Field>
          </Section>

          <BuilderSections
            sections={builder?.sections}
            answers={form}
            onChange={(key, value) => setForm((f) => ({ ...f, [key]: value }))}
          />
          <LinkedText
            text={builder?.page_text?.closing_text}
            className="text-sm text-brand-taupe"
          />

          {error && (
            <p role="alert" className="text-sm font-semibold text-red-700">
              {error}
            </p>
          )}

          <button
            type="button"
            className="btn-primary"
            disabled={!ready || submitting}
            onClick={handleSubmit}
          >
            {submitting ? "Submitting…" : "Submit Interest Form"}
          </button>
        </>
      )}
    </PublicShell>
  );
}
