import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { supabase } from "../../lib/supabase";

// Class fee dates for a school year: when fees are due, and the refund deadlines.
// (Kept under its old file name so the Settings page needs no change.)
// Due dates: fees for fall and year-long classes / spring classes are due by the end of that day (Eastern).
// Refund deadlines: blank = default (the Friday after that semester's Junior Session 1 starts).

const inputClass = "mt-1 block rounded-lg border border-brand-sand/60 px-3 py-2 font-normal text-brand-navy";

function formatDay(value) {
  if (!value) return "";
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

export default function RefundDeadlineSettings({ schoolYearId, canManage = false }) {
  const [expanded, setExpanded] = useState(false);
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ fallDue: "", springDue: "", fallRefund: "", springRefund: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const { data: d, error: e } = await supabase.rpc("get_admin_class_fee_dates", { p_school_year_id: schoolYearId });
    if (e) throw e;
    setData(d);
    setForm({
      fallDue: d?.fall_fees_due_on ?? "",
      springDue: d?.spring_fees_due_on ?? "",
      fallRefund: d?.fall_refund_deadline ?? "",
      springRefund: d?.spring_refund_deadline ?? "",
    });
  }

  useEffect(() => {
    if (schoolYearId) load().catch((e) => setError(e.message));
  }, [schoolYearId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!schoolYearId) return null;

  const refund = (set, def) => (set ? formatDay(set) : def ? `${formatDay(def)} (default)` : "not set");
  const summary = data
    ? `Due: fall ${data.fall_fees_due_on ? formatDay(data.fall_fees_due_on) : "not set"}, spring ${data.spring_fees_due_on ? formatDay(data.spring_fees_due_on) : "not set"} · Refunds until: fall ${refund(data.fall_refund_deadline, data.fall_default)}, spring ${refund(data.spring_refund_deadline, data.spring_default)}`
    : "Loading…";

  async function handleSave() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { error: e } = await supabase.rpc("set_admin_class_fee_dates", {
        p_school_year_id: schoolYearId,
        p_fall_due: form.fallDue || null,
        p_spring_due: form.springDue || null,
        p_fall_refund: form.fallRefund || null,
        p_spring_refund: form.springRefund || null,
      });
      if (e) throw e;
      await load();
      setNotice("Class fee dates saved. Unpaid class fees for this year now use the new due dates.");
    } catch (err) {
      setError(err.message || "The dates could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <section className="rounded-2xl border border-brand-sand/40 bg-white p-5 shadow-sm">
      <button type="button" onClick={() => setExpanded((open) => !open)} aria-expanded={expanded} className="flex w-full items-center justify-between gap-4 text-left">
        <span>
          <span className="block text-lg font-extrabold text-brand-navy">Class Fee Dates</span>
          <span className="block text-sm text-brand-taupe">{summary}</span>
        </span>
        <ChevronDown size={20} className={`shrink-0 text-brand-navy transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>

      {expanded && (
        <div className="mt-4 space-y-5">
          <div>
            <h3 className="text-sm font-extrabold text-brand-navy">Fees due by</h3>
            <p className="mt-0.5 text-sm text-brand-taupe">
              Class fees are due by the end of this day (Eastern). After that they show as overdue on the family's Payments page.
            </p>
            <div className="mt-2 flex flex-wrap items-end gap-6">
              <label className="text-sm font-semibold text-brand-navy">
                Fall and year-long classes
                <input type="date" value={form.fallDue} disabled={!canManage} onChange={set("fallDue")} className={inputClass} />
              </label>
              <label className="text-sm font-semibold text-brand-navy">
                Spring classes
                <input type="date" value={form.springDue} disabled={!canManage} onChange={set("springDue")} className={inputClass} />
              </label>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-extrabold text-brand-navy">Refund deadlines</h3>
            <p className="mt-0.5 text-sm text-brand-taupe">
              Families who withdraw a student by the deadline (11:59 PM ET) get the class fee back. Leave blank to use the default: the Friday after
              that semester's Junior Session 1 starts.
            </p>
            <div className="mt-2 flex flex-wrap items-end gap-6">
              <label className="text-sm font-semibold text-brand-navy">
                Fall and year-long classes
                <input type="date" value={form.fallRefund} disabled={!canManage} onChange={set("fallRefund")} className={inputClass} />
                {!form.fallRefund && data?.fall_default && <span className="mt-1 block text-xs font-normal text-brand-taupe">Default: {formatDay(data.fall_default)}</span>}
              </label>
              <label className="text-sm font-semibold text-brand-navy">
                Spring classes
                <input type="date" value={form.springRefund} disabled={!canManage} onChange={set("springRefund")} className={inputClass} />
                {!form.springRefund && data?.spring_default && (
                  <span className="mt-1 block text-xs font-normal text-brand-taupe">Default: {formatDay(data.spring_default)}</span>
                )}
              </label>
            </div>
          </div>

          {canManage && (
            <button type="button" className="btn-primary" disabled={saving} onClick={handleSave}>
              {saving ? "Saving…" : "Save dates"}
            </button>
          )}
          {notice && <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </div>
      )}
    </section>
  );
}