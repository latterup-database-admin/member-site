import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, Lock, Plus, Search, X } from "lucide-react";
import { usePermissions } from "../contexts/PermissionContext";
import {
  groupPermissions,
  loadAdminAccess,
  searchAdminAccessPeople,
  setPersonPermissions,
  setPersonRoles,
  setRoleContributionRules,
  setRolePermissions,
} from "../data/adminAccess";

// Admin Access: who can do what in admin.
// Access mostly follows contributions (this year's assignments give roles automatically);
// roles can also be given to a person by hand. Roles decide which permissions people get.

export default function AdminAccessPage() {
  const { hasPermission } = usePermissions();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "roles" ? "roles" : "people";
  const [openPerson, setOpenPerson] = useState(null); // { person_id, name, email }
  const [openRole, setOpenRole] = useState(null); // role key
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    loadAdminAccess()
      .then(setData)
      .catch((err) => setError(err.message));
  }, [reload]);

  if (!hasPermission("admin.access.view")) {
    return <p className="rounded-2xl border border-brand-sand/40 bg-white p-6 text-sm text-brand-taupe">You don't have permission to view admin access.</p>;
  }
  if (error) return <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>;
  if (!data) return <p className="text-brand-taupe">Loading…</p>;

  const refresh = () => setReload((n) => n + 1);

  return (
    <div className="space-y-5">
      <header>
        <Link to="/admin" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy">
          <ArrowLeft size={14} /> Admin
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="brand-title text-3xl text-brand-navy">Admin Access</h1>
            <p className="mt-1 max-w-3xl text-sm text-brand-taupe">
              Access follows contributions: people get roles from their {data.school_year} contributions automatically, and roles can also be given by hand.
              Each role decides what its people can do.
            </p>
          </div>
          {data.can_manage && tab === "people" && (
            <button type="button" onClick={() => setAdding(true)} className="btn-primary inline-flex items-center gap-1.5 !px-4 !py-2 text-sm">
              <Plus size={15} /> Give someone a role
            </button>
          )}
        </div>
        <nav role="tablist" className="mt-4 flex flex-wrap gap-1 border-b border-brand-sand/40">
          {[
            ["people", `People (${data.people.length})`],
            ["roles", `Roles (${data.roles.length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setParams(key === "people" ? {} : { tab: key }, { replace: true })}
              className={`focus-ring -mb-px border-b-2 px-4 py-2.5 text-sm font-extrabold transition ${
                tab === key ? "border-brand-navy text-brand-navy" : "border-transparent text-brand-taupe hover:text-brand-navy"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {tab === "people" ? <PeopleList people={data.people} onOpen={setOpenPerson} /> : <RoleList roles={data.roles} onOpen={setOpenRole} />}

      {adding && (
        <AddPersonDialog
          onClose={() => setAdding(false)}
          onPick={(p) => {
            setAdding(false);
            setOpenPerson(p);
          }}
        />
      )}
      {openPerson && (
        <PersonDrawer
          key={openPerson.person_id}
          person={openPerson}
          data={data}
          onClose={() => setOpenPerson(null)}
          onSaved={() => {
            setOpenPerson(null);
            refresh();
          }}
        />
      )}
      {openRole && (
        <RoleDrawer
          key={openRole}
          role={data.roles.find((r) => r.key === openRole)}
          data={data}
          onClose={() => setOpenRole(null)}
          onSaved={() => {
            setOpenRole(null);
            refresh();
          }}
        />
      )}
    </div>
  );
}

// ---------- People ----------

function RoleTag({ role }) {
  const auto = role.source === "contribution";
  return (
    <span
      title={auto ? `From contribution: ${role.detail}` : "Given by hand"}
      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${auto ? "bg-brand-sky/20 text-brand-navy" : "border border-brand-navy/30 bg-white text-brand-navy"}`}
    >
      {role.name}
    </span>
  );
}

function uniqueRoles(roles) {
  const seen = new Map();
  (roles ?? []).forEach((r) => {
    const k = `${r.key}-${r.source}`;
    if (!seen.has(k)) seen.set(k, r);
  });
  return [...seen.values()];
}

function PeopleList({ people, onOpen }) {
  const [q, setQ] = useState("");
  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return people;
    return people.filter((p) => [p.name, p.email, ...(p.roles ?? []).map((r) => r.name)].join(" ").toLowerCase().includes(needle));
  }, [people, q]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex flex-wrap items-center gap-3 text-xs text-brand-taupe">
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-brand-sky/40" /> From a contribution</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border border-brand-navy/40 bg-white" /> Given by hand</span>
        </p>
        <label className="relative block w-full sm:w-72">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-taupe" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search people or roles"
            className="focus-ring w-full rounded-xl border border-brand-sand/50 bg-white py-2 pl-9 pr-3 text-sm text-brand-navy"
          />
        </label>
      </div>
      <ul className="divide-y divide-brand-sand/30 overflow-hidden rounded-2xl border border-brand-sand/40 bg-white shadow-sm">
        {visible.map((p) => (
          <li key={p.person_id}>
            <button type="button" onClick={() => onOpen(p)} className="group flex w-full items-center gap-4 px-4 py-2.5 text-left hover:bg-brand-sky/5">
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-brand-navy group-hover:underline">{p.name}</p>
                <p className="text-xs text-brand-taupe">
                  {[
                    p.email,
                    (p.overrides ?? []).filter((o) => o.effect === "grant").length > 0 && `+${p.overrides.filter((o) => o.effect === "grant").length} added`,
                    (p.overrides ?? []).filter((o) => o.effect === "revoke").length > 0 && `−${p.overrides.filter((o) => o.effect === "revoke").length} removed`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="flex max-w-[55%] flex-wrap justify-end gap-1">
                {uniqueRoles(p.roles).map((r) => (
                  <RoleTag key={`${r.key}-${r.source}`} role={r} />
                ))}
              </div>
              <ChevronRight size={16} className="shrink-0 text-brand-sand group-hover:text-brand-sky" />
            </button>
          </li>
        ))}
        {visible.length === 0 && <li className="p-6 text-center text-sm text-brand-taupe">No one matches.</li>}
      </ul>
    </div>
  );
}

function AddPersonDialog({ onClose, onPick }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (q.trim().length < 2) {
      setResults([]);
      return undefined;
    }
    setBusy(true);
    const t = setTimeout(() => {
      searchAdminAccessPeople(q)
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setBusy(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-brand-navy/30 px-4 pt-24">
      <button type="button" aria-label="Close" className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl border border-brand-sand/40 bg-white p-5 shadow-2xl">
        <h2 className="brand-title text-xl text-brand-navy">Give someone a role</h2>
        <input
          autoFocus
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Name or Latter UP email"
          className="focus-ring mt-3 w-full rounded-xl border border-brand-sand/50 px-3 py-2 text-sm text-brand-navy"
        />
        <ul className="mt-2 max-h-72 overflow-y-auto">
          {busy && <li className="px-2 py-2 text-sm text-brand-taupe">Searching…</li>}
          {!busy &&
            results.map((p) => (
              <li key={p.person_id}>
                <button type="button" onClick={() => onPick(p)} className="w-full rounded-lg px-2 py-2 text-left hover:bg-brand-sky/10">
                  <span className="block text-sm font-bold text-brand-navy">{p.name}</span>
                  {p.email && <span className="block text-xs text-brand-taupe">{p.email}</span>}
                </button>
              </li>
            ))}
          {!busy && q.trim().length >= 2 && results.length === 0 && <li className="px-2 py-2 text-sm text-brand-taupe">No adults found.</li>}
        </ul>
      </div>
    </div>
  );
}

function PersonDrawer({ person, data, onClose, onSaved }) {
  const current = data.people.find((p) => p.person_id === person.person_id);
  const roles = current?.roles ?? [];
  const overrides = current?.overrides ?? [];
  const fromContributions = roles.filter((r) => r.source === "contribution");
  const initialManual = roles.filter((r) => r.source === "manual").map((r) => r.key);
  const [manual, setManual] = useState(() => new Set(initialManual));
  const [added, setAdded] = useState(() => new Set(overrides.filter((o) => o.effect === "grant").map((o) => o.key)));
  const [removed, setRemoved] = useState(() => new Set(overrides.filter((o) => o.effect === "revoke").map((o) => o.key)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Roles they'd have after saving, and which roles give each permission.
  const roleKeys = new Set([...fromContributions.map((r) => r.key), ...manual]);
  const isSuper = roleKeys.has("super_admin");
  const givenBy = useMemo(() => {
    const m = new Map();
    data.roles
      .filter((r) => roleKeys.has(r.key))
      .forEach((r) => r.permissions.forEach((k) => m.set(k, [...(m.get(k) ?? []), r.name])));
    return m;
  }, [data.roles, [...roleKeys].sort().join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const has = (key) => isSuper || (givenBy.has(key) ? !removed.has(key) : added.has(key));
  const effective = data.permissions.map((p) => p.key).filter(has);

  const rolesChanged = [...manual].sort().join() !== [...initialManual].sort().join();
  const origEffective = useMemo(() => {
    const base = new Set(data.roles.filter((r) => roles.some((x) => x.key === r.key)).flatMap((r) => r.permissions));
    const plus = overrides.filter((o) => o.effect === "grant").map((o) => o.key);
    const minus = new Set(overrides.filter((o) => o.effect === "revoke").map((o) => o.key));
    return [...new Set([...base, ...plus])].filter((k) => !minus.has(k)).sort().join();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const permsChanged = !isSuper && effective.slice().sort().join() !== origEffective;
  const adjustments = isSuper ? 0 : data.permissions.filter((p) => (givenBy.has(p.key) ? removed.has(p.key) : added.has(p.key))).length;

  function toggle(key, checked) {
    if (givenBy.has(key)) {
      setRemoved((s) => {
        const n = new Set(s);
        if (checked) n.delete(key);
        else n.add(key);
        return n;
      });
    } else {
      setAdded((s) => {
        const n = new Set(s);
        if (checked) n.add(key);
        else n.delete(key);
        return n;
      });
    }
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      if (rolesChanged) await setPersonRoles(person.person_id, [...manual]);
      if (!isSuper && (permsChanged || rolesChanged)) await setPersonPermissions(person.person_id, effective);
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  const editable = data.can_manage && !isSuper;

  return (
    <Drawer
      title={person.name}
      subtitle={person.email}
      onClose={onClose}
      footer={
        data.can_manage && (
          <>
            <button type="button" className="btn-primary !px-5 !py-2 text-sm" disabled={(!rolesChanged && !permsChanged) || saving} onClick={save}>
              {saving ? "Saving…" : "Save"}
            </button>
            <button type="button" className="text-sm font-bold text-brand-navy underline" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          </>
        )
      }
    >
      <Section title="Their access comes from">
        <div className="flex flex-wrap items-center gap-2">
          {fromContributions.map((r) => (
            <span
              key={`c-${r.key}-${r.detail}`}
              title="Follows their contribution. Change their contribution to change this."
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-sky/20 px-3 py-1 text-sm font-bold text-brand-navy"
            >
              {r.name}
              <span className="text-xs font-semibold text-brand-taupe">· {r.detail === r.name ? "from their contribution" : `from ${r.detail}`}</span>
            </span>
          ))}
          {[...manual].map((key) => {
            const r = data.roles.find((x) => x.key === key);
            const locked = !data.can_manage || (key === "super_admin" && !data.is_super_admin);
            return (
              <span key={`m-${key}`} className="inline-flex items-center gap-1.5 rounded-full border border-brand-navy/30 bg-white px-3 py-1 text-sm font-bold text-brand-navy">
                {r?.name ?? key}
                <span className="text-xs font-semibold text-brand-taupe">· added by hand</span>
                {!locked && (
                  <button
                    type="button"
                    aria-label={`Remove ${r?.name ?? key}`}
                    disabled={saving}
                    onClick={() =>
                      setManual((s) => {
                        const n = new Set(s);
                        n.delete(key);
                        return n;
                      })
                    }
                    className="-mr-1 rounded-full p-0.5 text-brand-taupe hover:bg-brand-sand/20 hover:text-brand-navy"
                  >
                    <X size={13} />
                  </button>
                )}
              </span>
            );
          })}
          {fromContributions.length === 0 && manual.size === 0 && <span className="text-sm text-brand-taupe">No roles yet.</span>}
          {data.can_manage && (
            <select
              value=""
              disabled={saving}
              onChange={(e) => {
                const key = e.target.value;
                if (key)
                  setManual((s) => {
                    const n = new Set(s);
                    n.add(key);
                    return n;
                  });
              }}
              className="focus-ring rounded-full border border-dashed border-brand-navy/40 bg-white px-3 py-1 text-sm font-bold text-brand-navy"
              aria-label="Add a role"
            >
              <option value="">+ Add a role</option>
              {data.roles
                .filter((r) => !manual.has(r.key) && !fromContributions.some((c) => c.key === r.key))
                .filter((r) => r.key !== "super_admin" || data.is_super_admin)
                .map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.name}
                    {r.permissions.length ? ` (${r.permissions.length} permissions)` : ""}
                  </option>
                ))}
            </select>
          )}
        </div>
        <p className="mt-1.5 text-xs text-brand-taupe">
          Contribution roles follow their {data.school_year} contributions. Roles added by hand last until you remove them.
        </p>
      </Section>

      <Section title={`What they can do (${data.school_year})`}>
        {isSuper ? (
          <p className="mb-2 text-sm text-brand-taupe">Super Admin: always has every permission.</p>
        ) : (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-brand-taupe">
              Ticked from the roles above. Untick to take something away from just this person, or tick extras to add them ({data.school_year} only).
            </p>
            {editable && adjustments > 0 && (
              <button
                type="button"
                className="text-xs font-bold text-brand-navy underline"
                onClick={() => {
                  setAdded(new Set());
                  setRemoved(new Set());
                }}
              >
                Reset to their roles ({adjustments} {adjustments === 1 ? "change" : "changes"})
              </button>
            )}
          </div>
        )}
        <div className="space-y-3">
          {groupPermissions(data.permissions).map((g) => (
            <fieldset key={g.area}>
              <legend className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">{g.label}</legend>
              <ul className="mt-1 space-y-0.5">
                {g.items.map((p) => {
                  const fromRole = givenBy.get(p.key);
                  const isRemoved = !isSuper && fromRole && removed.has(p.key);
                  const isAdded = !isSuper && !fromRole && added.has(p.key);
                  return (
                    <li key={p.key}>
                      <label title={p.description ?? ""} className={`flex flex-wrap items-center gap-x-2 rounded-lg px-1 py-0.5 text-sm ${editable ? "hover:bg-brand-sand/10" : ""}`}>
                        <input type="checkbox" disabled={!editable || saving} checked={has(p.key)} onChange={(e) => toggle(p.key, e.target.checked)} />
                        <span className={isRemoved ? "text-brand-taupe line-through" : "text-brand-navy"}>{p.name}</span>
                        {isSuper ? null : isRemoved ? (
                          <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-extrabold uppercase text-red-700">Removed</span>
                        ) : isAdded ? (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold uppercase text-emerald-700">Added</span>
                        ) : fromRole ? (
                          <span className="text-xs text-brand-taupe">from {fromRole.join(", ")}</span>
                        ) : null}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          ))}
        </div>
      </Section>

    </Drawer>
  );
}

// ---------- Roles ----------

function RoleList({ roles, onOpen }) {
  const sorted = [...roles].sort((a, b) => b.permissions.length - a.permissions.length || a.name.localeCompare(b.name));
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {sorted.map((r) => {
        const people = new Set([...r.manual, ...r.from_contributions].map((p) => p.person_id)).size;
        return (
          <li key={r.key}>
            <button type="button" onClick={() => onOpen(r.key)} className="group h-full w-full rounded-2xl border border-brand-sand/40 bg-white p-4 text-left shadow-sm hover:border-brand-sky/60">
              <div className="flex items-start justify-between gap-2">
                <p className="font-extrabold text-brand-navy group-hover:underline">{r.name}</p>
                <span className="shrink-0 text-xs font-bold text-brand-taupe">
                  {people} {people === 1 ? "person" : "people"}
                </span>
              </div>
              {r.description && <p className="mt-0.5 text-sm text-brand-taupe">{r.description}</p>}
              <p className="mt-2 text-xs text-brand-taupe">
                {r.permissions.length === 0 ? "No admin permissions" : `${r.permissions.length} permissions`}
                {r.rules.length > 0 && ` · automatic with ${r.rules.map(ruleLabel).join(", ")}`}
              </p>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function RoleDrawer({ role, data, onClose, onSaved }) {
  const editable = data.is_super_admin && role.key !== "super_admin";
  const [perms, setPerms] = useState(() => new Set(role.permissions));
  const [titles, setTitles] = useState(() => role.rules.filter((r) => r.match_type === "title").map((r) => r.match_value));
  const [types, setTypes] = useState(() => role.rules.filter((r) => r.match_type === "contribution_type").map((r) => r.match_value));
  const [prefixes, setPrefixes] = useState(() => role.rules.filter((r) => r.match_type === "title_prefix").map((r) => r.match_value));
  const [newPrefix, setNewPrefix] = useState("");
  const [addTitle, setAddTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const permsChanged = [...perms].sort().join() !== [...role.permissions].sort().join();
  const origTitles = role.rules.filter((r) => r.match_type === "title").map((r) => r.match_value);
  const origTypes = role.rules.filter((r) => r.match_type === "contribution_type").map((r) => r.match_value);
  const origPrefixes = role.rules.filter((r) => r.match_type === "title_prefix").map((r) => r.match_value);
  const same = (a, b) => [...a].sort().join("|") === [...b].sort().join("|");
  const rulesChanged = !same(titles, origTitles) || !same(types, origTypes) || !same(prefixes, origPrefixes);

  async function save() {
    setSaving(true);
    setError("");
    try {
      if (permsChanged) await setRolePermissions(role.key, [...perms]);
      if (rulesChanged) await setRoleContributionRules(role.key, titles, types, prefixes);
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  const people = [
    ...role.from_contributions.map((p) => ({ ...p, how: `from ${p.contribution}` })),
    ...role.manual.map((p) => ({ ...p, how: "given by hand" })),
  ];

  return (
    <Drawer
      title={role.name}
      subtitle={role.description}
      onClose={onClose}
      footer={
        editable && (
          <>

          <button type="button" className="btn-primary !px-5 !py-2 text-sm" disabled={(!permsChanged && !rulesChanged) || saving} onClick={save}>
            {saving ? "Saving…" : "Save role"}
          </button>
          <button type="button" className="text-sm font-bold text-brand-navy underline" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          </>
        )
      }
    >
      <Section title={`People (${new Set(people.map((p) => p.person_id)).size})`}>
        {people.length === 0 ? (
          <p className="text-sm text-brand-taupe">No one has this role right now.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {people.map((p, i) => (
              <li key={`${p.person_id}-${i}`}>
                <span className="font-bold text-brand-navy">{p.name}</span> <span className="text-brand-taupe">· {p.how}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-1 text-xs text-brand-taupe">To give this role to someone by hand, use People → their name.</p>
      </Section>

      <Section title="Given automatically with">
        {role.key === "super_admin" ? (
          <p className="text-sm text-brand-taupe">Super Admin is only ever given by hand.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5">
              {types.map((t) => (
                <Chip key={`type-${t}`} onRemove={editable ? () => setTypes((x) => x.filter((v) => v !== t)) : null}>
                  Every {t} contribution
                </Chip>
              ))}
              {prefixes.map((t) => (
                <Chip key={`prefix-${t}`} onRemove={editable ? () => setPrefixes((x) => x.filter((v) => v !== t)) : null}>
                  Any contribution starting with “{t}”
                </Chip>
              ))}
              {titles.map((t) => (
                <Chip key={`title-${t}`} onRemove={editable ? () => setTitles((x) => x.filter((v) => v !== t)) : null}>
                  {t}
                </Chip>
              ))}
              {titles.length + types.length + prefixes.length === 0 && <p className="text-sm text-brand-taupe">No contributions. Only given by hand.</p>}
            </div>
            {editable && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <select value={addTitle} onChange={(e) => setAddTitle(e.target.value)} className="focus-ring max-w-full rounded-lg border border-brand-sand/60 bg-white px-2 py-1.5 text-sm text-brand-navy">
                  <option value="">Add a contribution…</option>
                  <optgroup label="Whole contribution type">
                    {data.contribution_types.filter((t) => !types.includes(t)).map((t) => (
                      <option key={`t:${t}`} value={`type:${t}`}>Every {t} contribution</option>
                    ))}
                  </optgroup>
                  <optgroup label={`One contribution (${data.school_year})`}>
                    {[...data.contribution_titles].sort().filter((t) => !titles.includes(t)).map((t) => (
                      <option key={`c:${t}`} value={`title:${t}`}>{t}</option>
                    ))}
                  </optgroup>
                </select>
                <button
                  type="button"
                  disabled={!addTitle}
                  className="btn-secondary !px-3 !py-1.5 text-sm"
                  onClick={() => {
                    const [kind, ...rest] = addTitle.split(":");
                    const value = rest.join(":");
                    if (kind === "type") setTypes((x) => [...x, value]);
                    else setTitles((x) => [...x, value]);
                    setAddTitle("");
                  }}
                >
                  Add
                </button>
                <span className="text-xs text-brand-taupe">or</span>
                <input
                  value={newPrefix}
                  onChange={(e) => setNewPrefix(e.target.value)}
                  placeholder="Name starts with…"
                  className="focus-ring w-40 rounded-lg border border-brand-sand/60 px-2 py-1.5 text-sm text-brand-navy"
                />
                <button
                  type="button"
                  disabled={newPrefix.trim().length < 3 || prefixes.includes(newPrefix.trim())}
                  className="btn-secondary !px-3 !py-1.5 text-sm"
                  onClick={() => {
                    setPrefixes((x) => [...x, newPrefix.trim()]);
                    setNewPrefix("");
                  }}
                >
                  Add
                </button>
              </div>
            )}
            {editable && <p className="mt-1 text-xs text-brand-taupe">"Starts with" keeps working when a contribution is renamed each year (for example "Camp").</p>}
          </>
        )}
      </Section>

      <Section title="What this role allows">
        {role.key === "super_admin" && <p className="mb-2 text-sm text-brand-taupe">Super Admin always has every permission.</p>}
        {!data.is_super_admin && <p className="mb-2 text-xs text-brand-taupe">Only a Super Admin can change what a role allows.</p>}
        <div className="space-y-3">
          {groupPermissions(data.permissions).map((g) => (
            <fieldset key={g.area}>
              <legend className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">{g.label}</legend>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                {g.items.map((p) => (
                  <label key={p.key} title={p.description ?? ""} className={`flex items-center gap-1.5 text-sm ${editable ? "" : "opacity-80"}`}>
                    <input
                      type="checkbox"
                      disabled={!editable || saving}
                      checked={role.key === "super_admin" || perms.has(p.key)}
                      onChange={(e) =>
                        setPerms((s) => {
                          const next = new Set(s);
                          if (e.target.checked) next.add(p.key);
                          else next.delete(p.key);
                          return next;
                        })
                      }
                    />
                    <span className="text-brand-navy">{p.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </Section>

    </Drawer>
  );
}

// ---------- pieces ----------

function ruleLabel(x) {
  if (x.match_type === "contribution_type") return `every ${x.match_value} contribution`;
  if (x.match_type === "title_prefix") return `contributions starting with “${x.match_value}”`;
  return x.match_value;
}

function Drawer({ title, subtitle, onClose, footer = null, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-brand-navy/35" />
      <aside role="dialog" aria-modal="true" aria-label={title} className="relative flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-brand-sand/30 px-6 py-4">
          <div className="min-w-0">
            <h2 className="brand-title text-2xl leading-tight text-brand-navy">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-brand-taupe">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="focus-ring -mr-2 rounded-lg p-1.5 text-brand-navy hover:bg-brand-sand/15" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center gap-3 border-t border-brand-sand/30 bg-stone-50 px-6 py-4">{footer}</div>}
      </aside>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-brand-taupe">{title}</h3>
      {children}
    </section>
  );
}

function Chip({ children, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-sky/20 px-2.5 py-1 text-xs font-bold text-brand-navy">
      {children}
      {onRemove && (
        <button type="button" aria-label="Remove" onClick={onRemove} className="rounded-full p-0.5 hover:bg-white/60">
          <X size={11} />
        </button>
      )}
    </span>
  );
}