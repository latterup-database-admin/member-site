import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { setAdminSchoolYearDues } from "../../data/adminSchoolYearSettings";

const inputClass =
  "mt-1 block rounded-lg border border-brand-sand/60 px-3 py-2 font-normal text-brand-navy";

function formatDay(value) {
  if (!value) return "";
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export default function DuesSettings({ year, canManage = false, onSaved }) {
  const [expanded, setExpanded] = useState(false);
  const [earlyAmount, setEarlyAmount] = useState(year?.dues_early_amount ?? "");
  const [regularAmount, setRegularAmount] = useState(year?.dues_regular_amount ?? "");
  const [earlyLastDay, setEarlyLastDay] = useState(year?.dues_early_last_day ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  if (!year) return null;

  const valid =
    earlyAmount !== "" && regularAmount !== "" &&
    Number(earlyAmount) >= 0 && Number(regularAmount) >= 0;

  const summary =
    year.dues_early_amount != null && year.dues_regular_amount != null
      ? `$${Number(year.dues_early_amount).toFixed(2)} early-bird${
          year.dues_early_last_day ? ` (through ${formatDay(year.dues_early_last_day)})` : " (no deadline set)"
        } · $${Number(year.dues_regular_amount).toFixed(2)} regular`
      : "Not set";

  async function handleSave() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await setAdminSchoolYearDues({
        schoolYearId: year.id,
        earlyAmount,
        regularAmount,
        earlyLastDay,
      });
      setNotice("Enrollment fees saved. Unpaid fees update to the current price when a family pays.");
      await onSaved?.();
    } catch (err) {
      setError(err.message || "Enrollment fees could not be saved.");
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
          <span className="block text-lg font-extrabold text-brand-navy">Membership Dues</span>
          <span className="block text-sm text-brand-taupe">{summary}</span>
        </span>
        <ChevronDown
          size={20}
          className={`shrink-0 text-brand-navy transition-transform ${expanded ? "rotate-180" : ""}`}
        />
      </button>

      {expanded && (
        <div className="mt-4">
          <p className="text-sm text-brand-taupe">
            Families pay the early-bird fee when every other enrollment requirement is complete
            and they pay by the last early-bird day (11:59 PM ET). Otherwise they pay the regular fee.
          </p>

          <div className="mt-4 flex flex-wrap items-end gap-6">
            <label className="text-sm font-semibold text-brand-navy">
              Early-bird fee ($)
              <input
                type="number" min="0" step="0.01"
                value={earlyAmount}
                disabled={!canManage}
                onChange={(e) => setEarlyAmount(e.target.value)}
                className={`${inputClass} w-32`}
              />
            </label>
            <label className="text-sm font-semibold text-brand-navy">
              Last early-bird day
              <input
                type="date"
                value={earlyLastDay}
                disabled={!canManage}
                onChange={(e) => setEarlyLastDay(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="text-sm font-semibold text-brand-navy">
              Regular fee ($)
              <input
                type="number" min="0" step="0.01"
                value={regularAmount}
                disabled={!canManage}
                onChange={(e) => setRegularAmount(e.target.value)}
                className={`${inputClass} w-32`}
              />
            </label>
            {canManage && (
              <button type="button" className="btn-primary" disabled={!valid || saving} onClick={handleSave}>
                {saving ? "Saving…" : "Save Fees"}
              </button>
            )}
          </div>

          {notice && (
            <p role="status" className="mt-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
              {notice}
            </p>
          )}
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        </div>
      )}
    </section>
  );
}