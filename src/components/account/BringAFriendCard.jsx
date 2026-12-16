import { useEffect, useState } from "react";
import { CheckCircle2, Clock, UserPlus, X } from "lucide-react";
import { addMyBringAFriend, loadMyBringAFriends } from "../../data/bringAFriend";

// Account & Family → Bring a Friend. A family adds a Youth friend for one school year (any time
// during the year, e.g. before spring registration). An admin approves and creates the friend's
// Latter UP Google account; then the family can register the friend for classes.

const field =
  "mt-1 w-full rounded-xl border border-brand-sand/60 bg-white px-3 py-2 text-sm font-normal text-brand-navy outline-none focus:border-brand-sky focus:ring-2 focus:ring-brand-sky/20";
const label = "block text-xs font-bold text-brand-navy";

const blank = (schoolYearId = "") => ({
  schoolYearId,
  firstName: "",
  lastName: "",
  preferredName: "",
  birthDate: "",
  parentName: "",
  parentEmail: "",
  parentPhone: "",
  permission: false,
});

export default function BringAFriendCard({ householdId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    try {
      setData(await loadMyBringAFriends(householdId));
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    if (householdId) refresh();
  }, [householdId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!householdId || error) return error ? <p className="text-sm text-red-700">{error}</p> : null;
  if (!data) return null;

  const openYears = (data.years ?? []).filter((y) => y.used < data.limit);
  const canAdd = data.can_manage && openYears.length > 0;
  if (!data.can_manage && data.friends.length === 0) return null;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const friendName = form.firstName.trim() || "my friend";
  const ready =
    form.schoolYearId && form.firstName.trim() && form.lastName.trim() && form.birthDate &&
    form.parentName.trim() && form.parentEmail.trim() && form.permission;

  function begin() {
    setForm(blank(openYears[0]?.school_year_id ?? ""));
    setFormError("");
    setNotice("");
    setOpen(true);
  }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const res = await addMyBringAFriend(householdId, form);
      setNotice(`${form.firstName.trim()} was added and is waiting for an admin to approve. Their Latter UP account will be ${res.requested_google_email}.`);
      setOpen(false);
      await refresh();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-brand-navy">Bring a Friend</h2>
          <p className="mt-0.5 text-sm text-brand-taupe">
            Invite a Youth friend (middle or high school) to take classes with your family for one school year. Up to {data.limit} friends a year.
          </p>
        </div>
      </div>

      {data.years?.length > 0 && (
        <p className="mt-2 flex flex-wrap gap-2 text-xs">
          {data.years.map((y) => (
            <span key={y.school_year_id} className={`rounded-full px-2 py-0.5 font-bold ${y.used >= data.limit ? "bg-stone-100 text-brand-taupe" : "bg-brand-sky/25 text-brand-navy"}`}>
              {y.name}: {y.used} of {data.limit} used
            </span>
          ))}
        </p>
      )}

      {data.friends.length > 0 && (
        <ul className="mt-3 divide-y divide-brand-sand/30 rounded-xl border border-brand-sand/40">
          {data.friends.map((f) => (
            <li key={f.person_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
              <span>
                <span className="font-bold text-brand-navy">{f.name}</span>
                <span className="text-brand-taupe">
                  {f.school_year_name ? ` · ${f.school_year_name}` : ""}
                  {f.parent_name ? ` · parent: ${f.parent_name}` : ""}
                </span>
              </span>
              {f.status === "pending" ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#a77412]"><Clock size={13} /> Waiting for admin approval</span>
              ) : f.status === "approved" ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700"><CheckCircle2 size={13} /> Can register for classes</span>
              ) : (
                <span className="text-xs font-bold text-brand-taupe">Not approved</span>
              )}
            </li>
          ))}
        </ul>
      )}

      {notice && <p role="status" className="mt-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</p>}

      {data.can_manage && !open && (
        canAdd ? (
          <button type="button" onClick={begin} className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-brand-navy underline">
            <UserPlus size={15} /> Add a friend
          </button>
        ) : (
          <p className="mt-3 text-xs text-brand-taupe">
            {data.years?.length ? `You've added ${data.limit} friends for each school year you can add to.` : "Friends can be added once your family is enrolled for the school year."}
          </p>
        )
      )}

      {open && (
        <form onSubmit={submit} className="mt-4 space-y-3 rounded-xl border border-brand-sky/40 bg-brand-sky/5 p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-extrabold text-brand-navy">Add a friend</h3>
            <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="rounded p-0.5 text-brand-taupe hover:bg-brand-sand/20"><X size={16} /></button>
          </div>

          {openYears.length > 1 && (
            <label className={label}>
              School year
              <select className={field} value={form.schoolYearId} onChange={(e) => set("schoolYearId", e.target.value)}>
                {openYears.map((y) => <option key={y.school_year_id} value={y.school_year_id}>{y.name}</option>)}
              </select>
            </label>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>First name *<input className={field} value={form.firstName} onChange={(e) => set("firstName", e.target.value)} required /></label>
            <label className={label}>Last name *<input className={field} value={form.lastName} onChange={(e) => set("lastName", e.target.value)} required /></label>
            <label className={label}>Preferred name <span className="font-normal text-brand-taupe">(optional)</span><input className={field} value={form.preferredName} onChange={(e) => set("preferredName", e.target.value)} /></label>
            <label className={label}>Birth date *<input type="date" className={field} value={form.birthDate} onChange={(e) => set("birthDate", e.target.value)} required /></label>
          </div>

          <p className="pt-1 text-xs font-extrabold uppercase tracking-wide text-brand-taupe">Their parent or guardian</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={label}>Name *<input className={field} value={form.parentName} onChange={(e) => set("parentName", e.target.value)} required /></label>
            <label className={label}>Email *<input type="email" className={field} value={form.parentEmail} onChange={(e) => set("parentEmail", e.target.value)} required /></label>
            <label className={label}>Phone <span className="font-normal text-brand-taupe">(optional)</span><input type="tel" className={field} value={form.parentPhone} onChange={(e) => set("parentPhone", e.target.value)} /></label>
          </div>

          <label className="flex items-start gap-2 text-sm text-brand-navy">
            <input type="checkbox" className="mt-0.5" checked={form.permission} onChange={(e) => set("permission", e.target.checked)} />
            <span>
              I've talked with {friendName}'s parent or guardian, and they agree to {friendName} taking Latter UP classes as our bring-a-friend guest this school year.
            </span>
          </label>

          <p className="text-xs text-brand-taupe">
            An admin reviews each friend and creates their Latter UP Google account. Once approved, you can register them for classes like your own children.
            A student can be a bring-a-friend for one school year; after that, their family can apply to join.
          </p>
          {formError && <p role="alert" className="text-sm font-semibold text-red-700">{formError}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn-primary !px-4 !py-2 text-sm" disabled={!ready || saving}>{saving ? "Adding…" : "Add friend"}</button>
            <button type="button" className="btn-secondary !px-4 !py-2 text-sm" disabled={saving} onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
}