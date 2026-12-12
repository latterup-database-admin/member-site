import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { supabase } from "../../lib/supabase";

// Default class sizes for a school year. Proposals start with these; teachers can change their own class later.

const inputClass = "mt-1 block w-28 rounded-lg border border-brand-sand/60 px-3 py-2 font-normal text-brand-navy";

export default function ClassSizeSettings({ schoolYearId, canManage = false }) {
  const [expanded, setExpanded] = useState(false);
  const [data, setData] = useState(null);
  const [junior, setJunior] = useState("");
  const [youth, setYouth] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function apply(d) {
    setData(d);
    setJunior(String(d?.junior ?? ""));
    setYouth(String(d?.youth ?? ""));
  }

  useEffect(() => {
    if (!schoolYearId) return;
    supabase
      .rpc("get_admin_class_size_defaults", { p_school_year_id: schoolYearId })
      .then(({ data: d, error: e }) => (e ? setError(e.message) : apply(d)));
  }, [schoolYearId]);

  if (!schoolYearId) return null;

  async function handleSave() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { data: d, error: e } = await supabase.rpc("set_admin_class_size_defaults", {
        p_school_year_id: schoolYearId,
        p_junior: Number(junior),
        p_youth: Number(youth),
      });
      if (e) throw e;
      apply(d);
      setNotice("Class size defaults saved.");
    } catch (err) {
      setError(err.message || "Class size defaults could not be saved.");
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
          <span className="block text-lg font-extrabold text-brand-navy">Class Size Defaults</span>
          <span className="block text-sm text-brand-taupe">
            {data ? `Junior ${data.junior} · Youth ${data.youth} students` : "Loading…"}
          </span>
        </span>
        <ChevronDown size={20} className={`shrink-0 text-brand-navy transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>

      {expanded && (
        <div className="mt-4">
          <p className="text-sm text-brand-taupe">
            New class proposals start with these sizes, and approval uses them when a proposal leaves the size blank.
            Teachers can change the size of their own classes at any time. Changing these doesn't change existing classes.
          </p>
          <div className="mt-4 flex flex-wrap items-end gap-6">
            <label className="text-sm font-semibold text-brand-navy">
              Junior classes
              <input type="number" min="1" step="1" value={junior} disabled={!canManage}
                onChange={(e) => setJunior(e.target.value)} className={inputClass} />
            </label>
            <label className="text-sm font-semibold text-brand-navy">
              Youth classes
              <input type="number" min="1" step="1" value={youth} disabled={!canManage}
                onChange={(e) => setYouth(e.target.value)} className={inputClass} />
            </label>
            {canManage && (
              <button type="button" className="btn-primary" disabled={saving} onClick={handleSave}>
                {saving ? "Saving…" : "Save Sizes"}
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