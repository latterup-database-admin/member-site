import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, Search, UserPlus, X } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { usePermissions } from "../../contexts/PermissionContext";

// Admin Contributions → opportunity drawer → "Assign someone".
// Gives a contribution to a person (and their family) directly, without a member claim.

const PERIOD_LABELS = {
  fall: "Fall",
  spring: "Spring",
  fall_session_1: "Fall 1",
  fall_session_2: "Fall 2",
  spring_session_1: "Spring 1",
  spring_session_2: "Spring 2",
};

export default function AssignContribution({ opportunity, coverage, onAssigned }) {
  const { hasPermission } = usePermissions();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState(null);
  const [periods, setPeriods] = useState([]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const options = [
    ...(coverage?.youth ?? []).map((period) => ({ program: "youth", period })),
    ...(coverage?.junior ?? []).map((period) => ({ program: "junior", period })),
  ];
  const memberChooses = coverage?.choiceMode && coverage.choiceMode !== "all";
  const full = opportunity?.slots != null && opportunity?.spots_remaining != null && opportunity.spots_remaining <= 0;

  function start() {
    setOpen(true);
    setQuery("");
    setResults([]);
    setPicked(null);
    setPeriods(memberChooses ? [] : options.map(key));
    setNote("");
    setError("");
    setNotice("");
  }

  // Search as you type (after 2 letters).
  useEffect(() => {
    if (!open || picked) return undefined;
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return undefined;
    }
    let active = true;
    setSearching(true);
    const t = setTimeout(async () => {
      const { data, error: e } = await supabase.rpc("search_admin_contribution_candidates", { p_query: q });
      if (!active) return;
      setSearching(false);
      if (e) setError(e.message);
      else setResults(data ?? []);
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [query, open, picked]);

  async function save() {
    if (!picked) return setError("Choose who gets this contribution.");
    if (options.length && !periods.length) return setError("Choose at least one term or session.");
    if (!note.trim()) return setError("Add a note explaining how this was arranged.");
    setSaving(true);
    setError("");
    try {
      const chosen = options.filter((o) => periods.includes(key(o)));
      const { error: e } = await supabase.rpc("admin_record_contribution", {
        p_household_id: picked.household_id,
        p_opportunity_id: opportunity.id,
        p_person_id: picked.person_id,
        p_coverage: chosen.length === options.length ? null : chosen,
        p_notes: note.trim(),
      });
      if (e) throw e;
      setOpen(false);
      setNotice(`${picked.name} (${picked.household_name}) now has this contribution.`);
      await onAssigned?.();
    } catch (err) {
      setError(err.message || "The contribution could not be assigned.");
    } finally {
      setSaving(false);
    }
  }

  if (!hasPermission("admin.contributions.approve")) return null;

  if (!open) {
    return (
      <div className="mt-3">
        <button type="button" onClick={start} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-navy underline">
          <UserPlus size={15} /> Assign someone
        </button>
        {notice && <p role="status" className="mt-1.5 text-xs font-semibold text-emerald-700">{notice}</p>}
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-3 rounded-xl border border-brand-sky/40 bg-white p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-extrabold text-brand-navy">Assign this contribution</p>
        <button type="button" onClick={() => setOpen(false)} disabled={saving} className="rounded p-1 text-brand-taupe hover:text-brand-navy" aria-label="Cancel">
          <X size={16} />
        </button>
      </div>

      {full && (
        <p className="flex items-start gap-1.5 rounded-lg bg-brand-gold/15 px-2.5 py-2 text-xs text-brand-navy">
          <AlertTriangle size={14} className="mt-px shrink-0 text-brand-gold" />
          All {opportunity.slots} spots are filled. Assigning adds one more.
        </p>
      )}

      {/* Who */}
      {picked ? (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-brand-sky/10 px-3 py-2 text-sm">
          <span>
            <span className="font-bold text-brand-navy">{picked.name}</span>
            <span className="text-brand-taupe"> · {picked.household_name}</span>
          </span>
          <button type="button" onClick={() => setPicked(null)} className="text-xs font-bold text-brand-navy underline">Change</button>
        </div>
      ) : (
        <div>
          <label className="relative block">
            <span className="sr-only">Search for a person or family</span>
            <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-brand-taupe" />
            <input
              autoFocus
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                if (results.length === 1) setPicked(results[0]);
              }}
              placeholder="Search a name or family…"
              className="w-full rounded-lg border border-brand-sand/60 py-2 pl-8 pr-3 text-sm text-brand-navy"
            />
          </label>
          {searching && <p className="mt-1.5 flex items-center gap-1.5 text-xs text-brand-taupe"><Loader2 size={12} className="animate-spin" /> Searching…</p>}
          {!searching && query.trim().length >= 2 && results.length === 0 && <p className="mt-1.5 text-xs text-brand-taupe">No one found.</p>}
          {results.length > 0 && (
            <ul className="mt-1.5 max-h-48 divide-y divide-brand-sand/25 overflow-y-auto rounded-lg border border-brand-sand/40">
              {results.map((r) => (
                <li key={`${r.person_id}-${r.household_id}`}>
                  <button type="button" onClick={() => setPicked(r)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-brand-sand/10">
                    <span>
                      <span className="font-bold text-brand-navy">{r.name}</span>
                      <span className="text-brand-taupe"> · {r.household_name}</span>
                    </span>
                    {r.member_type === "youth" && <span className="text-[10px] font-extrabold uppercase text-brand-taupe">Youth</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* What it covers */}
      {options.length > 0 && (
        <fieldset>
          <legend className="text-xs font-bold text-brand-navy">
            Covers{memberChooses ? <span className="font-normal text-brand-taupe"> (members normally choose; pick what they're doing)</span> : ""}
          </legend>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {options.map((o) => (
              <label key={key(o)} className="flex items-center gap-1.5 text-sm text-brand-navy">
                <input
                  type="checkbox"
                  checked={periods.includes(key(o))}
                  onChange={(e) =>
                    setPeriods((list) => (e.target.checked ? [...list, key(o)] : list.filter((k) => k !== key(o))))
                  }
                />
                {o.program === "junior" ? "Junior" : "Youth"} · {PERIOD_LABELS[o.period] || o.period}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <label className="block text-xs font-bold text-brand-navy">
        Note <span className="font-normal text-brand-taupe">(required: how was this arranged?)</span>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Agreed by phone with the board on Dec 12"
          className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-sm font-normal text-brand-navy"
        />
      </label>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={saving || !picked} className="btn-primary !px-3 !py-1.5 text-sm">
          {saving ? "Assigning…" : "Assign"}
        </button>
        <button type="button" onClick={() => setOpen(false)} disabled={saving} className="text-sm font-bold text-brand-navy underline">
          Cancel
        </button>
      </div>
    </div>
  );
}

const key = (o) => `${o.program}:${o.period}`;

// "Remove" next to a name in the Assigned list. Asks for a reason, then marks the assignment cancelled.
export function RemoveAssignment({ assignment, onRemoved }) {
  const { hasPermission } = usePermissions();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!hasPermission("admin.contributions.approve")) return null;

  async function remove() {
    if (!reason.trim()) return setError("Add a reason.");
    setSaving(true);
    setError("");
    const { error: e } = await supabase.rpc("admin_remove_contribution", {
      p_assignment_id: assignment.assignment_id,
      p_reason: reason.trim(),
    });
    setSaving(false);
    if (e) return setError(e.message);
    setOpen(false);
    await onRemoved?.();
  }

  if (!open) {
    return (
      <button type="button" onClick={() => { setOpen(true); setReason(""); setError(""); }} className="text-xs font-bold text-[#9f3d39] underline">
        Remove
      </button>
    );
  }

  return (
    <div className="mt-1 basis-full space-y-2 rounded-lg border border-brand-junior/30 bg-brand-junior/5 p-2.5">
      <p className="text-xs text-brand-navy">
        Remove <strong>{assignment.person_name}</strong> from this position? It's kept in their history, and the role comes off their member card.
      </p>
      <input
        autoFocus
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault(); // don't submit the opportunity form around this
          remove();
        }}
        placeholder="Reason (required), e.g. stepped down Dec 2026"
        className="w-full rounded-lg border border-brand-sand/60 bg-white px-2.5 py-1.5 text-sm text-brand-navy"
      />
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      <div className="flex items-center gap-3">
        <button type="button" onClick={remove} disabled={saving} className="rounded-lg bg-[#9f3d39] px-3 py-1.5 text-xs font-extrabold text-white disabled:opacity-50">
          {saving ? "Removing…" : "Remove"}
        </button>
        <button type="button" onClick={() => setOpen(false)} disabled={saving} className="text-xs font-bold text-brand-navy underline">
          Cancel
        </button>
      </div>
    </div>
  );
}