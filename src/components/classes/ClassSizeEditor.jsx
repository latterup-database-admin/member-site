import { useState } from "react";
import { Pencil } from "lucide-react";
import { supabase } from "../../lib/supabase";

// Teacher's class page: change the class size any time, or choose No limit.
// A number can't go below who's already enrolled. More seats go to the waitlist right away.

export default function ClassSizeEditor({ classOfferingId, maxEnrollment, enrolledCount = 0, canEdit = true, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [unlimited, setUnlimited] = useState(maxEnrollment == null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function startEditing() {
    setUnlimited(maxEnrollment == null);
    setValue(String(maxEnrollment ?? Math.max(enrolledCount, 1)));
    setError("");
    setNotice("");
    setEditing(true);
  }

  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      let size = null;
      if (!unlimited) {
        size = Number(value);
        if (!Number.isInteger(size) || size < 1) throw new Error("Class size must be a whole number, 1 or more.");
        if (size < enrolledCount) throw new Error(`Class size can't be lower than the ${enrolledCount} students already enrolled.`);
      }
      const { data, error: e } = await supabase.rpc("set_my_class_max_enrollment", {
        p_class_offering_id: classOfferingId,
        p_max_enrollment: size,
      });
      if (e) throw e;
      const added = Number(data?.added_from_waitlist || 0);
      const offers = Number(data?.offers_open || 0);
      setNotice(
        (size == null ? "This class now has no limit." : `Class size is now ${size}.`) +
          (added ? ` ${added} ${added === 1 ? "student was" : "students were"} added from the waitlist.` : "") +
          (offers ? " The next student on the waitlist has been offered a seat." : ""),
      );
      setEditing(false);
      await onSaved?.(data);
    } catch (err) {
      setError(err.message || "Class size could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="text-sm">
      {!editing ? (
        <p className="flex flex-wrap items-center gap-2 text-brand-navy">
          <span className="font-bold">Class size:</span>
          <span>
            {maxEnrollment == null
              ? `No limit · ${enrolledCount} enrolled`
              : `${enrolledCount} of ${maxEnrollment} seats filled`}
          </span>
          {canEdit && (
            <button type="button" onClick={startEditing}
              className="inline-flex items-center gap-1 text-xs font-bold text-brand-navy underline">
              <Pencil size={12} /> Change
            </button>
          )}
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 font-bold text-brand-navy">
            Class size
            <input
              type="number"
              min={Math.max(1, enrolledCount)}
              step="1"
              disabled={unlimited}
              value={unlimited ? "" : value}
              placeholder={unlimited ? "No limit" : ""}
              onChange={(e) => setValue(e.target.value)}
              className="w-24 rounded-lg border border-brand-sand/60 px-2 py-1.5 font-normal text-brand-navy disabled:bg-stone-100"
            />
          </label>
          <label className="flex items-center gap-2 text-brand-navy">
            <input type="checkbox" checked={unlimited} onChange={(e) => setUnlimited(e.target.checked)} />
            No limit
          </label>
          <button type="button" className="btn-primary !px-3 !py-1.5 text-xs" disabled={saving} onClick={save}>
            {saving ? "Saving…" : "Save"}
          </button>
          <button type="button" className="text-xs font-bold underline" disabled={saving} onClick={() => { setEditing(false); setError(""); }}>
            Cancel
          </button>
          <span className="w-full text-xs text-brand-taupe">
            {enrolledCount} enrolled now. Extra seats go to students on the waitlist right away.
          </span>
        </div>
      )}
      {notice && <p role="status" className="mt-1 text-xs font-semibold text-emerald-700">{notice}</p>}
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}