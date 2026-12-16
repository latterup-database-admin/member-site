import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, Search, X } from "lucide-react";
import {
  loadAdminHouseholds,
  loadAdminHouseholdDetail,
  loadAdminSchoolYearOptions,
  loadHouseholdMemberRequests,
  reviewHouseholdMember,
} from "../data/adminMembershipEnrollment";

// Members & Families: every household, plus people families added during enrollment (New family members tab).

const FILTERS = [
  { key: "active", label: "Active" },
  { key: "inactive", label: "Past families" },
  { key: "all", label: "All" },
];

const REJOIN_LABELS = {
  eligible: "Eligible to rejoin",
  review_required: "Review required to rejoin",
  blocked: "Do not rejoin (DNR)",
  not_assessed: "Rejoin not assessed",
};

export function StatusPill({ value }) {
  if (!value) return <span className="text-xs text-brand-taupe">—</span>;
  const tone =
    value === "active" || value === "approved"
      ? "bg-emerald-50 text-emerald-700"
      : value === "pending" || value === "submitted" || value === "under_review"
        ? "bg-brand-gold/15 text-brand-navy"
        : "bg-stone-100 text-brand-taupe";
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${tone}`}>{value.replaceAll("_", " ")}</span>;
}

export default function AdminHouseholdsPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "requests" ? "requests" : "households";
  const [pendingCount, setPendingCount] = useState(null);

  useEffect(() => {
    loadHouseholdMemberRequests("pending")
      .then((rows) => setPendingCount(rows.length))
      .catch(() => {});
  }, [tab]);

  return (
    <div className="space-y-5">
      <header>
        <Link to="/admin" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy">
          <ArrowLeft size={14} /> Admin
        </Link>
        <h1 className="brand-title mt-3 text-3xl text-brand-navy">Members &amp; Families</h1>
      </header>

      <nav role="tablist" className="flex flex-wrap gap-1 border-b border-brand-sand/40">
        {[
          ["households", "Households", null],
          ["requests", "New family members", pendingCount || null],
        ].map(([key, label, badge]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setParams(key === "households" ? {} : { tab: key }, { replace: true })}
            className={`focus-ring -mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-extrabold transition ${
              tab === key ? "border-brand-navy text-brand-navy" : "border-transparent text-brand-taupe hover:text-brand-navy"
            }`}
          >
            {label}
            {badge != null && <span className="rounded-full bg-brand-gold/25 px-2 py-0.5 text-[10px] font-extrabold text-brand-navy">{badge}</span>}
          </button>
        ))}
      </nav>

      {tab === "households" ? <Households /> : <MemberRequests onChanged={(n) => setPendingCount(n)} />}
    </div>
  );
}

// ---------- Households ----------

function Households() {
  const [households, setHouseholds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("active");
  const [selectedId, setSelectedId] = useState(null);
  const [years, setYears] = useState([]);

  useEffect(() => {
    Promise.all([loadAdminHouseholds(), loadAdminSchoolYearOptions()])
      .then(([list, yearList]) => {
        setHouseholds(list);
        setYears(yearList);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const currentYear = years.find((y) => y.is_current);
  const enrollmentYear = years.find((y) => y.is_enrollment_year) ?? currentYear;
  const showEnrollment = enrollmentYear && enrollmentYear.id !== currentYear?.id;

  const counts = useMemo(
    () => ({ active: households.filter((h) => h.status === "active").length, inactive: households.filter((h) => h.status === "inactive").length, all: households.length }),
    [households],
  );

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return households.filter((h) => {
      if (filter !== "all" && h.status !== filter) return false;
      if (!needle) return true;
      return [h.family_name, h.legacy_family_id, h.member_names, h.managers].filter(Boolean).join(" ").toLowerCase().includes(needle);
    });
  }, [households, search, filter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`focus-ring rounded-full border px-3 py-1.5 text-sm font-bold transition ${
                filter === f.key ? "border-brand-navy bg-brand-navy text-white" : "border-brand-sand/60 bg-white text-brand-navy hover:border-brand-sky"
              }`}
            >
              {f.label} <span className={filter === f.key ? "text-white/70" : "text-brand-taupe"}>{counts[f.key]}</span>
            </button>
          ))}
        </div>
        <label className="relative block w-full sm:w-72">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-taupe" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Family, Family ID or person"
            className="focus-ring w-full rounded-xl border border-brand-sand/50 bg-white py-2 pl-9 pr-3 text-sm text-brand-navy"
          />
        </label>
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">{error}</p>}

      {loading ? (
        <p className="text-brand-taupe">Loading households…</p>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-brand-sand/60 bg-white p-6 text-center text-sm text-brand-taupe">No households match.</p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-brand-sand/40 bg-white shadow-sm">
          <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,2fr)_7.5rem_7.5rem_1rem] gap-3 border-b border-brand-sand/30 bg-stone-50 px-4 py-2 text-[11px] font-extrabold uppercase tracking-wide text-brand-taupe md:grid">
            <span>Family</span>
            <span>Managers</span>
            <span>{currentYear?.name ?? "This year"}</span>
            <span>{showEnrollment ? enrollmentYear.name : ""}</span>
            <span />
          </div>
          <ul className="divide-y divide-brand-sand/25">
            {visible.map((h) => (
              <li key={h.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(h.id)}
                  className="group grid w-full grid-cols-[minmax(0,1fr)_1rem] items-center gap-3 px-4 py-2.5 text-left hover:bg-brand-sky/5 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_7.5rem_7.5rem_1rem]"
                >
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-brand-navy group-hover:underline">{h.family_name || "—"}</span>
                      {h.rejoin_eligibility === "blocked" && <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-extrabold text-red-700">DNR</span>}
                    </span>
                    <span className="block text-xs text-brand-taupe">
                      {h.legacy_family_id || "no Family ID"} · {h.active_people} of {h.total_people} {h.total_people === 1 ? "person" : "people"} active
                    </span>
                  </span>
                  <span className="hidden truncate text-sm text-brand-taupe md:block">{h.managers || "—"}</span>
                  <span className="hidden md:block"><StatusPill value={h.current_membership} /></span>
                  <span className="hidden md:block">
                    {showEnrollment &&
                      (h.enrollment_membership ? (
                        <StatusPill value={h.enrollment_membership} />
                      ) : h.status === "active" ? (
                        <span className="text-xs font-semibold text-brand-taupe">Not started</span>
                      ) : null)}
                  </span>
                  <ChevronRight size={16} className="text-brand-sand group-hover:text-brand-sky" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {selectedId && <HouseholdPanel householdId={selectedId} onClose={() => setSelectedId(null)} />}
    </div>
  );
}

// ---------- One household (also used on Annual Enrollment) ----------

export function HouseholdPanel({ householdId, onClose }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setDetail(null);
    setError(null);
    loadAdminHouseholdDetail(householdId)
      .then((d) => !cancelled && setDetail(d))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [householdId]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const contributionsByYear = useMemo(() => {
    const groups = new Map();
    (detail?.contributions ?? []).forEach((c) => {
      if (!groups.has(c.school_year)) groups.set(c.school_year, []);
      groups.get(c.school_year).push(c);
    });
    return [...groups];
  }, [detail]);

  const h = detail?.household;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-brand-navy/35" />
      <aside role="dialog" aria-modal="true" aria-label={h ? `${h.family_name} details` : "Household details"} className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div className="border-b border-brand-sand/30 px-6 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="brand-title text-2xl leading-tight text-brand-navy">{h?.family_name ?? "Loading…"}</h2>
              {h && (
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-brand-taupe">
                  <StatusPill value={h.status} />
                  <span>
                    {h.legacy_family_id || "no Family ID"}
                    {[h.city, h.state].filter(Boolean).length > 0 && ` · ${[h.city, h.state].filter(Boolean).join(", ")}`}
                  </span>
                  {h.rejoin_eligibility && h.rejoin_eligibility !== "eligible" && (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${h.rejoin_eligibility === "blocked" ? "bg-red-50 text-red-700" : "bg-stone-100 text-brand-taupe"}`}>
                      {REJOIN_LABELS[h.rejoin_eligibility] ?? h.rejoin_eligibility}
                    </span>
                  )}
                </p>
              )}
            </div>
            <button type="button" onClick={onClose} className="focus-ring -mr-2 rounded-lg p-1.5 text-brand-navy hover:bg-brand-sand/15" aria-label="Close">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

          {h && (
            <>
              <Section title="People">
                <ul className="divide-y divide-brand-sand/25 rounded-xl border border-brand-sand/35">
                  {detail.members.map((m) => (
                    <li key={m.person_id} className="px-3 py-2 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-brand-navy">{m.name}</span>
                        {m.status !== "active" && <StatusPill value={m.status} />}
                      </div>
                      <p className="mt-0.5 text-xs text-brand-taupe">
                        {[
                          m.member_type && m.member_type[0].toUpperCase() + m.member_type.slice(1),
                          m.can_manage_household ? "manages account" : m.is_guardian && "guardian",
                          m.legacy_profile_id && `Profile ${m.legacy_profile_id}`,
                          m.predates_profile_numbers && !m.legacy_profile_id && "needs a Profile number to rejoin",
                          m.email,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </li>
                  ))}
                </ul>
              </Section>

              <Section title="Membership by year">
                {detail.memberships.length === 0 ? (
                  <p className="text-sm text-brand-taupe">No membership years recorded.</p>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {detail.memberships.map((ms) => (
                      <li key={ms.school_year} className="flex flex-wrap items-center gap-2">
                        <span className="w-24 font-bold text-brand-navy">{ms.school_year}</span>
                        <StatusPill value={ms.status} />
                        {ms.dues_status && <span className="text-xs text-brand-taupe">dues {ms.dues_status.replaceAll("_", " ")}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </Section>

              <Section title="Contributions">
                {contributionsByYear.length === 0 ? (
                  <p className="text-sm text-brand-taupe">No contributions recorded.</p>
                ) : (
                  contributionsByYear.map(([year, items], i) => (
                    <details key={year} open={i === 0} className="group rounded-xl border border-brand-sand/35">
                      <summary className="cursor-pointer px-3 py-2 text-sm font-bold text-brand-navy">
                        {year} <span className="font-semibold text-brand-taupe">· {items.length}</span>
                      </summary>
                      <ul className="divide-y divide-brand-sand/25 border-t border-brand-sand/25">
                        {items.map((c, k) => (
                          <li key={`${c.title}-${k}`} className="px-3 py-2 text-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-brand-navy">
                                {c.code && <span className="text-brand-taupe">{c.code} · </span>}
                                {c.title}
                              </span>
                              <StatusPill value={c.status} />
                            </div>
                            <p className="mt-0.5 text-xs text-brand-taupe">
                              {[c.contribution_type, c.person, c.coverage?.length > 0 && c.coverage.join(", ").replaceAll("_", " ")].filter(Boolean).join(" · ")}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ))
                )}
              </Section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">{title}</h3>
      {children}
    </section>
  );
}

// ---------- New family members (people families added during enrollment) ----------

function MemberRequests({ onChanged }) {
  const [status, setStatus] = useState("pending");
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    loadHouseholdMemberRequests(status === "all" ? null : status)
      .then((rows) => {
        setRequests(rows);
        if (status === "pending") onChanged?.(rows.length);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [status, reloadKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-brand-taupe">
        New family members and bring-a-friend students that families added. Create their Latter UP account in Google Admin with the address shown, then approve: that makes them
        active and lets them sign in.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {[
          ["pending", "Waiting"],
          ["approved", "Approved"],
          ["rejected", "Not approved"],
          ["all", "All"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatus(key)}
            className={`focus-ring rounded-full border px-3 py-1.5 text-sm font-bold transition ${
              status === key ? "border-brand-navy bg-brand-navy text-white" : "border-brand-sand/60 bg-white text-brand-navy hover:border-brand-sky"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      {loading ? (
        <p className="text-brand-taupe">Loading…</p>
      ) : requests.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-brand-sand/60 bg-white p-6 text-center text-sm text-brand-taupe">
          {status === "pending" ? "No one is waiting for review." : "Nothing here."}
        </p>
      ) : (
        <ul className="space-y-3">
          {requests.map((r) => (
            <RequestCard key={r.id} request={r} onDone={() => setReloadKey((k) => k + 1)} />
          ))}
        </ul>
      )}
    </div>
  );
}

function formatBirthDate(value) {
  return value ? new Date(`${value}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "—";
}

function RequestCard({ request: r, onDone }) {
  const [googleEmail, setGoogleEmail] = useState(r.requested_google_email ?? "");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function decide(decision) {
    setBusy(true);
    setError("");
    try {
      await reviewHouseholdMember({ requestId: r.id, decision, googleEmail, notes: notes || null });
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const who =
    r.relationship === "bring_a_friend"
      ? `Bring-a-friend · ${r.member_type} · born ${formatBirthDate(r.birth_date)}${r.friend?.school_year ? ` · ${r.friend.school_year}` : ""}`
      : r.relationship === "child"
      ? `Child · ${r.member_type} · born ${formatBirthDate(r.birth_date)}`
      : `Parent/guardian · manages account${
          r.birthday_month ? ` · birthday ${new Date(2000, r.birthday_month - 1, r.birthday_day).toLocaleDateString("en-US", { month: "long", day: "numeric" })}` : ""
        }`;

  return (
    <li className="rounded-2xl border border-brand-sand/45 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-extrabold text-brand-navy">
            {r.name}
            {r.preferred_name ? ` (${r.preferred_name})` : ""}
          </p>
          <p className="text-xs text-brand-taupe">
            {r.household} · Family ID {r.legacy_family_id} · Profile {r.legacy_profile_id} · added by {r.requested_by}
          </p>
          <p className="mt-1 text-sm text-brand-navy">
            {who}
            {r.personal_email && ` · ${r.personal_email}`}
          </p>
          {r.friend && (
            <p className="mt-0.5 text-sm text-brand-navy">
              Parent: {r.friend.parent_name} · {r.friend.parent_email}
              {r.friend.parent_phone ? ` · ${r.friend.parent_phone}` : ""}
              <span className="text-brand-taupe">
                {" "}· permission confirmed by {r.requested_by}
                {r.friend.permission_confirmed_at ? ` on ${new Date(r.friend.permission_confirmed_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` : ""}
              </span>
            </p>
          )}
        </div>
        <StatusPill value={r.status} />
      </div>

      {r.status === "pending" ? (
        <div className="mt-3 space-y-2 border-t border-brand-sand/25 pt-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block text-xs font-bold text-brand-navy">
              Latter UP Google account
              <input type="email" value={googleEmail} onChange={(e) => setGoogleEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-sm font-normal" />
            </label>
            <label className="block text-xs font-bold text-brand-navy">
              Note <span className="font-normal text-brand-taupe">(optional)</span>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-sm font-normal" />
            </label>
          </div>
          {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-primary !px-4 !py-2 text-sm" disabled={busy || !googleEmail.trim()} onClick={() => decide("approved")}>
              Approve
            </button>
            <button type="button" className="btn-danger !px-4 !py-2 text-sm" disabled={busy} onClick={() => decide("rejected")}>
              Don't approve
            </button>
            <span className="text-xs text-brand-taupe">Create {googleEmail || "the account"} in Google Admin first.</span>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-sm text-brand-taupe">
          Google account {r.requested_google_email}
          {r.review_notes && ` · ${r.review_notes}`}
        </p>
      )}
    </li>
  );
}