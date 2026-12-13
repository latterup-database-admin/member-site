import { useState } from "react";
import { supabase } from "../../lib/supabase";

// Admin proposal review: the Youth class type (sets the base price). Editable until the proposal is decided.
// bare: no box of its own, for use inside a facts grid.

const TYPES = ["Core", "Elective", "Enrichment"];
const EDITABLE = ["submitted", "under_review", "revision_requested"];

export default function ProposalClassType({ proposal, canEdit = false, bare = false }) {
  const [value, setValue] = useState(proposal.proposed_category || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const box = bare ? "" : "rounded-xl border border-brand-sand/30 bg-brand-sand/5 p-3";
  const label = bare
    ? <p className="text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">Class type</p>
    : <p className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">Class type</p>;

  if (proposal.program !== "youth") {
    return (
      <div className={box}>
        {label}
        <p className="mt-1 text-sm font-semibold text-brand-navy">Junior (Junior base price)</p>
      </div>
    );
  }

  if (!canEdit || !EDITABLE.includes(proposal.status)) {
    return (
      <div className={box}>
        {label}
        <p className="mt-1 text-sm font-semibold text-brand-navy">{value || "Not chosen"}</p>
      </div>
    );
  }

  async function change(next) {
    const previous = value;
    setValue(next);
    setSaving(true);
    setError("");
    setSaved(false);
    const { error: e } = await supabase.rpc("set_admin_class_proposal_category", {
      p_class_proposal_id: proposal.id,
      p_category: next,
    });
    setSaving(false);
    if (e) {
      setValue(previous);
      setError(e.message);
    } else {
      proposal.proposed_category = next;
      setSaved(true);
    }
  }

  return (
    <div className={box}>
      {label}
      <select
        value={value}
        disabled={saving}
        onChange={(e) => e.target.value && change(e.target.value)}
        className="mt-1 w-full rounded-lg border border-brand-sand/60 bg-white px-2 py-1.5 text-sm font-semibold text-brand-navy"
      >
        {!value && <option value="">Choose…</option>}
        {TYPES.map((t) => (
          <option key={t} value={t}>{t}</option>
        ))}
      </select>
      {saved && <p className="mt-1 text-xs text-emerald-700">Saved</p>}
      {!value && !error && <p className="mt-1 text-xs text-brand-taupe">Required before approving.</p>}
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}