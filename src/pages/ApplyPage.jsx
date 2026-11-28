import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PublicShell, Section, Field, TextInput, TextArea, HelpList } from "../components/public/FormFields";
import { getApplicationPrefill, submitNewFamilyApplication } from "../data/publicAdmissions";

const EXPECTATIONS = ["Core Classes", "Elective Classes", "Enrichment Opportunities", "Social Experiences", "Other"];

const REQUIRED = [
  "email", "first_name", "last_name", "phone", "city", "state", "country", "family_bio",
  "affiliation", "homeschool", "previous_experience", "other_experience", "needs",
];

export default function ApplyPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [form, setForm] = useState({ country: "United States", expectations: [] });
  const [interestNote, setInterestNote] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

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
  const toggleExpectation = (option) =>
    setForm((f) => ({
      ...f,
      expectations: f.expectations.includes(option)
        ? f.expectations.filter((e) => e !== option)
        : [...f.expectations, option],
    }));

  const ready =
    REQUIRED.every((k) => String(form[k] ?? "").trim() !== "") &&
    form.statement_of_faith_ack === "true" &&
    form.cooperative_ack === "true" &&
    form.expectations.length > 0;

  async function handleSubmit() {
    if (!ready || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await submitNewFamilyApplication(form, token);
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
      <PublicShell eyebrow="New Family Application" title="Application received">
        <Section>
          <p className="text-sm text-brand-navy">
            Thank you! We've received your New Family Application. We look forward to meeting with you.
          </p>
          <p className="text-sm text-brand-taupe">
            Need to make a change? You can resubmit this form until our team begins reviewing it,
            or email <a className="underline" href="mailto:admissions@latterup.org">admissions@latterup.org</a>.
          </p>
        </Section>
      </PublicShell>
    );
  }

  const ack = (key, label, text) => (
    <fieldset>
      <legend className="text-sm font-bold text-brand-navy">
        {label}<span className="ml-1 text-brand-junior" aria-hidden="true">*</span>
      </legend>
      <p className="mt-1 text-xs text-brand-taupe">{text}</p>
      <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm text-brand-navy">
        <input type="checkbox" checked={form[key] === "true"}
          onChange={(e) => set(key)(e.target.checked ? "true" : "")} className="h-4 w-4 accent-brand-navy" />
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
            We're excited to get to know you before your meeting with a board member! To help us
            prepare and make the most of our time together, we ask that you complete this form in advance.
          </p>
          <p className="font-semibold text-brand-navy">
            Given the high demand on our volunteer team during the enrollment process, this form is
            required. If it is not submitted at least 24 hours before your scheduled meeting, the
            meeting will be canceled.
          </p>
        </>
      }
    >
      <Section title="Contact Information">
        <Field id="email" label="Email" required>
          <TextInput id="email" type="email" value={form.email} onChange={set("email")} autoComplete="email" />
        </Field>
        <Field id="first_name" label="First Name" required help="This should be your preferred name (even if it is not necessarily your first).">
          <TextInput id="first_name" value={form.first_name} onChange={set("first_name")} autoComplete="given-name" />
        </Field>
        <Field id="last_name" label="Last Name" required>
          <TextInput id="last_name" value={form.last_name} onChange={set("last_name")} autoComplete="family-name" />
        </Field>
        <Field id="phone" label="Phone Number" required>
          <TextInput id="phone" type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" />
        </Field>
        <Field id="street" label="Street Address">
          <TextInput id="street" value={form.street} onChange={set("street")} autoComplete="street-address" />
        </Field>
        <Field id="city" label="City" required>
          <TextInput id="city" value={form.city} onChange={set("city")} autoComplete="address-level2" />
        </Field>
        <Field id="state" label="State/Province" required>
          <TextInput id="state" value={form.state} onChange={set("state")} autoComplete="address-level1" />
        </Field>
        <Field id="country" label="Country" required>
          <TextInput id="country" value={form.country} onChange={set("country")} autoComplete="country-name" />
        </Field>
        <Field id="referral" label="Referral" help="If a current Latter UP member referred you, please list them below.">
          <TextInput id="referral" value={form.referral} onChange={set("referral")} />
        </Field>
      </Section>

      <Section
        title="Family Mini Bio"
        description="Tell us a little bit about your family. Please do not include information that you feel is particularly private in this section. We will use this to create a simple bio to introduce your family to the group. The questions are not meant to all be answered, but to help stimulate ideas."
      >
        <Field id="family_bio" label="Family Bio" required help={
          <HelpList items={[
            "How many children are in your family?",
            "What are the ages/stages/hobbies of your family?",
            "Where are you originally from? How many times have you moved?",
            "What are some favorite activities you enjoy doing together as a family?",
            "How did you meet your spouse?",
            "What are some favorite family traditions?",
          ]} />
        }>
          <TextArea id="family_bio" value={form.family_bio} onChange={set("family_bio")} rows={6} />
        </Field>
        <Field id="affiliation" label="Affiliation" required help={
          <>
            <p>We would love to know your connections and experience within The Church of Jesus Christ of Latter-day Saints.</p>
            <HelpList items={[
              "Are you a member of the church? If so, are you a convert or do you have pioneer heritage?",
              "If you are not a member, what is your experience and connection to the church?",
              "Have family members served missions, if so, where?",
              "If you are not a member, do you know anyone who has served a mission?",
              "What has been the hardest or most fun church calling (or assignment) you have received?",
              "Has there been a stake or ward that you have loved?",
              "Can you tell us about a favorite church activity that you participated in?",
              "Have you lived in a small branch or do you find yourself in big wards?",
              "What capacity, if any, do you serve in your local church?",
            ]} />
          </>
        }>
          <TextArea id="affiliation" value={form.affiliation} onChange={set("affiliation")} rows={6} />
        </Field>
        <Field id="homeschool" label="Homeschool" required help={
          <>
            <p>We would love to know about your Homeschool Journey.</p>
            <HelpList items={[
              "How many years have you been homeschooling?",
              "Why did you decide to homeschool?",
              "What other homeschool co-ops, activity groups, or affiliations is your family involved with?",
              "What is a favorite curriculum you are currently using?",
              "What has been a homeschool aha moment?",
              "Have you graduated any homeschooling children?",
              "Is there a particular homeschool methodology that really works well in your family?",
            ]} />
          </>
        }>
          <TextArea id="homeschool" value={form.homeschool} onChange={set("homeschool")} rows={6} />
        </Field>
        {ack("statement_of_faith_ack", "Statement of Faith Acknowledgement",
          "I understand that this group is set up to support Latter-day Saint Families in their homeschool journey. While we welcome all friends from a variety of faiths and traditions, we base our standards and expectations on those set forth by The Church of Jesus Christ of Latter-day Saints and can be found at churchofjesuschrist.org.")}
      </Section>

      <Section
        title="Contribution & Abilities"
        description="This is a contributing, primarily teaching co-op. As such, we want to find out a little more about possible contributions. This will not be shared with the group."
      >
        {interestNote && (
          <div className="rounded-lg bg-brand-sand/10 p-3 text-xs text-brand-taupe">
            <p className="font-bold text-brand-navy">On your interest form, you shared:</p>
            <p className="mt-1 whitespace-pre-wrap">{interestNote}</p>
          </div>
        )}
        <Field id="previous_experience" label="Previous Experience" required help={
          <HelpList items={[
            "Have you taught in a co-op before?",
            "Have you ever run a co-op or been on a board? In what capacity?",
            "What classes did you teach?",
            "Have you taught a long-term class in any other capacity? Which ones?",
            "Are there curriculums/studies that you have done in your family that you feel really familiar with?",
            "Do you have a Degree/Expertise in a particular field of study?",
          ]} />
        }>
          <TextArea id="previous_experience" value={form.previous_experience} onChange={set("previous_experience")} rows={6} />
        </Field>
        <Field id="other_experience" label="Other Experience" required help={
          <>
            <p>We often have parent workshops and live events. We also welcome relatives (spouses, grandparents, aunts/uncles) to get in on the Latter UP fun.</p>
            <HelpList items={[
              "Do you or a family member have expertise that you feel parents might be interested in learning?",
              "Do you have family members with expertise that could create a flipped class or run a class within Latter UP? (A flipped class means they do the \"videos\" or materials for kids to review during the week, and someone else runs the class, doing review and application activities.)",
              "Do you have contacts/resources for regional live events?",
              "Do you have connections with speakers with expertise in an area Latter UP participants might be interested in?",
            ]} />
          </>
        }>
          <TextArea id="other_experience" value={form.other_experience} onChange={set("other_experience")} rows={6} />
        </Field>
        {ack("cooperative_ack", "Collaborative/Cooperative",
          "I understand that in order to keep fees low and the program robust, Latter UP requires each family to find ways to assist throughout the homeschool year.")}
      </Section>

      <Section
        title="Support/Connection"
        description="We want to know how best to support our Latter UP families. In this section, we want to find out what YOU are looking for to make this the best experience for you."
      >
        <Field id="needs" label="Needs" required help={
          <HelpList items={[
            "What are you looking for in a primarily Latter-day Saint Homeschool Co-op?",
            "Why is a virtual co-op attractive to your family?",
            "What types of classes would you like to see?",
            "What support would you be interested in as a parent?",
          ]} />
        }>
          <TextArea id="needs" value={form.needs} onChange={set("needs")} rows={5} />
        </Field>

        <fieldset>
          <legend className="text-sm font-bold text-brand-navy">
            Expectations<span className="ml-1 text-brand-junior" aria-hidden="true">*</span>
          </legend>
          <div className="mt-1 text-xs text-brand-taupe">
            <p>How do you anticipate Latter UP fitting into your homeschool education? Please check all that apply.</p>
            <HelpList items={[
              "Core Classes: predominantly requiring multiple days of homework outside of class and would be included on a transcript (Math, Science, History, Literature/English, etc.).",
              "Electives: may still be included on a transcript but more to supplement non-core subjects in your homeschool (Art).",
              "Enrichment: may include Student Clubs, Student Leadership experiences, Activities, and classes that may not be included on a transcript (Chess, Gospel-Based Studies, etc.).",
              "Social: may include live meetups, Camps, Regional Events, or ongoing connection with other parents and students.",
            ]} />
          </div>
          <div className="mt-2 space-y-1.5">
            {EXPECTATIONS.map((option) => (
              <label key={option} className="flex cursor-pointer items-center gap-2 text-sm text-brand-navy">
                <input type="checkbox" checked={form.expectations.includes(option)}
                  onChange={() => toggleExpectation(option)} className="h-4 w-4 accent-brand-navy" />
                {option}
              </label>
            ))}
          </div>
        </fieldset>
      </Section>

      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}

      <button type="button" className="btn-primary" disabled={!ready || submitting} onClick={handleSubmit}>
        {submitting ? "Submitting…" : "Submit Application"}
      </button>
    </PublicShell>
  );
}