import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  loadAdminYearLongOfferings,
  setAdminOfferingSpringRegistration,
} from "../../data/adminRegistration";
import { formatClassMeetingRow } from "../../lib/classTime";

// Year-long classes members may join during a "Spring classes" registration period.
export default function SpringRegistrationClasses({ canManage, onOpenCountChange }) {
  const [rows, setRows] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    loadAdminYearLongOfferings()
      .then(setRows)
      .catch((e) => setError(e.message));
  }, []);

  async function toggle(row) {
    setBusyId(row.id);
    setError("");
    try {
      await setAdminOfferingSpringRegistration(row.id, !row.open_for_spring_registration);
      setRows((cur) =>
        cur.map((r) => (r.id === row.id ? { ...r, open_for_spring_registration: !r.open_for_spring_registration } : r)),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  const openCount = rows?.filter((r) => r.open_for_spring_registration).length ?? 0;
  // Let the page show the count on the spring registration period too.
  useEffect(() => {
    onOpenCountChange?.(rows ? openCount : null);
  }, [rows, openCount, onOpenCountChange]);
  const visible = showAll ? rows ?? [] : (rows ?? []).filter((r) => r.open_for_spring_registration);

  return (
    <section id="spring-classes" className="scroll-mt-24">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-brand-navy">Year-long classes open for spring registration</h2>
          <p className="mt-1 text-sm text-brand-taupe">
            During a "Spring classes" period, members can register for spring classes and the year-long classes
            turned on here.
          </p>
        </div>
        {rows && rows.length > 0 && (
          <button type="button" onClick={() => setShowAll((v) => !v)} className="text-sm font-semibold text-brand-navy underline">
            {showAll ? `Show only open (${openCount})` : `Show all ${rows.length} year-long classes`}
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-brand-sand/40 bg-white shadow-sm">
        {error && <p className="px-5 pt-4 text-sm font-semibold text-red-700">{error}</p>}
        {rows === null && !error && <p className="p-5 text-sm text-brand-taupe">Loading…</p>}
        {rows?.length === 0 && <p className="p-5 text-sm text-brand-taupe">No published year-long classes this year.</p>}
        {rows?.length > 0 && visible.length === 0 && (
          <p className="p-5 text-sm text-brand-taupe">
            None yet. Choose <strong>Show all</strong> to turn classes on.
          </p>
        )}

        <ul className="divide-y divide-brand-sand/30">
          {visible.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-4 px-5 py-3">
              <div className="min-w-0">
                <p className="font-semibold text-brand-navy">{row.title}</p>
                <p className="text-xs text-brand-taupe">
                  {[row.catalog_group, row.meetings?.map((m) => formatClassMeetingRow(m, { shortDays: true })).join("; ")]
                    .filter(Boolean)
                    .join(" · ") || "No set meeting time"}
                </p>
              </div>
              <label className={`inline-flex shrink-0 items-center gap-2 text-sm font-semibold ${canManage ? "cursor-pointer" : ""} text-brand-navy`}>
                {busyId === row.id && <Loader2 size={14} className="animate-spin" />}
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={row.open_for_spring_registration}
                  disabled={!canManage || busyId === row.id}
                  onChange={() => toggle(row)}
                />
                Open for spring
              </label>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}