import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { supabase } from "../../lib/supabase";

// Admin: change a class's teacher, add a co-teacher, or remove a co-teacher, for chosen sessions.
// Sessions that haven't ended are picked by default, so past sessions keep the teacher who taught them.

const PERIOD = {
  fall: "Fall", spring: "Spring", year_long: "Year Long",
  fall_session_1: "Fall Session 1", fall_session_2: "Fall Session 2",
  spring_session_1: "Spring Session 1", spring_session_2: "Spring Session 2",
};
const roleLabel = (r) => (r === "co_teacher" ? "co-teacher" : "teacher");

export default function ChangeTeacherDialog({ classOfferingId, onClose, onSaved }) {
  const [data, setData] = useState(null);
  const [mode, setMode] = useState("replace"); // replace | add | remove
  const [fromId, setFromId] = useState("");
  const [toPerson, setToPerson] = useState(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [sessionIds, setSessionIds] = useState([]);
  const [creditId, setCreditId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function load() {
    const { data: d, error: e } = await supabase.rpc("get_admin_class_teachers", { p_class_offering_id: classOfferingId });
    if (e) throw e;
    setData(d);
    const general = (d.teaching_opportunities || []).find((o) => /teaching contribution/i.test(o.title));
    setCreditId(general?.id || "");
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [classOfferingId]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && !saving && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [saving, onClose]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      const { data: r, error: e } = await supabase.rpc("search_admin_teacher_candidates", { p_query: query });
      if (e) setError(e.message);
      else setResults(r ?? []);
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  const sessions = data?.sessions ?? [];

  // Everyone teaching any session, for the "current teacher" choice.
  const people = useMemo(() => {
    const map = new Map();
    for (const s of sessions) for (const i of s.instructors) if (!map.has(i.person_id)) map.set(i.person_id, i);
    return [...map.values()];
  }, [sessions]);
  const coTeachers = people.filter((p) => sessions.some((s) => s.instructors.some((i) => i.person_id === p.person_id && i.role === "co_teacher")));

  // Default sessions: not ended, and (when replacing/removing) taught by the chosen person.
  useEffect(() => {
    const has = (s) => !fromId || s.instructors.some((i) => i.person_id === fromId);
    setSessionIds(sessions.filter((s) => !s.ended && (mode === "add" || has(s))).map((s) => s.class_offering_id));
  }, [data, mode, fromId]);

  useEffect(() => {
    setFromId(mode === "replace" ? people.find((p) => p.role === "primary_teacher")?.person_id || "" : "");
    setToPerson(null);
    setQuery("");
    setDone("");
    setError("");
  }, [mode, data]);

  const needsFrom = mode !== "add";
  const needsTo = mode !== "remove";
  const fromSessions = (id) => sessions.filter((s) => s.instructors.some((i) => i.person_id === id));
  const ready = sessionIds.length > 0 && (!needsFrom || fromId) && (!needsTo || toPerson);

  async function save() {
    setSaving(true);
    setError("");
    try {
      const { error: e } = await supabase.rpc("change_admin_class_teacher", {
        p_class_offering_ids: sessionIds,
        p_from_person_id: needsFrom ? fromId : null,
        p_to_person_id: needsTo ? toPerson.person_id : null,
        p_role: mode === "add" ? "co_teacher" : null,
        p_contribution_opportunity_id: needsTo && creditId ? creditId : null,
      });
      if (e) throw e;
      const fromName = people.find((p) => p.person_id === fromId)?.name;
      setDone(
        mode === "replace"
          ? `${toPerson.name} now teaches ${sessionIds.length} ${sessionIds.length === 1 ? "session" : "sessions"} in place of ${fromName}.`
          : mode === "add"
            ? `${toPerson.name} was added as a co-teacher.`
            : `${fromName} was removed.`,
      );
      await load();
      await onSaved?.();
    } catch (err) {
      setError(err.message || "The change could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-brand-navy/55 p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}>
      <div role="dialog" aria-modal="true" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-brand-navy">Class teachers</h2>
            <p className="text-sm text-brand-taupe">{data?.title || "Loading…"}</p>
          </div>
          <button type="button" className="btn-icon !p-1.5" aria-label="Close" onClick={onClose}><X size={16} /></button>
        </div>

        {sessions.length > 0 && (
          <ul className="mt-4 divide-y divide-brand-sand/30 rounded-xl border border-brand-sand/40 text-sm">
            {sessions.map((s) => (
              <li key={s.class_offering_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <span className="font-semibold text-brand-navy">
                  {PERIOD[s.offering_period] || s.offering_period}
                  {s.ended && <span className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-taupe">Ended</span>}
                </span>
                <span className="text-brand-taupe">
                  {s.instructors.length ? s.instructors.map((i) => `${i.name}${i.role === "co_teacher" ? " (co-teacher)" : ""}`).join(", ") : "No teacher"}
                </span>
              </li>
            ))}
          </ul>
        )}

        {data && (
          <div className="mt-5 space-y-4 text-sm">
            <fieldset className="flex flex-wrap gap-2">
              <legend className="mb-1 font-bold text-brand-navy">What do you want to do?</legend>
              {[["replace", "Change teacher"], ["add", "Add a co-teacher"], ["remove", "Remove a co-teacher"]].map(([value, label]) => (
                <label key={value} className={`cursor-pointer rounded-full border px-3 py-1.5 font-semibold ${mode === value ? "border-brand-navy bg-brand-navy text-white" : "border-brand-sand/60 text-brand-navy"} ${value === "remove" && coTeachers.length === 0 ? "pointer-events-none opacity-40" : ""}`}>
                  <input type="radio" className="sr-only" name="mode" checked={mode === value} onChange={() => setMode(value)} />
                  {label}
                </label>
              ))}
            </fieldset>

            {needsFrom && (
              <label className="block font-bold text-brand-navy">
                {mode === "replace" ? "Current teacher" : "Co-teacher to remove"}
                <select value={fromId} onChange={(e) => setFromId(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-brand-sand/60 bg-white px-2 py-2 font-normal">
                  <option value="">Choose…</option>
                  {(mode === "remove" ? coTeachers : people).map((p) => (
                    <option key={p.person_id} value={p.person_id}>{p.name} ({roleLabel(p.role)})</option>
                  ))}
                </select>
              </label>
            )}

            {needsTo && (
              <div>
                <p className="font-bold text-brand-navy">{mode === "replace" ? "New teacher" : "Co-teacher to add"}</p>
                {toPerson ? (
                  <p className="mt-1 flex items-center gap-2">
                    <span className="rounded-full bg-brand-sky/20 px-3 py-1 font-semibold text-brand-navy">{toPerson.name}</span>
                    <button type="button" className="text-xs font-bold underline" onClick={() => setToPerson(null)}>Change</button>
                  </p>
                ) : (
                  <>
                    <label className="mt-1 flex items-center gap-2 rounded-lg border border-brand-sand/60 px-2 focus-within:border-brand-sky">
                      <Search size={15} className="text-brand-taupe" />
                      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search adults and youth by name"
                        className="w-full bg-transparent py-2 outline-none" />
                    </label>
                    {results.length > 0 && (
                      <ul className="mt-1 max-h-44 divide-y divide-brand-sand/30 overflow-y-auto rounded-lg border border-brand-sand/40">
                        {results.map((r) => (
                          <li key={r.person_id}>
                            <button type="button" onClick={() => setToPerson(r)} className="w-full px-3 py-2 text-left hover:bg-brand-sky/10">
                              <span className="font-semibold text-brand-navy">{r.name}</span>
                              <span className="text-brand-taupe"> · {r.household_name || "No household"}{r.member_type === "youth" ? " · Youth" : ""}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
            )}

            <fieldset>
              <legend className="font-bold text-brand-navy">Sessions</legend>
              <div className="mt-1 space-y-1">
                {sessions.map((s) => {
                  const applies = mode === "add" || !fromId || fromSessions(fromId).includes(s);
                  return (
                    <label key={s.class_offering_id} className={`flex items-center gap-2 ${applies ? "" : "opacity-40"}`}>
                      <input type="checkbox" disabled={!applies} checked={sessionIds.includes(s.class_offering_id)}
                        onChange={() => setSessionIds((ids) => ids.includes(s.class_offering_id)
                          ? ids.filter((x) => x !== s.class_offering_id) : [...ids, s.class_offering_id])} />
                      {PERIOD[s.offering_period] || s.offering_period}
                      {s.ended && <span className="text-xs text-brand-taupe">(ended)</span>}
                    </label>
                  );
                })}
              </div>
              <p className="mt-1 text-xs text-brand-taupe">Sessions that have ended aren't checked, so they keep the teacher who taught them.</p>
            </fieldset>

            {needsTo && (
              <label className="block font-bold text-brand-navy">
                Teaching credit for {toPerson?.name || "the new teacher"}
                <select value={creditId} onChange={(e) => setCreditId(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-brand-sand/60 bg-white px-2 py-2 font-normal">
                  <option value="">Don't record teaching credit</option>
                  {data.teaching_opportunities.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
                </select>
                <span className="mt-1 block text-xs font-normal text-brand-taupe">
                  Credit covers only the sessions checked above. The original teacher keeps their credit.
                </span>
              </label>
            )}
          </div>
        )}

        {done && <p role="status" className="mt-4 rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{done}</p>}
        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-secondary" disabled={saving} onClick={onClose}>{done ? "Done" : "Cancel"}</button>
          <button type="button" className="btn-primary" disabled={saving || !ready} onClick={save}>
            {saving ? "Saving…" : mode === "replace" ? "Change teacher" : mode === "add" ? "Add co-teacher" : "Remove co-teacher"}
          </button>
        </div>
      </div>
    </div>
  );
}