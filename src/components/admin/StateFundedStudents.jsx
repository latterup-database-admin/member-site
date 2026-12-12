import { useEffect, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { supabase } from "../../lib/supabase";

// Students who pay state-funded prices for a school year.

export default function StateFundedStudents({ schoolYearId, canManage = false }) {
  const [students, setStudents] = useState(null);
  const [pricingOn, setPricingOn] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(null);

  async function load() {
    const [list, prices] = await Promise.all([
      supabase.rpc("get_admin_state_funded_students", { p_school_year_id: schoolYearId }),
      supabase.rpc("get_admin_class_prices", { p_school_year_id: schoolYearId }),
    ]);
    if (list.error) throw list.error;
    setStudents(list.data ?? []);
    setPricingOn(Boolean(prices.data?.state_funded_pricing_enabled));
  }

  useEffect(() => {
    if (schoolYearId) load().catch((e) => setError(e.message));
  }, [schoolYearId]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      const { data, error: e } = await supabase.rpc("search_admin_state_funding_students", {
        p_school_year_id: schoolYearId,
        p_query: query,
      });
      if (e) setError(e.message);
      else setResults(data ?? []);
    }, 250);
    return () => clearTimeout(t);
  }, [query, schoolYearId]);

  async function setFunded(studentId, funded) {
    setBusy(true);
    setError("");
    try {
      const { error: e } = await supabase.rpc("set_admin_state_funded_student", {
        p_school_year_id: schoolYearId,
        p_student_person_id: studentId,
        p_state_funded: funded,
      });
      if (e) throw e;
      await load();
      setResults((r) => r.map((s) => (s.student_person_id === studentId ? { ...s, state_funded: funded } : s)));
      setConfirmRemove(null);
    } catch (err) {
      setError(err.message || "That change could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  if (!schoolYearId) return null;
  const count = students?.length ?? 0;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-brand-navy">State-funded students</h2>
          <p className="mt-1 text-sm text-brand-taupe">
            Students who pay state-funded class prices this year.{" "}
            {pricingOn
              ? "State-funded pricing is on."
              : "State-funded pricing is off, so everyone pays out-of-pocket prices until it's turned on in Yearly Setup › Class Prices."}
          </p>
        </div>
        <span className="rounded-full bg-brand-sand/20 px-3 py-1 text-xs font-bold text-brand-navy">
          {students === null ? "…" : `${count} ${count === 1 ? "student" : "students"}`}
        </span>
      </div>

      <div className="rounded-2xl border border-brand-sand/40 bg-white p-5 shadow-sm">
        <div className="space-y-4">
          <p className="text-xs text-brand-taupe">
            A student's price is set when they register, so changes here don't affect classes already registered.
          </p>

          {canManage && (
            <div>
              <label className="flex items-center gap-2 rounded-xl border border-brand-sand/60 px-3 focus-within:border-brand-sky">
                <Search size={16} className="text-brand-taupe" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find a Junior or Youth student by name"
                  className="w-full bg-transparent py-2 text-sm text-brand-navy outline-none"
                />
              </label>
              {results.length > 0 && (
                <ul className="mt-2 divide-y divide-brand-sand/30 rounded-xl border border-brand-sand/40">
                  {results.map((s) => (
                    <li key={s.student_person_id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                      <span>
                        <span className="font-semibold text-brand-navy">{s.name}</span>
                        <span className="text-brand-taupe"> · {s.household_name || "No household"} · {s.member_type === "junior" ? "Junior" : "Youth"}</span>
                      </span>
                      {s.state_funded ? (
                        <span className="text-xs font-bold text-emerald-700">On the list</span>
                      ) : (
                        <button type="button" className="btn-secondary inline-flex items-center gap-1 !px-3 !py-1 text-xs" disabled={busy}
                          onClick={() => setFunded(s.student_person_id, true)}>
                          <Plus size={14} /> Add
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {count === 0 ? (
            <p className="text-sm text-brand-taupe">No state-funded students for this year yet. Search above to add one.</p>
          ) : (
            <ul className="divide-y divide-brand-sand/30 border-t border-brand-sand/30">
              {students.map((s) => (
                <li key={s.student_person_id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>
                    <span className="font-semibold text-brand-navy">{s.name}</span>
                    <span className="text-brand-taupe"> · {s.household_name || "No household"} · {s.member_type === "junior" ? "Junior" : "Youth"}</span>
                  </span>
                  {canManage && confirmRemove !== s.student_person_id && (
                    <button type="button" className="btn-icon-danger !p-1.5" aria-label={`Remove ${s.name}`} title="Remove"
                      disabled={busy} onClick={() => setConfirmRemove(s.student_person_id)}>
                      <Trash2 size={15} />
                    </button>
                  )}
                  {canManage && confirmRemove === s.student_person_id && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-800">
                      Remove from the list?
                      <button type="button" disabled={busy} onClick={() => setFunded(s.student_person_id, false)}
                        className="rounded-md bg-red-700 px-2 py-0.5 font-semibold text-white">Remove</button>
                      <button type="button" disabled={busy} onClick={() => setConfirmRemove(null)} className="font-semibold underline">Cancel</button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </div>
      </div>
    </section>
  );
}