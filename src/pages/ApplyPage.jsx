import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  PublicShell,
  Section,
  Field,
  TextInput,
} from "../components/public/FormFields";
import {
  getApplicationPrefill,
  submitNewFamilyApplication,
  getAdmissionsForm,
} from "../data/publicAdmissions";
import BuilderSections, {
  builderComplete,
  builderPayload,
} from "../components/forms/BuilderSections";

const REQUIRED = [
  "email",
  "first_name",
  "last_name",
  "phone",
  "city",
  "state",
  "country",
];

export default function ApplyPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [form, setForm] = useState({ country: "United States" });
  const [interestNote, setInterestNote] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const [builder, setBuilder] = useState(null);
  useEffect(() => {
    getAdmissionsForm("admissions_application").then(setBuilder);
  }, []);

  useEffect(() => {
    getApplicationPrefill(token).then((p) => {
      if (!p) return;
      setForm((f) => ({
        ...f,
        email: p.email ?? f.email,
        first_name: p.first_name ?? f.first_name,
        last_name: p.last_name ?? f.last_name,
        phone: p.phone ?? f.phone,
        referral: p.know_anyone ?? f.referral,
        needs: p.interests ?? f.needs,
      }));
      setInterestNote(p.contributions || null);
    });
  }, [token]);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const ready =
    REQUIRED.every((k) => String(form[k] ?? "").trim() !== "") &&
    form.statement_of_faith_ack === "true" &&
    form.cooperative_ack === "true" &&
    builderComplete(builder?.sections, form);

  async function handleSubmit() {
    if (!ready || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await submitNewFamilyApplication(
        {
          email: form.email,
          first_name: form.first_name,
          last_name: form.last_name,
          phone: form.phone,
          street: form.street,
          city: form.city,
          state: form.state,
          country: form.country,
          referral: form.referral,
          statement_of_faith_ack: form.statement_of_faith_ack,
          cooperative_ack: form.cooperative_ack,
          ...builderPayload(builder?.sections, form),
        },
        token,
      );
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
      <PublicShell
        eyebrow="New Family Application"
        title="Application received"
      >
        <Section>
          <p className="text-sm text-brand-navy">
            Thank you! We've received your New Family Application. We look
            forward to meeting with you.
          </p>
          <p className="text-sm text-brand-taupe">
            Need to make a change? You can resubmit this form until our team
            begins reviewing it, or email{" "}
            <a className="underline" href="mailto:admissions@latterup.org">
              admissions@latterup.org
            </a>
            .
          </p>
        </Section>
      </PublicShell>
    );
  }

  const ack = (key, label, text) => (
    <fieldset>
      <legend className="text-sm font-bold text-brand-navy">
        {label}
        <span className="ml-1 text-brand-junior" aria-hidden="true">
          *
        </span>
      </legend>
      <p className="mt-1 text-xs text-brand-taupe">{text}</p>
      <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm text-brand-navy">
        <input
          type="checkbox"
          checked={form[key] === "true"}
          onChange={(e) => set(key)(e.target.checked ? "true" : "")}
          className="h-4 w-4 accent-brand-navy"
        />
        I understand.
      </label>
    </fieldset>
  );

  return (
    <PublicShell
      eyebrow="Join Latter UP"
      title="Application – New Family"
      intro={
        <>
          <p>
            We're excited to get to know you before your meeting with a board
            member! To help us prepare and make the most of our time together,
            we ask that you complete this form in advance.
          </p>
          <p className="font-semibold text-brand-navy">
            Given the high demand on our volunteer team during the enrollment
            process, this form is required. If it is not submitted at least 24
            hours before your scheduled meeting, the meeting will be canceled.
          </p>
        </>
      }
    >
      <Section title="Contact Information">
        <Field id="email" label="Email" required>
          <TextInput
            id="email"
            type="email"
            value={form.email}
            onChange={set("email")}
            autoComplete="email"
          />
        </Field>
        <Field
          id="first_name"
          label="First Name"
          required
          help="This should be your preferred name (even if it is not necessarily your first)."
        >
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
        <Field id="street" label="Street Address">
          <TextInput
            id="street"
            value={form.street}
            onChange={set("street")}
            autoComplete="street-address"
          />
        </Field>
        <Field id="city" label="City" required>
          <TextInput
            id="city"
            value={form.city}
            onChange={set("city")}
            autoComplete="address-level2"
          />
        </Field>
        <Field id="state" label="State/Province" required>
          <TextInput
            id="state"
            value={form.state}
            onChange={set("state")}
            autoComplete="address-level1"
          />
        </Field>
        <Field id="country" label="Country" required>
          <TextInput
            id="country"
            value={form.country}
            onChange={set("country")}
            autoComplete="country-name"
          />
        </Field>
        <Field
          id="referral"
          label="Referral"
          help="If a current Latter UP member referred you, please list them below."
        >
          <TextInput
            id="referral"
            value={form.referral}
            onChange={set("referral")}
          />
        </Field>
      </Section>

      <BuilderSections
        sections={builder?.sections}
        answers={form}
        onChange={(key, value) => setForm((f) => ({ ...f, [key]: value }))}
      >
        {interestNote && (
          <div className="rounded-lg bg-brand-sand/10 p-3 text-xs text-brand-taupe">
            <p className="font-bold text-brand-navy">
              On your interest form, you shared:
            </p>
            <p className="mt-1 whitespace-pre-wrap">{interestNote}</p>
          </div>
        )}
      </BuilderSections>

      <Section title="Acknowledgments">
        {ack(
          "statement_of_faith_ack",
          "Statement of Faith Acknowledgement",
          "I understand that this group is set up to support Latter-day Saint Families in their homeschool journey. While we welcome all friends from a variety of faiths and traditions, we base our standards and expectations on those set forth by The Church of Jesus Christ of Latter-day Saints and can be found at churchofjesuschrist.org.",
        )}
        {ack(
          "cooperative_ack",
          "Collaborative/Cooperative",
          "I understand that in order to keep fees low and the program robust, Latter UP requires each family to find ways to assist throughout the homeschool year.",
        )}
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
        {submitting ? "Submitting…" : "Submit Application"}
      </button>
    </PublicShell>
  );
}
