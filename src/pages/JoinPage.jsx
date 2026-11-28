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
} from "../data/publicAdmissions";

const REQUIRED = [
  "email",
  "first_name",
  "last_name",
  "phone",
  "location",
  "know_anyone",
  "heard_about",
  "youth_count",
  "junior_count",
  "interests",
  "contributions",
];

export default function JoinPage() {
  const [form, setForm] = useState({ watched_orientation: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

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
    REQUIRED.every((k) => String(form[k] ?? "").trim() !== "");

  async function handleSubmit() {
    if (!ready || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await submitInterestForm(form);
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
          <p className="mt-1 text-xs text-brand-taupe">
            Watch the{" "}
            <a
              href={orientationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand-navy underline"
            >
              Virtual Orientation
            </a>{" "}
            and review our{" "}
            <a
              href={infographicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand-navy underline"
            >
              Family Interest Information
            </a>
            . Together they'll help as you navigate this journey.
          </p>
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
            <Field id="location" label="Where is your family located?" required>
              <TextInput
                id="location"
                value={form.location}
                onChange={set("location")}
              />
            </Field>
            <Field
              id="know_anyone"
              label="Do you know anyone from Latter UP?"
              required
            >
              <TextInput
                id="know_anyone"
                value={form.know_anyone}
                onChange={set("know_anyone")}
              />
            </Field>
            <Field id="heard_about" label="How did you hear about us?" required>
              <TextInput
                id="heard_about"
                value={form.heard_about}
                onChange={set("heard_about")}
              />
            </Field>
          </Section>

          <Section title="About You">
            <Field
              id="youth_count"
              label="How many children would you be interested in having participate in our Middle & High School Age Group?"
              required
            >
              <TextInput
                id="youth_count"
                type="number"
                min="0"
                value={form.youth_count}
                onChange={set("youth_count")}
              />
            </Field>
            <Field
              id="junior_count"
              label="How many children would you be interested in participating in our elementary-age group?"
              required
            >
              <TextInput
                id="junior_count"
                type="number"
                min="0"
                value={form.junior_count}
                onChange={set("junior_count")}
              />
            </Field>
            <Field
              id="interests"
              label="What specifically interests you about Latter UP?"
              required
            >
              <TextArea
                id="interests"
                value={form.interests}
                onChange={set("interests")}
              />
            </Field>
          </Section>

          <Section title="Contributions">
            <Field
              id="contributions"
              label="Family Contributions"
              required
              help={
                <>
                  To join the group, we invite each family to contribute in
                  meaningful ways. What unique talents or skills do you have
                  that could help support Latter UP's mission? Take a look at
                  our{" "}
                  <a
                    href={contributionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-brand-navy underline"
                  >
                    contribution opportunities
                  </a>
                  . Are there any you'd be excited to assist with?
                </>
              }
            >
              <TextArea
                id="contributions"
                value={form.contributions}
                onChange={set("contributions")}
              />
            </Field>
            <Field
              id="questions"
              label="Are there specific questions about Latter UP that we can answer for you?"
              help="We will keep these questions to address specifically at the open house you attend."
            >
              <TextArea
                id="questions"
                value={form.questions}
                onChange={set("questions")}
                rows={3}
              />
            </Field>
          </Section>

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
