import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { supabase } from "../../lib/supabase";

// Class-fee refund deadlines for a school year. Blank = default
// (the Friday after that semester's Junior Session 1 starts).

const inputClass =
  "mt-1 block rounded-lg border border-brand-sand/60 px-3 py-2 font-normal text-brand-navy";

function formatDay(value) {
  if (!value) return "";
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "short", month: "long", day: "numeric", year: "numeric",
  });
}

export default function RefundDeadlineSettings({ schoolYearId, canManage = false }) {
  const [expanded, setExpanded] = useState(false);
  const [data, setData] = useState(null);
  const [fall, setFall] = useState("");
  const [spring, setSpring] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const { data: d, error: e } = await supabase.rpc("get_admin_refund_deadlines", { p_school_year_id: schoolYearId });
    if (e) throw e;
    setData(d);
    setFall(d?.fall_refund_deadline ?? "");
    setSpring(d?.spring_refund_deadline ?? "");
  }

  useEffect(() => {
    if (schoolYearId) load().catch((e) => setError(e.message));
  }, [schoolYearId]);

  if (!schoolYearId) return null;

  const effective = (set, def) => (set ? formatDay(set) : def ? `${formatDay(def)} (default)` : "Not set");
  const summary = data
    ? `Fall ${effective(data.fall_refund_deadline, data.fall_default)} · Spring ${effective(data.spring_refund_deadline, data.spring_default)}`
    : "Loading…";

  async function handleSave() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { error: e } = await supabase.rpc("set_admin_refund_deadlines", {
        p_school_year_id: schoolYearId,
        p_fall: fall || null,
        p_spring: spring || null,
      });
      if (e) throw e;
      await load();
      setNotice("Refund deadlines saved.");
    } catch (err) {
      setError(err.message || "Refund deadlines could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-brand-sand/40 bg-white p-5 shadow-sm">
      <button
        type="button"
        onClick={() => setExpanded((open) => !open)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-4 text-left"
      >
        <span>
          <span className="block text-lg font-extrabold text-brand-navy">Class Fee Refund Deadlines</span>
          <span className="block text-sm text-brand-taupe">{summary}</span>
        </span>
        <ChevronDown size={20} className={`shrink-0 text-brand-navy transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>

      {expanded && (
        <div className="mt-4">
          <p className="text-sm text-brand-taupe">
            Families who withdraw a student by the deadline (11:59 PM ET) get the class fee back. The fall date also
            covers year-long classes. Leave a date blank to use the default: the Friday after that semester's Junior
            Session 1 starts.
          </p>

          <div className="mt-4 flex flex-wrap items-end gap-6">
            <label className="text-sm font-semibold text-brand-navy">
              Fall and year-long classes
              <input type="date" value={fall} disabled={!canManage} onChange={(e) => setFall(e.target.value)} className={inputClass} />
              {!fall && data?.fall_default && (
                <span className="mt-1 block text-xs font-normal text-brand-taupe">Default: {formatDay(data.fall_default)}</span>
              )}
            </label>
            <label className="text-sm font-semibold text-brand-navy">
              Spring classes
              <input type="date" value={spring} disabled={!canManage} onChange={(e) => setSpring(e.target.value)} className={inputClass} />
              {!spring && data?.spring_default && (
                <span className="mt-1 block text-xs font-normal text-brand-taupe">Default: {formatDay(data.spring_default)}</span>
              )}
            </label>
            {canManage && (
              <button type="button" className="btn-primary" disabled={saving} onClick={handleSave}>
                {saving ? "Saving…" : "Save Deadlines"}
              </button>
            )}
          </div>

          {notice && (
            <p role="status" className="mt-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</p>
          )}
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        </div>
      )}
    </section>
  );
}