import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookmarkCheck, BookmarkPlus, Loader2 } from "lucide-react";
import { addToPlan, loadClassPlans, removeFromPlan } from "../../data/classPlans";

export default function SaveToPlanButton({ offering }) {
  const [students, setStudents] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  async function refresh() {
    const data = await loadClassPlans();
    setStudents(data?.students ?? []);
  }

  useEffect(() => {
    refresh().catch((e) => setError(e.message));
  }, [offering?.id]);

  if (!offering || students === null) return null;

  const matching = students.filter((s) => s.member_type === offering.program && s.can_edit);
  if (matching.length === 0) return null;

  async function toggle(student, savedItem) {
    setBusyId(student.id);
    setError("");
    try {
      if (savedItem) await removeFromPlan(savedItem.plan_item_id);
      else await addToPlan(student.id, offering.id);
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-brand-sand/40 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-brand-navy">Class plan</h3>
        <Link to="/registration" className="text-sm font-semibold text-brand-navy underline">
          View plan
        </Link>
      </div>
      <p className="mt-1 text-xs text-brand-taupe">
        Save classes to a plan to see the schedule, then register for the whole plan when registration opens.
      </p>

      <ul className="mt-3 space-y-2">
        {matching.map((student) => {
          const enrolled = student.enrolled.some((c) => c.class_offering_id === offering.id);
          const saved = student.plan.find((c) => c.class_offering_id === offering.id);
          return (
            <li key={student.id} className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-brand-navy">
                {student.is_self ? "My plan" : student.first_name}
              </span>
              {enrolled ? (
                <span className="text-xs font-semibold text-brand-taupe">Registered</span>
              ) : (
                <button
                  type="button"
                  disabled={busyId === student.id}
                  onClick={() => toggle(student, saved)}
                  className={`${saved ? "btn-secondary" : "btn-primary"} inline-flex items-center gap-1.5 !px-3 !py-1.5 text-sm`}
                >
                  {busyId === student.id ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : saved ? (
                    <BookmarkCheck size={15} />
                  ) : (
                    <BookmarkPlus size={15} />
                  )}
                  {saved ? "Saved" : "Save to plan"}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {error && <p className="mt-2 text-xs font-semibold text-red-700">{error}</p>}
    </section>
  );
}