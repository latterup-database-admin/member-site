import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, LogOut, UserPlus } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { loadMemberDirectory } from "../data/directory";
import { Group, MemberRow } from "../components/directory/FamilyDetailDrawer";
import BringAFriendCard from "../components/account/BringAFriendCard";
import EmailSettingsCard from "../components/account/EmailSettingsCard";

// Account & Family: update your own details and your family's address any time of year,
// see who's in the family, and choose what other members see in the directory.
// (The yearly Family Information review stays the "check everything and confirm" step.)

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const field =
  "mt-1 w-full rounded-xl border border-brand-sand/60 bg-white px-3 py-2 text-sm font-normal text-brand-navy outline-none focus:border-brand-sky focus:ring-2 focus:ring-brand-sky/20 disabled:bg-stone-100 disabled:text-brand-taupe";
const label = "block text-xs font-bold text-brand-navy";

export default function AccountPage() {
  const { signOut } = useAuth();
  const [account, setAccount] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    const { data, error: e } = await supabase.rpc("get_my_account");
    if (e) setError(e.message);
    else setAccount(data);
  }

  useEffect(() => {
    load();
  }, []);

  if (error) return <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>;
  if (!account) return <p className="text-brand-taupe">Loading…</p>;

  const { me, household, members } = account;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        <Avatar person={me} size="lg" />
        <div className="flex-1">
          <h1 className="brand-title text-3xl text-brand-navy">Account & Family</h1>
          <p className="mt-0.5 text-sm text-brand-taupe">
            {displayName(me)}
            {household?.family_name ? ` · ${household.family_name}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center gap-1.5 rounded-xl border border-brand-sand/60 bg-white px-3 py-2 text-sm font-bold text-brand-navy shadow-sm hover:bg-brand-sand/10"
        >
          <LogOut size={15} /> Sign out
        </button>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <ProfileCard me={me} onSaved={load} />
          <PrivacyCard me={me} household={household} onSaved={load} />
          <EmailSettingsCard />
          {household?.id && <BringAFriendCard householdId={household.id} />}
        </div>
        <div className="space-y-6">
          <FamilyCard household={household} members={members} onSaved={load} />
        </div>
      </div>
    </div>
  );
}

// ---------- My profile ----------

function ProfileCard({ me, onSaved }) {
  const adult = me.member_type === "adult";
  const initial = () => ({
    preferred: me.preferred_name ?? "",
    month: me.birthday_month ?? "",
    day: me.birthday_day ?? "",
    email: me.personal_email ?? "",
    phone: me.personal_phone ?? "",
  });
  const [form, setForm] = useState(initial);
  const [state, setState] = useState({ saving: false, error: "", saved: false });
  useEffect(() => setForm(initial()), [me]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k, v) => {
    setState((s) => ({ ...s, saved: false }));
    setForm((f) => ({ ...f, [k]: v }));
  };
  const changed = JSON.stringify(form) !== JSON.stringify(initial());

  async function save(e) {
    e.preventDefault();
    setState({ saving: true, error: "", saved: false });
    const { error } = await supabase.rpc("update_my_adult_profile", {
      p_preferred_name: form.preferred.trim() || null,
      p_birthday_month: form.month === "" ? null : Number(form.month),
      p_birthday_day: form.day === "" ? null : Number(form.day),
      p_personal_email: form.email.trim() || null,
      p_personal_phone: form.phone.trim() || null,
    });
    if (error) return setState({ saving: false, error: error.message, saved: false });
    await onSaved();
    setState({ saving: false, error: "", saved: true });
  }

  return (
    <Card title="My profile">
      <form onSubmit={save} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <ReadOnly label="Name">{`${me.first_name} ${me.last_name}`}</ReadOnly>
          <label className={label}>
            Goes by
            <input className={field} value={form.preferred} disabled={!adult} onChange={(e) => set("preferred", e.target.value)} placeholder={me.first_name} />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className={label}>
            Birthday month
            <select className={field} value={form.month} disabled={!adult} onChange={(e) => set("month", e.target.value)}>
              <option value="">—</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>{m}</option>
              ))}
            </select>
          </label>
          <label className={label}>
            Day
            <input className={field} type="number" min="1" max="31" value={form.day} disabled={!adult} onChange={(e) => set("day", e.target.value)} />
          </label>
        </div>

        {adult && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>
              Personal email
              <input className={field} type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
            </label>
            <label className={label}>
              Phone
              <input className={field} type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
            </label>
          </div>
        )}

        {adult ? (
          <SaveRow changed={changed} state={state} />
        ) : (
          <p className="text-xs text-brand-taupe">A parent or guardian can update your details.</p>
        )}
      </form>
    </Card>
  );
}

// ---------- Family ----------
// Members are shown with the directory's own rows (loaded from the directory),
// so they look exactly as other members see them: roles, adult birthdays, children's ages.

function FamilyCard({ household, members, onSaved }) {
  const [entry, setEntry] = useState(undefined);

  useEffect(() => {
    if (!household?.id) return undefined;
    let active = true;
    loadMemberDirectory()
      .then((r) => active && setEntry((r.households ?? []).find((h) => h.id === household.id) ?? null))
      .catch(() => active && setEntry(null));
    return () => {
      active = false;
    };
  }, [household?.id, household?.street_address, members]);

  if (!household) {
    return (
      <Card title="Family">
        <p className="text-sm text-brand-taupe">You're not connected to a family yet. Contact an admin for help.</p>
      </Card>
    );
  }

  const students = entry ? [...entry.youth, ...entry.juniors] : [];

  return (
    <Card title="Family" subtitle={household.family_name}>
      <AddressForm household={household} onSaved={onSaved} />

      <div className="mt-5 space-y-4">
        {entry === undefined ? (
          <p className="text-sm text-brand-taupe">Loading family…</p>
        ) : entry ? (
          <>
            {entry.adults.length > 0 && (
              <Group title="Adults">
                {entry.adults.map((m) => <MemberRow key={m.id} member={m} />)}
              </Group>
            )}
            {students.length > 0 && (
              <Group title="Students">
                {students.map((m) => <MemberRow key={m.id} member={m} />)}
              </Group>
            )}
          </>
        ) : (
          <ul className="divide-y divide-brand-sand/30 rounded-2xl border border-brand-sand/40">
            {members.map((m) => (
              <li key={m.id} className="px-4 py-3 text-sm font-bold text-brand-navy">{m.name}</li>
            ))}
          </ul>
        )}
      </div>

      {household.can_manage && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <Link to="/annual-profile-review" className="inline-flex items-center gap-1.5 font-bold text-brand-navy underline">
            <UserPlus size={15} /> Add a family member
          </Link>
          <span className="text-xs text-brand-taupe">Children's names and birth dates are updated in the yearly Family Information review.</span>
        </div>
      )}
    </Card>
  );
}

function AddressForm({ household, onSaved }) {
  const initial = () => ({
    street: household.street_address ?? "",
    line2: household.address_line_2 ?? "",
    city: household.city ?? "",
    state: household.state ?? "",
    zip: household.postal_code ?? "",
  });
  const [form, setForm] = useState(initial);
  const [state, setState] = useState({ saving: false, error: "", saved: false });
  useEffect(() => setForm(initial()), [household]); // eslint-disable-line react-hooks/exhaustive-deps
  const canEdit = household.can_manage;
  const set = (k, v) => {
    setState((s) => ({ ...s, saved: false }));
    setForm((f) => ({ ...f, [k]: v }));
  };
  const changed = JSON.stringify(form) !== JSON.stringify(initial());

  async function save(e) {
    e.preventDefault();
    setState({ saving: true, error: "", saved: false });
    const { error } = await supabase.rpc("update_my_household_profile", {
      p_street_address: form.street.trim() || null,
      p_address_line_2: form.line2.trim() || null,
      p_city: form.city.trim() || null,
      p_state: form.state.trim() || null,
      p_postal_code: form.zip.trim() || null,
    });
    if (error) return setState({ saving: false, error: error.message, saved: false });
    await onSaved();
    setState({ saving: false, error: "", saved: true });
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <label className={label}>
          Street address
          <input className={field} value={form.street} disabled={!canEdit} onChange={(e) => set("street", e.target.value)} />
        </label>
        <label className={label}>
          Apt, suite…
          <input className={field} value={form.line2} disabled={!canEdit} onChange={(e) => set("line2", e.target.value)} />
        </label>
      </div>
      <div className="grid grid-cols-[2fr_1fr_1fr] gap-3">
        <label className={label}>
          City
          <input className={field} value={form.city} disabled={!canEdit} onChange={(e) => set("city", e.target.value)} />
        </label>
        <label className={label}>
          State
          <input className={field} value={form.state} maxLength={2} disabled={!canEdit} onChange={(e) => set("state", e.target.value.toUpperCase())} />
        </label>
        <label className={label}>
          ZIP
          <input className={field} value={form.zip} disabled={!canEdit} onChange={(e) => set("zip", e.target.value)} />
        </label>
      </div>
      {canEdit ? (
        <SaveRow changed={changed} state={state} label="Save address" />
      ) : (
        <p className="text-xs text-brand-taupe">Only a parent or guardian who manages the family can change the address.</p>
      )}
    </form>
  );
}

// ---------- Directory privacy ----------

function PrivacyCard({ me, household, onSaved }) {
  const [phone, setPhone] = useState(Boolean(me.show_phone_in_directory));
  const [address, setAddress] = useState(Boolean(me.show_address_in_directory));
  const [state, setState] = useState({ saving: false, error: "", saved: false });
  useEffect(() => {
    setPhone(Boolean(me.show_phone_in_directory));
    setAddress(Boolean(me.show_address_in_directory));
  }, [me]);

  async function save(nextPhone, nextAddress) {
    setPhone(nextPhone);
    setAddress(nextAddress);
    setState({ saving: true, error: "", saved: false });
    const { error } = await supabase.rpc("set_my_directory_privacy", { p_show_phone: nextPhone, p_show_address: nextAddress });
    if (error) {
      setPhone(Boolean(me.show_phone_in_directory));
      setAddress(Boolean(me.show_address_in_directory));
      return setState({ saving: false, error: error.message, saved: false });
    }
    await onSaved();
    setState({ saving: false, error: "", saved: true });
  }

  return (
    <Card title="Directory privacy" subtitle="What other Latter UP members see in the Member Directory">
      <div className="space-y-2.5">
        <Toggle checked={phone} disabled={state.saving || !me.personal_phone} onChange={(v) => save(v, address)}>
          Show my phone number
          {!me.personal_phone && <span className="block text-xs font-normal text-brand-taupe">Add a phone in My profile first.</span>}
        </Toggle>
        <Toggle checked={address} disabled={state.saving || !household?.street_address} onChange={(v) => save(phone, v)}>
          Show our street address
          <span className="block text-xs font-normal text-brand-taupe">Without this, others only see your city and state (unless another adult in your family shares it).</span>
        </Toggle>
      </div>
      {state.error && <p role="alert" className="mt-2 text-sm text-red-700">{state.error}</p>}
      {state.saved && <p role="status" className="mt-2 flex items-center gap-1 text-xs font-semibold text-emerald-700"><CheckCircle2 size={13} /> Saved</p>}

    </Card>
  );
}

// ---------- pieces ----------

function Card({ title, subtitle, children }) {
  return (
    <section className="rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-extrabold text-brand-navy">{title}</h2>
      {subtitle && <p className="-mt-0.5 mb-1 text-sm text-brand-taupe">{subtitle}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function ReadOnly({ label: text, children }) {
  return (
    <div>
      <p className={label}>{text}</p>
      <p className="mt-1 rounded-xl bg-stone-100 px-3 py-2 text-sm text-brand-navy">{children}</p>
    </div>
  );
}

function SaveRow({ changed, state, label: text = "Save" }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="submit" disabled={!changed || state.saving} className="btn-primary !px-4 !py-1.5 text-sm">
        {state.saving ? "Saving…" : text}
      </button>
      {state.saved && !changed && <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700"><CheckCircle2 size={13} /> Saved</span>}
      {state.error && <span role="alert" className="text-sm text-red-700">{state.error}</span>}
    </div>
  );
}

function Toggle({ checked, disabled, onChange, children }) {
  return (
    <label className={`flex items-start justify-between gap-4 text-sm font-semibold text-brand-navy ${disabled ? "opacity-60" : "cursor-pointer"}`}>
      <span>{children}</span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand-sky ${checked ? "bg-brand-navy" : "bg-brand-sand/60"}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${checked ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </label>
  );
}

function Avatar({ person, size = "md" }) {
  const cls = size === "lg" ? "h-14 w-14 text-lg" : "h-9 w-9 text-xs";
  if (person?.profile_photo_url) {
    return <img src={person.profile_photo_url} alt="" referrerPolicy="no-referrer" className={`${cls} shrink-0 rounded-full border border-brand-sand/40 object-cover`} />;
  }
  const parts = person?.name ? person.name.split(" ") : [person?.preferred_name || person?.first_name || "", person?.last_name || ""];
  const initials = `${(parts[0] || "").charAt(0)}${(parts[parts.length - 1] || "").charAt(0)}`.toUpperCase();
  return <div className={`${cls} grid shrink-0 place-items-center rounded-full bg-brand-sky/20 font-extrabold text-brand-navy`}>{initials}</div>;
}

function displayName(p) {
  return `${p.preferred_name || p.first_name} ${p.last_name}`;
}