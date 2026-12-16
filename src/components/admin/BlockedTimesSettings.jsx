import { useEffect, useState } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { loadScheduleLoad, saveBlockedTimes } from "../../data/classSchedule";
import { DAY_NAMES, timeLabel, toMinutes } from "../../lib/scheduleBalance";

// Times with no classes (e.g. Wednesdays 2–3 PM ET). Teachers can't propose a class in these hours,
// and the admin Schedule grid marks them.

const inputClass = "mt-1 block rounded-lg border border-brand-sand/60 bg-white px-2.5 py-2 text-sm font-normal text-brand-navy";

const summary = (rows) =>
  rows.length
    ? rows.map((r) => `${DAY_NAMES[r.day_of_week]}s ${timeLabel(toMinutes(r.start_time))}–${timeLabel(toMinutes(r.end_time))}`).join(" · ")
    : "None";

export default function BlockedTimesSettings({ schoolYearId, canManage = false }) {
  const [expanded, setExpanded] = useState(false);
  const [rows, setRows] = useState(null);
  const [saved, setSaved] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!schoolYearId) return;
    loadScheduleLoad(schoolYearId)
      .then((d) => {
        const list = (d?.blocked ?? []).map(({ day_of_week, start_time, end_time, label }) => ({ day_of_week, start_time, end_time, label: label || "" }));
        setRows(list);
        setSaved(list);
      })
      .catch((e) => setError(e.message));
  }, [schoolYearId]);

  if (!schoolYearId) return null;

  function patch(i, field, value) {
    setRows((cur) => cur.map((r, n) => (n === i ? { ...r, [field]: value } : r)));
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (rows.some((r) => !r.start_time || !r.end_time || toMinutes(r.end_time) <= toMinutes(r.start_time))) {
        throw new Error("Each time needs an end after its start.");
      }
      await saveBlockedTimes(schoolYearId, rows);
      setSaved(rows);
      setNotice("No-class times saved.");
    } catch (err) {
      setError(err.message || "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-brand-sand/40 bg-white p-5 shadow-sm">
      <button type="button" onClick={() => setExpanded((o) => !o)} aria-expanded={expanded} className="flex w-full items-center justify-between gap-4 text-left">
        <span>
          <span className="block text-lg font-extrabold text-brand-navy">No-Class Times</span>
          <span className="block text-sm text-brand-taupe">{rows ? summary(saved) : "Loading…"}</span>
        </span>
        <ChevronDown size={20} className={`shrink-0 text-brand-navy transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>

      {expanded && rows && (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-brand-taupe">
            Hours each week when no classes meet (Eastern Time). Teachers can't propose a class in these hours, and
            the class Schedule grid marks them.
          </p>
          {rows.length === 0 && <p className="text-sm text-brand-taupe">No times yet.</p>}
          {rows.map((r, i) => (
            <div key={i} className="flex flex-wrap items-end gap-3 rounded-xl border border-brand-sand/40 bg-brand-sand/5 p-3">
              <label className="text-xs font-bold text-brand-navy">
                Day
                <select value={r.day_of_week} disabled={!canManage} onChange={(e) => patch(i, "day_of_week", Number(e.target.value))} className={inputClass}>
                  {[1, 2, 3, 4].map((d) => <option key={d} value={d}>{DAY_NAMES[d]}</option>)}
                </select>
              </label>
              <label className="text-xs font-bold text-brand-navy">
                From
                <input type="time" value={r.start_time} disabled={!canManage} onChange={(e) => patch(i, "start_time", e.target.value)} className={inputClass} />
              </label>
              <label className="text-xs font-bold text-brand-navy">
                To
                <input type="time" value={r.end_time} disabled={!canManage} onChange={(e) => patch(i, "end_time", e.target.value)} className={inputClass} />
              </label>
              <label className="min-w-[10rem] flex-1 text-xs font-bold text-brand-navy">
                Label (optional)
                <input type="text" value={r.label} disabled={!canManage} placeholder="No classes" onChange={(e) => patch(i, "label", e.target.value)} className={`${inputClass} w-full`} />
              </label>
              {canManage && (
                <button type="button" onClick={() => setRows((cur) => cur.filter((_, n) => n !== i))} className="btn-icon-danger" aria-label="Remove this time">
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
          {canManage && (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => setRows((cur) => [...cur, { day_of_week: 3, start_time: "14:00", end_time: "15:00", label: "" }])} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-navy">
                <Plus size={16} /> Add a time
              </button>
              <button type="button" className="btn-primary ml-auto" disabled={saving} onClick={handleSave}>
                {saving ? "Saving…" : "Save Times"}
              </button>
            </div>
          )}
          {notice && <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </div>
      )}
    </section>
  );
}