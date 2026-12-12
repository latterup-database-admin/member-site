import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { money } from "../../lib/classPrice";

// Base class prices for a school year, out-of-pocket and state-funded,
// plus the switch that turns state-funded pricing on for members.

const GROUPS = [
  ["youth_core", "Youth Core"],
  ["youth_elective", "Youth Elective"],
  ["youth_enrichment", "Youth Enrichment"],
  ["junior", "Junior"],
];
const TIERS = [
  ["standard", "Out-of-pocket"],
  ["state_funded", "State-funded"],
];

const toForm = (d) =>
  Object.fromEntries(
    TIERS.map(([tier]) => [
      tier,
      Object.fromEntries(GROUPS.map(([g]) => [g, d?.[tier]?.[g] != null ? String(Number(d[tier][g])) : "0"])),
    ]),
  );

export default function ClassPricingSettings({ schoolYearId, canManage = false }) {
  const [expanded, setExpanded] = useState(false);
  const [data, setData] = useState(null);
  const [form, setForm] = useState(toForm(null));
  const [fundedOn, setFundedOn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function apply(d) {
    setData(d);
    setForm(toForm(d));
    setFundedOn(Boolean(d?.state_funded_pricing_enabled));
  }

  useEffect(() => {
    if (!schoolYearId) return;
    supabase
      .rpc("get_admin_class_prices", { p_school_year_id: schoolYearId })
      .then(({ data: d, error: e }) => (e ? setError(e.message) : apply(d)));
  }, [schoolYearId]);

  if (!schoolYearId) return null;

  const summary = data
    ? `${GROUPS.map(([g, label]) => `${label.replace("Youth ", "")} ${money(data.standard?.[g])}`).join(" · ")}` +
      (data.state_funded_pricing_enabled ? " · State-funded pricing on" : "")
    : "Loading…";

  async function handleSave() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const prices = {};
      for (const [tier] of TIERS) {
        prices[tier] = {};
        for (const [g] of GROUPS) {
          const v = form[tier][g];
          if (v === "" || Number.isNaN(Number(v)) || Number(v) < 0) throw new Error("Prices must be zero or more.");
          prices[tier][g] = Number(v);
        }
      }
      const { data: d, error: e } = await supabase.rpc("set_admin_class_prices", {
        p_school_year_id: schoolYearId,
        p_prices: prices,
        p_state_funded_enabled: fundedOn,
      });
      if (e) throw e;
      apply(d);
      setNotice("Class prices saved. Classes for this year now use these prices; charges already made don't change.");
    } catch (err) {
      setError(err.message || "Class prices could not be saved.");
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
          <span className="block text-lg font-extrabold text-brand-navy">Class Prices</span>
          <span className="block text-sm text-brand-taupe">{summary}</span>
        </span>
        <ChevronDown size={20} className={`shrink-0 text-brand-navy transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>

      {expanded && (
        <div className="mt-4">
          <p className="text-sm text-brand-taupe">
            The base price for each class. A teacher's materials fee is added on top. Changing a price updates this
            year's classes for new registrations; charges already made stay the same.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="text-sm">
              <thead>
                <tr className="text-left text-xs font-extrabold uppercase tracking-wide text-brand-taupe">
                  <th className="py-2 pr-6">Class type</th>
                  {TIERS.map(([tier, label]) => (
                    <th key={tier} className="py-2 pr-6">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {GROUPS.map(([g, label]) => (
                  <tr key={g} className="border-t border-brand-sand/30">
                    <td className="py-2 pr-6 font-semibold text-brand-navy">{label}</td>
                    {TIERS.map(([tier]) => (
                      <td key={tier} className="py-2 pr-6">
                        <span className="inline-flex items-center rounded-lg border border-brand-sand/60 bg-white px-2 focus-within:border-brand-sky">
                          <span className="text-brand-taupe">$</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            disabled={!canManage}
                            aria-label={`${label} ${tier === "standard" ? "out-of-pocket" : "state-funded"} price`}
                            value={form[tier][g]}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, [tier]: { ...f[tier], [g]: e.target.value } }))
                            }
                            className="w-20 bg-transparent px-1 py-1.5 text-brand-navy outline-none"
                          />
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <label className="mt-4 flex items-start gap-3 rounded-xl border border-brand-sand/40 p-3">
            <input
              type="checkbox"
              className="mt-1"
              disabled={!canManage}
              checked={fundedOn}
              onChange={(e) => setFundedOn(e.target.checked)}
            />
            <span className="text-sm">
              <span className="block font-bold text-brand-navy">Turn on state-funded pricing</span>
              <span className="block text-brand-taupe">
                While off, members don't see state-funded prices and every student pays out-of-pocket prices. While on,
                students marked state-funded (Admin › Registration) pay the state-funded price.
              </span>
            </span>
          </label>

          {canManage && (
            <button type="button" className="btn-primary mt-4" disabled={saving} onClick={handleSave}>
              {saving ? "Saving…" : "Save Prices"}
            </button>
          )}
          {notice && (
            <p role="status" className="mt-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</p>
          )}
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        </div>
      )}
    </section>
  );
}