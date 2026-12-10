import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import LoadingScreen from "../components/LoadingScreen";
import { useSearchParams } from "react-router-dom";

const SCHOOL_YEAR_NAME = "2026-2027";

function formatPhone(value) {
  if (!value) return "Not provided";

  const digits = String(value).replace(/\D/g, "");

  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }

  if (digits.length === 11 && digits.startsWith("1")) {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }

  return value;
}

function formatDate(value) {
  if (!value) return "Not provided";

  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function formatMemberType(value) {
  if (!value) return "Not classified";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function getStatusLabel(status) {
  switch (status) {
    case "complete":
      return "Complete";
    case "review_required":
      return "Review required";
    case "transition_required":
      return "Program transition required";
    case "classification_mismatch":
      return "Classification review required";
    case "dob_required":
      return "Birth date required";
    default:
      return "Pending";
  }
}

function StatusBadge({ status }) {
  let classes = "bg-sky-50 text-sky-700 ring-sky-200";

  if (status === "complete") {
    classes = "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }

  if (status === "dob_required" || status === "classification_mismatch") {
    classes = "bg-red-50 text-red-700 ring-red-200";
  }

  if (status === "transition_required") {
    classes = "bg-amber-50 text-amber-700 ring-amber-200";
  }

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${classes}`}
    >
      {getStatusLabel(status)}
    </span>
  );
}

function Avatar({ photoUrl, name, size = 56 }) {
  const [failed, setFailed] = useState(false);
  const initials = (name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  if (photoUrl && !failed) {
    return (
      <img
        src={photoUrl}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        style={{ width: size, height: size }}
        className="shrink-0 rounded-full object-cover ring-2 ring-white shadow-sm"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full bg-brand-sky/30 text-lg font-extrabold text-brand-navy"
    >
      {initials}
    </span>
  );
}

function PersonHeader({
  photoUrl,
  name,
  detail,
  status,
  expanded,
  onToggle,
  actionLabel,
  actionPrimary,
}) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar photoUrl={photoUrl} name={name} />
      <div className="min-w-0 flex-1">
        <h3 className="text-xl font-extrabold text-brand-navy">{name}</h3>
        <p className="mt-0.5 text-sm text-brand-taupe">{detail}</p>
      </div>
      <StatusBadge status={status} />
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className={actionPrimary && !expanded ? "btn-primary" : "btn-secondary"}
      >
        {expanded ? "Close" : actionLabel}
      </button>
    </div>
  );
}

function SectionCard({ title, description, children }) {
  return (
    <section className="rounded-xl border border-brand-sand/40 bg-white shadow-sm">
      <div className="border-b border-brand-sand/30 px-5 py-4">
        <h2 className="text-lg font-bold text-brand-navy">{title}</h2>

        {description ? (
          <p className="mt-1 text-sm text-brand-taupe">{description}</p>
        ) : null}
      </div>

      <div className="p-5">{children}</div>
    </section>
  );
}

function Field({ label, children, helpText }) {
  return (
    <label className="block">
      <span className="text-sm font-bold text-brand-navy">{label}</span>

      <div className="mt-1.5">{children}</div>

      {helpText ? (
        <p className="mt-1 text-xs text-brand-taupe">{helpText}</p>
      ) : null}
    </label>
  );
}

const inputClass =
  "focus-ring w-full rounded-lg border border-brand-sand/60 bg-white px-3 py-2.5 text-sm text-brand-navy outline-none transition placeholder:text-brand-taupe/50 focus:border-brand-sky";

const readOnlyClass =
  "w-full rounded-lg border border-brand-sand/30 bg-stone-50 px-3 py-2.5 text-sm text-brand-taupe";

function StudentEditor({ child, onSaved, schoolYearId, enrollmentOpen }) {
  const [form, setForm] = useState({
    preferred_name: child.preferred_name ?? "",
    birth_date: child.birth_date ?? "",
    use_family_address: child.use_family_address !== false,
    street_address: child.custom_address?.street_address ?? "",
    address_line_2: child.custom_address?.address_line_2 ?? "",
    city: child.custom_address?.city ?? "",
    state: child.custom_address?.state ?? "",
    postal_code: child.custom_address?.postal_code ?? "",
  });

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const needsConfirm = !child.annual_review?.review_complete && enrollmentOpen;
  const [expanded, setExpanded] = useState(
    !child.annual_review?.review_complete,
  );

  const recommendedType =
    child.system_recommended_member_type || child.current_member_type;

  async function saveStudent(event) {
    event.preventDefault();

    setSaving(true);
    setMessage(null);

    const { error } = await supabase.rpc("update_managed_student_profile", {
      p_student_person_id: child.person_id,
      p_preferred_name: form.preferred_name || null,
      p_birth_date: form.birth_date || null,
      p_use_family_address: form.use_family_address,

      p_street_address: form.use_family_address ? null : form.street_address,

      p_address_line_2: form.use_family_address
        ? null
        : form.address_line_2 || null,

      p_city: form.use_family_address ? null : form.city,

      p_state: form.use_family_address ? null : form.state,

      p_postal_code: form.use_family_address ? null : form.postal_code,
    });

    if (error) {
      setMessage({
        type: "error",
        text: error.message,
      });

      setSaving(false);
      return;
    }

    const needsConfirmation = !child.annual_review?.review_complete;

    if (needsConfirmation && enrollmentOpen) {
      const { error: confirmError } = await supabase.rpc(
        "complete_annual_profile_review",
        {
          p_person_id: child.person_id,
          p_school_year_id: schoolYearId,
          p_confirmed_member_type: null,
          p_notes: null,
        },
      );

      if (confirmError) {
        setMessage({
          type: "error",
          text: `${child.first_name}'s changes were saved, but annual confirmation failed: ${confirmError.message}`,
        });

        await onSaved();
        setSaving(false);
        return;
      }
    }

    setMessage({
      type: "success",
      text:
        needsConfirmation && enrollmentOpen
          ? `${child.first_name}'s information has been confirmed.`
          : `${child.first_name}'s changes have been saved.`,
    });

    await onSaved();
    setSaving(false);
  }

  return (
    <form onSubmit={saveStudent}>
      <PersonHeader
        photoUrl={child.photo_url}
        name={
          child.preferred_name
            ? `${child.preferred_name} ${child.last_name}`
            : `${child.first_name} ${child.last_name}`
        }
        detail={[
          formatMemberType(
            child.system_recommended_member_type || child.current_member_type,
          ),
          child.workspace_email,
        ]
          .filter(Boolean)
          .join(" · ")}
        status={child.annual_review?.action_status}
        expanded={expanded}
        onToggle={() => setExpanded((open) => !open)}
        actionLabel={needsConfirm ? "Review & Confirm" : "Edit"}
        actionPrimary={needsConfirm}
      />

      {!expanded && (
        <p className="mt-2 text-sm text-brand-taupe sm:pl-[72px]">
          {[
            child.birth_date
              ? `Born ${formatDate(child.birth_date)}`
              : "Birth date not provided",
            child.use_family_address !== false
              ? "Uses family address"
              : [child.custom_address?.city, child.custom_address?.state]
                  .filter(Boolean)
                  .join(", ") || "Own address",
          ].join(" · ")}
        </p>
      )}

      {expanded && (
        <div className="mt-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="First name">
              <div className={readOnlyClass}>{child.first_name}</div>
            </Field>

            <Field label="Last name">
              <div className={readOnlyClass}>{child.last_name}</div>
            </Field>

            <Field label="Preferred name">
              <input
                className={inputClass}
                value={form.preferred_name}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    preferred_name: event.target.value,
                  }))
                }
              />
            </Field>

            <Field label="Latter UP email">
              <div className={readOnlyClass}>
                {child.workspace_email || "Not provided"}
              </div>
            </Field>

            <Field
              label="Birth date"
              helpText="Used to determine the student's program for this school year."
            >
              <input
                type="date"
                className={inputClass}
                value={form.birth_date}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    birth_date: event.target.value,
                  }))
                }
                required
              />
            </Field>

            <Field
              label="Program"
              helpText="Calculated automatically from birth date."
            >
              <div className={readOnlyClass}>
                {formatMemberType(recommendedType)}
              </div>
            </Field>
          </div>

          <div className="mt-6 border-t border-brand-sand/30 pt-5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={form.use_family_address}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    use_family_address: event.target.checked,
                  }))
                }
                className="mt-1 h-4 w-4 rounded border-brand-sand text-brand-navy"
              />

              <span>
                <span className="block text-sm font-bold text-brand-navy">
                  Use family address
                </span>

                <span className="mt-0.5 block text-xs text-brand-taupe">
                  Turn this off only if this student has a different address.
                </span>
              </span>
            </label>

            {!form.use_family_address ? (
              <div className="mt-4 rounded-xl border border-brand-sand/40 bg-stone-50 p-4">
                <p className="mb-4 text-sm font-bold text-brand-navy">
                  {child.first_name}&apos;s address
                </p>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <Field label="Street address">
                      <input
                        className={inputClass}
                        value={form.street_address}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            street_address: event.target.value,
                          }))
                        }
                        required
                      />
                    </Field>
                  </div>

                  <div className="md:col-span-2">
                    <Field label="Address line 2" helpText="Optional">
                      <input
                        className={inputClass}
                        value={form.address_line_2}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            address_line_2: event.target.value,
                          }))
                        }
                      />
                    </Field>
                  </div>

                  <Field label="City">
                    <input
                      className={inputClass}
                      value={form.city}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          city: event.target.value,
                        }))
                      }
                      required
                    />
                  </Field>

                  <div className="grid grid-cols-[120px_1fr] gap-3">
                    <Field label="State">
                      <input
                        className={inputClass}
                        value={form.state}
                        maxLength={2}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            state: event.target.value.toUpperCase(),
                          }))
                        }
                        required
                      />
                    </Field>

                    <Field label="ZIP code">
                      <input
                        className={inputClass}
                        value={form.postal_code}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            postal_code: event.target.value,
                          }))
                        }
                        required
                      />
                    </Field>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className={
                !child.annual_review?.review_complete && enrollmentOpen
                  ? "btn-primary"
                  : "btn-secondary"
              }
            >
              {saving
                ? "Saving…"
                : !child.annual_review?.review_complete && enrollmentOpen
                  ? `Confirm ${child.first_name}'s Information`
                  : "Save Changes"}
            </button>

            {message ? (
              <p
                className={
                  message.type === "error"
                    ? "text-sm font-semibold text-red-700"
                    : "text-sm font-semibold text-emerald-700"
                }
              >
                {message.text}
              </p>
            ) : null}
          </div>
        </div>
      )}
    </form>
  );
}

function AddFamilyMemberSection({ householdId, enrollmentOpen }) {
  const [requests, setRequests] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ relationship: "child" });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const loadRequests = useCallback(async () => {
    const { data } = await supabase.rpc("get_my_household_member_requests", {
      p_household_id: householdId,
    });
    setRequests((data ?? []).filter((r) => r.status !== "approved"));
  }, [householdId]);

  useEffect(() => {
    if (householdId) loadRequests();
  }, [householdId, loadRequests]);

  const set = (key) => (event) =>
    setForm((f) => ({ ...f, [key]: event.target.value }));
  const isChild = form.relationship === "child";
  const ready =
    (form.first_name ?? "").trim() &&
    (form.last_name ?? "").trim() &&
    (!isChild || form.birth_date);

  async function addMember(event) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    const { data, error } = await supabase.rpc("add_my_household_member", {
      p_household_id: householdId,
      p_relationship: form.relationship,
      p_first_name: form.first_name,
      p_last_name: form.last_name,
      p_preferred_name: form.preferred_name || null,
      p_birth_date: isChild ? form.birth_date : null,
      p_personal_email: isChild ? null : form.personal_email || null,
      p_birthday_month:
        isChild || !form.birthday_month ? null : Number(form.birthday_month),
      p_birthday_day:
        isChild || !form.birthday_day ? null : Number(form.birthday_day),
    });
    if (error) {
      setMessage({ type: "error", text: error.message });
    } else {
      setMessage({
        type: "success",
        text: `${form.first_name} was added and is waiting for admin review. Suggested Latter UP email: ${data.requested_google_email}`,
      });
      setForm({ relationship: form.relationship });
      setOpen(false);
      await loadRequests();
    }
    setSaving(false);
  }

  if (!enrollmentOpen && requests.length === 0) return null;

  return (
    <SectionCard
      title="Add a Family Member"
      description="Add a parent/guardian or child who isn't listed yet. New family members are reviewed by an admin before they become active, and each receives a Latter UP Google account."
    >
      {requests.length > 0 && (
        <ul className="mb-5 divide-y divide-brand-sand/30 rounded-lg border border-brand-sand/40">
          {requests.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
            >
              <span>
                <span className="font-bold text-brand-navy">{r.name}</span>
                <span className="text-brand-taupe">
                  {" "}
                  ·{" "}
                  {r.relationship === "child"
                    ? formatMemberType(r.member_type)
                    : "Parent/guardian"}{" "}
                  · {r.requested_google_email}
                </span>
              </span>
              <span className="text-xs font-bold text-brand-taupe">
                {r.status === "pending"
                  ? "Waiting for admin review"
                  : r.status === "approved"
                    ? "Approved"
                    : "Not approved"}
              </span>
            </li>
          ))}
        </ul>
      )}

      {enrollmentOpen && !open && (
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setOpen(true)}
        >
          + Add Family Member
        </button>
      )}

      {enrollmentOpen && open && (
        <form onSubmit={addMember} className="space-y-4">
          <fieldset>
            <legend className="text-sm font-bold text-brand-navy">
              This person is a
            </legend>
            <div className="mt-2 flex gap-6">
              {[
                ["child", "Child"],
                ["parent_guardian", "Parent or guardian"],
              ].map(([value, label]) => (
                <label
                  key={value}
                  className="flex cursor-pointer items-center gap-2 text-sm text-brand-navy"
                >
                  <input
                    type="radio"
                    name="relationship"
                    checked={form.relationship === value}
                    onChange={() =>
                      setForm((f) => ({ ...f, relationship: value }))
                    }
                    className="h-4 w-4 accent-brand-navy"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="First name">
              <input
                className={inputClass}
                value={form.first_name ?? ""}
                onChange={set("first_name")}
                required
              />
            </Field>
            <Field label="Last name">
              <input
                className={inputClass}
                value={form.last_name ?? ""}
                onChange={set("last_name")}
                required
              />
            </Field>
            <Field label="Preferred name" helpText="Optional">
              <input
                className={inputClass}
                value={form.preferred_name ?? ""}
                onChange={set("preferred_name")}
              />
            </Field>
            {isChild ? (
              <Field
                label="Birth date"
                helpText="Junior or Youth is set automatically from the birth date."
              >
                <input
                  type="date"
                  className={inputClass}
                  value={form.birth_date ?? ""}
                  onChange={set("birth_date")}
                  required
                />
              </Field>
            ) : (
              <>
                <Field
                  label="Personal email"
                  helpText="Optional. They'll also receive a Latter UP email."
                >
                  <input
                    type="email"
                    className={inputClass}
                    value={form.personal_email ?? ""}
                    onChange={set("personal_email")}
                  />
                </Field>
                <Field
                  label="Birthday month"
                  helpText="Optional; year is not collected"
                >
                  <select
                    className={inputClass}
                    value={form.birthday_month ?? ""}
                    onChange={set("birthday_month")}
                  >
                    <option value="">Month</option>
                    {[
                      "January",
                      "February",
                      "March",
                      "April",
                      "May",
                      "June",
                      "July",
                      "August",
                      "September",
                      "October",
                      "November",
                      "December",
                    ].map((m, i) => (
                      <option key={m} value={i + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Birthday day">
                  <input
                    type="number"
                    min="1"
                    max="31"
                    className={inputClass}
                    value={form.birthday_day ?? ""}
                    onChange={set("birthday_day")}
                    placeholder="Day"
                  />
                </Field>
              </>
            )}
          </div>

          <p className="text-xs text-brand-taupe">
            {isChild
              ? "Children use their Latter UP email (firstnamelastname@latterup.org)."
              : "Parents and guardians can manage the household once approved."}
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              className="btn-primary"
              disabled={!ready || saving}
            >
              {saving ? "Adding…" : "Add Family Member"}
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={saving}
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {message && (
        <p
          className={`mt-4 text-sm font-semibold ${message.type === "error" ? "text-red-700" : "text-emerald-700"}`}
        >
          {message.text}
        </p>
      )}
    </SectionCard>
  );
}

export default function AnnualProfileReviewPage() {
  const { isDevPreview } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedSchoolYear = searchParams.get("schoolYear");
  const selectedSchoolYear = requestedSchoolYear || SCHOOL_YEAR_NAME;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [schoolYearId, setSchoolYearId] = useState(null);
  const [enrollmentOpen, setEnrollmentOpen] = useState(false);
  const [reviewData, setReviewData] = useState(null);
  const [validation, setValidation] = useState(null);
  const [adultExpanded, setAdultExpanded] = useState(false);

  const [householdForm, setHouseholdForm] = useState({
    street_address: "",
    address_line_2: "",
    city: "",
    state: "",
    postal_code: "",
  });

  const [adultForm, setAdultForm] = useState({
    preferred_name: "",
    birthday_month: "",
    birthday_day: "",
    personal_email: "",
    personal_phone: "",
  });

  const [savingHousehold, setSavingHousehold] = useState(false);
  const [savingAdult, setSavingAdult] = useState(false);

  const [householdMessage, setHouseholdMessage] = useState(null);
  const [adultMessage, setAdultMessage] = useState(null);

  const [confirmationChecked, setConfirmationChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState(null);

  const loadReview = useCallback(async () => {
    setLoading(true);
    setError(null);

    if (isDevPreview) {
      setError(
        "Annual profile editing is disabled in local preview mode. Sign in with a real member account to test database writes.",
      );
      setLoading(false);
      return;
    }

    const { data: years, error: yearError } = await supabase
      .from("school_years")
      .select("id, name")
      .eq("name", selectedSchoolYear)
      .limit(1);

    if (yearError) {
      setError(yearError.message);
      setLoading(false);
      return;
    }

    const schoolYear = years?.[0];

    if (!schoolYear) {
      setError(`School year ${SCHOOL_YEAR_NAME} was not found.`);
      setLoading(false);
      return;
    }

    setSchoolYearId(schoolYear.id);

    const [
      { data: profileData, error: profileError },
      { data: validationData, error: validationError },
    ] = await Promise.all([
      supabase.rpc("get_my_annual_profile_review", {
        p_school_year_id: schoolYear.id,
      }),

      supabase.rpc("check_my_household_annual_review", {
        p_school_year_id: schoolYear.id,
      }),
    ]);

    if (profileError) {
      setError(profileError.message);
      setLoading(false);
      return;
    }

    if (validationError) {
      setError(validationError.message);
      setLoading(false);
      return;
    }

    const { data: isOpen, error: enrollmentError } = await supabase.rpc(
      "is_membership_enrollment_open",
      {
        p_household_id: profileData.household.id,
        p_school_year_id: schoolYear.id,
      },
    );

    if (enrollmentError) {
      setError(enrollmentError.message);
      setLoading(false);
      return;
    }

    setEnrollmentOpen(isOpen === true);

    setReviewData(profileData);
    setValidation(validationData);

    const address = profileData?.household?.address ?? {};

    setHouseholdForm({
      street_address: address.street_address ?? "",
      address_line_2: address.address_line_2 ?? "",
      city: address.city ?? "",
      state: address.state ?? "",
      postal_code: address.postal_code ?? "",
    });

    const adult = profileData?.adult ?? {};

    setAdultForm({
      preferred_name: adult.preferred_name ?? "",
      birthday_month: adult.birthday_month ?? "",
      birthday_day: adult.birthday_day ?? "",
      personal_email: adult.personal_email ?? "",
      personal_phone: adult.personal_phone ?? "",
    });

    setLoading(false);
  }, [isDevPreview, selectedSchoolYear]);

  useEffect(() => {
    loadReview();
  }, [loadReview]);
  useEffect(() => {
    if (reviewData?.adult) {
      setAdultExpanded(!reviewData.adult.annual_review?.review_complete);
    }
    // Only when the page first loads this person, not after every save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewData?.adult?.person_id]);

  async function saveHousehold(event) {
    event.preventDefault();

    setSavingHousehold(true);
    setHouseholdMessage(null);

    const { error: saveError } = await supabase.rpc(
      "update_my_household_profile",
      {
        p_street_address: householdForm.street_address,
        p_address_line_2: householdForm.address_line_2 || null,
        p_city: householdForm.city,
        p_state: householdForm.state,
        p_postal_code: householdForm.postal_code,
      },
    );

    if (saveError) {
      setHouseholdMessage({
        type: "error",
        text: saveError.message,
      });

      setSavingHousehold(false);
      return;
    }

    setHouseholdMessage({
      type: "success",
      text: "Family address saved.",
    });

    await loadReview();

    setSavingHousehold(false);
  }

  async function saveAdult(event) {
    event.preventDefault();

    setSavingAdult(true);
    setAdultMessage(null);

    const month =
      adultForm.birthday_month === "" ? null : Number(adultForm.birthday_month);

    const day =
      adultForm.birthday_day === "" ? null : Number(adultForm.birthday_day);

    const { error: saveError } = await supabase.rpc("update_my_adult_profile", {
      p_preferred_name: adultForm.preferred_name || null,
      p_birthday_month: month,
      p_birthday_day: day,
      p_personal_email: adultForm.personal_email || null,
      p_personal_phone: adultForm.personal_phone || null,
    });

    if (saveError) {
      setAdultMessage({
        type: "error",
        text: saveError.message,
      });

      setSavingAdult(false);
      return;
    }

    const needsConfirmation =
      !reviewData?.adult?.annual_review?.review_complete;

    if (needsConfirmation && enrollmentOpen) {
      const { error: confirmError } = await supabase.rpc(
        "complete_annual_profile_review",
        {
          p_person_id: reviewData.adult.person_id,
          p_school_year_id: schoolYearId,
          p_confirmed_member_type: "adult",
          p_notes: null,
        },
      );

      if (confirmError) {
        setAdultMessage({
          type: "error",
          text: `Your changes were saved, but annual confirmation failed: ${confirmError.message}`,
        });

        await loadReview();
        setSavingAdult(false);
        return;
      }
    }

    setAdultMessage({
      type: "success",
      text:
        needsConfirmation && enrollmentOpen
          ? "Your information has been confirmed."
          : "Your changes have been saved.",
    });

    await loadReview();
    setSavingAdult(false);
  }

  async function submitAnnualReview() {
    if (!schoolYearId) return;

    setSubmitting(true);
    setSubmitMessage(null);

    // Re-check immediately before submission so we are not relying
    // on potentially stale validation data from the page load.
    const { data: validationData, error: validationError } = await supabase.rpc(
      "check_my_household_annual_review",
      {
        p_school_year_id: schoolYearId,
      },
    );

    if (validationError) {
      setSubmitMessage({
        type: "error",
        text: validationError.message,
      });

      setSubmitting(false);
      return;
    }

    setValidation(validationData);

    if (!validationData?.can_submit) {
      setSubmitMessage({
        type: "error",
        text: "Some required information still needs attention before you can submit.",
      });

      setSubmitting(false);
      return;
    }

    const { data: completionData, error: completionError } = await supabase.rpc(
      "complete_my_household_annual_review",
      {
        p_school_year_id: schoolYearId,
        p_notes: null,
      },
    );

    if (completionError) {
      setSubmitMessage({
        type: "error",
        text: completionError.message,
      });

      setSubmitting(false);
      return;
    }

    setSubmitMessage(null);

    setConfirmationChecked(false);

    await loadReview();

    console.log("Annual review completed:", completionData);

    setSubmitting(false);
  }

  if (loading) return <LoadingScreen />;

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">
        <h1 className="text-lg font-bold">Unable to load annual review</h1>
        <p className="mt-2 text-sm">{error}</p>
      </div>
    );
  }

  if (!reviewData) return null;

  const {
    household,
    adult,
    children = [],
    school_year: schoolYear,
  } = reviewData;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header>
        <p className="text-sm font-bold uppercase tracking-wide text-brand-junior">
          {schoolYear?.name || SCHOOL_YEAR_NAME}
        </p>

        <h1 className="brand-title mt-1 text-3xl text-brand-navy">
          Annual Profile Review
        </h1>

        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-brand-taupe">
          Review and update your family's information at any time. During annual
          membership enrollment, you'll also confirm each family member's
          information. Names and Latter UP email addresses are managed by the
          organization and cannot be changed here.
        </p>
      </header>

      <SectionCard
        title="Family Information"
        description="This address is used as the default family address."
      >
        <form onSubmit={saveHousehold}>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <Field label="Family">
                <div className={readOnlyClass}>
                  {household.family_name || "Not provided"}
                </div>
              </Field>
            </div>

            <div className="md:col-span-2">
              <Field label="Street address">
                <input
                  className={inputClass}
                  value={householdForm.street_address}
                  onChange={(event) =>
                    setHouseholdForm((current) => ({
                      ...current,
                      street_address: event.target.value,
                    }))
                  }
                  autoComplete="street-address"
                />
              </Field>
            </div>

            <div className="md:col-span-2">
              <Field label="Address line 2" helpText="Optional">
                <input
                  className={inputClass}
                  value={householdForm.address_line_2}
                  onChange={(event) =>
                    setHouseholdForm((current) => ({
                      ...current,
                      address_line_2: event.target.value,
                    }))
                  }
                />
              </Field>
            </div>

            <Field label="City">
              <input
                className={inputClass}
                value={householdForm.city}
                onChange={(event) =>
                  setHouseholdForm((current) => ({
                    ...current,
                    city: event.target.value,
                  }))
                }
                autoComplete="address-level2"
              />
            </Field>

            <div className="grid grid-cols-[120px_1fr] gap-3">
              <Field label="State">
                <input
                  className={inputClass}
                  value={householdForm.state}
                  maxLength={2}
                  onChange={(event) =>
                    setHouseholdForm((current) => ({
                      ...current,
                      state: event.target.value.toUpperCase(),
                    }))
                  }
                  autoComplete="address-level1"
                />
              </Field>

              <Field label="ZIP code">
                <input
                  className={inputClass}
                  value={householdForm.postal_code}
                  onChange={(event) =>
                    setHouseholdForm((current) => ({
                      ...current,
                      postal_code: event.target.value,
                    }))
                  }
                  autoComplete="postal-code"
                />
              </Field>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={savingHousehold}
              className="btn-secondary"
            >
              {savingHousehold ? "Saving…" : "Save family address"}
            </button>

            {householdMessage ? (
              <p
                className={
                  householdMessage.type === "error"
                    ? "text-sm font-semibold text-red-700"
                    : "text-sm font-semibold text-emerald-700"
                }
              >
                {householdMessage.text}
              </p>
            ) : null}
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title="Your Profile"
        description="Review your personal contact information."
      >
        <PersonHeader
          photoUrl={adult.photo_url}
          name={
            adult.preferred_name
              ? `${adult.preferred_name} ${adult.last_name}`
              : `${adult.first_name} ${adult.last_name}`
          }
          detail={adult.workspace_email || "No Latter UP email"}
          status={adult.annual_review?.action_status}
          expanded={adultExpanded}
          onToggle={() => setAdultExpanded((open) => !open)}
          actionLabel={
            !adult.annual_review?.review_complete && enrollmentOpen
              ? "Review & Confirm"
              : "Edit"
          }
          actionPrimary={
            !adult.annual_review?.review_complete && enrollmentOpen
          }
        />

        {!adultExpanded && (
          <p className="mt-2 text-sm text-brand-taupe sm:pl-[72px]">
            {[
              adult.personal_phone ? formatPhone(adult.personal_phone) : null,
              adult.personal_email || null,
              adult.birthday_month && adult.birthday_day
                ? `Birthday ${new Date(2000, adult.birthday_month - 1, adult.birthday_day).toLocaleDateString("en-US", { month: "long", day: "numeric" })}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ") || "No contact details added yet"}
          </p>
        )}

        {adultExpanded && (
          <form onSubmit={saveAdult}>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <Field label="First name">
                <div className={readOnlyClass}>{adult.first_name}</div>
              </Field>

              <Field label="Last name">
                <div className={readOnlyClass}>{adult.last_name}</div>
              </Field>

              <Field label="Preferred name">
                <input
                  className={inputClass}
                  value={adultForm.preferred_name}
                  onChange={(event) =>
                    setAdultForm((current) => ({
                      ...current,
                      preferred_name: event.target.value,
                    }))
                  }
                  autoComplete="nickname"
                />
              </Field>

              <Field label="Latter UP email">
                <div className={readOnlyClass}>
                  {adult.workspace_email || "Not provided"}
                </div>
              </Field>

              <Field label="Personal email" helpText="Optional">
                <input
                  type="email"
                  className={inputClass}
                  value={adultForm.personal_email}
                  onChange={(event) =>
                    setAdultForm((current) => ({
                      ...current,
                      personal_email: event.target.value,
                    }))
                  }
                  autoComplete="email"
                />
              </Field>

              <Field label="Primary phone">
                <input
                  type="tel"
                  className={inputClass}
                  value={adultForm.personal_phone}
                  onChange={(event) =>
                    setAdultForm((current) => ({
                      ...current,
                      personal_phone: event.target.value,
                    }))
                  }
                  placeholder="(555) 555-5555"
                  autoComplete="tel"
                />

                {adult.personal_phone ? (
                  <p className="mt-1 text-xs text-brand-taupe">
                    Currently displayed as {formatPhone(adult.personal_phone)}
                  </p>
                ) : null}
              </Field>

              <Field
                label="Birthday month"
                helpText="Optional; year is not collected"
              >
                <select
                  className={inputClass}
                  value={adultForm.birthday_month}
                  onChange={(event) =>
                    setAdultForm((current) => ({
                      ...current,
                      birthday_month: event.target.value,
                    }))
                  }
                >
                  <option value="">Month</option>
                  <option value="1">January</option>
                  <option value="2">February</option>
                  <option value="3">March</option>
                  <option value="4">April</option>
                  <option value="5">May</option>
                  <option value="6">June</option>
                  <option value="7">July</option>
                  <option value="8">August</option>
                  <option value="9">September</option>
                  <option value="10">October</option>
                  <option value="11">November</option>
                  <option value="12">December</option>
                </select>
              </Field>

              <Field label="Birthday day">
                <input
                  type="number"
                  min="1"
                  max="31"
                  className={inputClass}
                  value={adultForm.birthday_day}
                  onChange={(event) =>
                    setAdultForm((current) => ({
                      ...current,
                      birthday_day: event.target.value,
                    }))
                  }
                  placeholder="Day"
                />
              </Field>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={savingAdult}
                className={
                  !adult.annual_review?.review_complete && enrollmentOpen
                    ? "btn-primary"
                    : "btn-secondary"
                }
              >
                {savingAdult
                  ? "Saving…"
                  : !adult.annual_review?.review_complete && enrollmentOpen
                    ? "Confirm My Information"
                    : "Save Changes"}
              </button>

              {adultMessage ? (
                <p
                  className={
                    adultMessage.type === "error"
                      ? "text-sm font-semibold text-red-700"
                      : "text-sm font-semibold text-emerald-700"
                  }
                >
                  {adultMessage.text}
                </p>
              ) : null}
            </div>
          </form>
        )}
      </SectionCard>

      <SectionCard
        title="Children"
        description="Review each student's information. Program placement is calculated automatically from birth date."
      >
        {children.length === 0 ? (
          <div className="rounded-lg bg-stone-50 p-4 text-sm text-brand-taupe">
            No managed student profiles are currently available.
          </div>
        ) : (
          <div className="divide-y divide-brand-sand/40">
            {children.map((child) => (
              <div key={child.person_id} className="py-7 first:pt-0 last:pb-0">
                <StudentEditor
                  child={child}
                  onSaved={loadReview}
                  schoolYearId={schoolYearId}
                  enrollmentOpen={enrollmentOpen}
                />
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <AddFamilyMemberSection
        householdId={household.id}
        enrollmentOpen={enrollmentOpen}
      />

      <SectionCard
        title="Review & Submit"
        description={
          enrollmentOpen
            ? "Once each family member's information has been confirmed, submit your family's completed Annual Profile Review."
            : "View your family's annual review status for this school year. You can continue updating profile information even when enrollment is closed."
        }
      >
        {!enrollmentOpen && !validation?.household_review_complete ? (
          <div className="rounded-lg border border-brand-sand/40 bg-brand-cream/30 p-4">
            <p className="font-bold text-brand-navy">
              Annual review not completed
            </p>

            <p className="mt-1 text-sm text-brand-taupe">
              The annual review for {reviewData.school_year?.name} was not
              completed, and enrollment is currently closed. You can still
              review and update your family's information at any time.
            </p>
          </div>
        ) : validation?.blockers?.length > 0 ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
            <p className="font-bold text-amber-900">
              {validation.blockers.every(
                (blocker) => blocker.code === "individual_review_incomplete",
              )
                ? "Individual confirmations still needed"
                : "Some information still needs attention"}
            </p>

            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-amber-900">
              {validation.blockers.map((blocker, index) => (
                <li key={`${blocker.code}-${blocker.person_id || index}`}>
                  {blocker.message}
                </li>
              ))}
            </ul>
          </div>
        ) : validation?.household_review_complete ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
            <p className="font-bold text-emerald-900">
              Annual profile review complete
            </p>

            <p className="mt-1 text-sm text-emerald-800">
              Your family information has been reviewed for{" "}
              {reviewData.school_year?.name}.
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
              <p className="font-bold text-emerald-900">Ready to submit</p>

              <p className="mt-1 text-sm text-emerald-800">
                All individual confirmations are complete. Your household's
                Annual Profile Review is ready to submit.
              </p>
            </div>

            <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-brand-sand/40 p-4">
              <input
                type="checkbox"
                checked={confirmationChecked}
                onChange={(event) =>
                  setConfirmationChecked(event.target.checked)
                }
                className="mt-1 h-4 w-4 rounded border-brand-sand text-brand-navy"
              />

              <span>
                <span className="block text-sm font-bold text-brand-navy">
                  I am ready to finalize our household's annual review
                </span>

                <span className="mt-1 block text-sm leading-relaxed text-brand-taupe">
                  I acknowledge that each family member's information has been
                  reviewed and confirmed, and I am ready to submit our
                  household's Annual Profile Review.
                </span>
              </span>
            </label>

            <div className="mt-5">
              <button
                type="button"
                disabled={!confirmationChecked || submitting}
                onClick={submitAnnualReview}
                className="btn-primary"
              >
                {submitting ? "Submitting…" : "Submit Annual Profile Review"}
              </button>
            </div>
          </>
        )}

        {submitMessage ? (
          <div
            className={[
              "mt-4 rounded-lg border p-4 text-sm font-semibold",
              submitMessage.type === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800",
            ].join(" ")}
          >
            {submitMessage.text}
          </div>
        ) : null}
      </SectionCard>
    </div>
  );
}
