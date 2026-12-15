import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  ChevronLeft,
  Loader2,
  ShoppingCart,
  X,
} from "lucide-react";
import { formatMeeting, periodLabel } from "../../data/classes";
import { addToPlan, loadClassPlans, requestClassException, setPlanItemWaitlist } from "../../data/classPlans";
import { classPrice, priceText } from "../../lib/classPrice";
import { loadMyClassDiscounts } from "../../data/registrationCheckout";
import { classesConflict, periodSort } from "./WeeklySchedule";

// Guided flow: student → session(s) + what to do → confirm → results.
// `course` is the catalog course the drawer shows; `offerings` are its sessions (catalog shape).

const money = (n) =>
  Number(n || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });

// Catalog offering (camelCase) → planner shape (snake_case) for conflict checks.
const toPlanShape = (o) => ({
  class_offering_id: o.id,
  title: o.title,
  offering_period: o.offeringPeriod,
  starts_on: o.startsOn,
  ends_on: o.endsOn,
  // Compare in Eastern time, the same as planner data.
  meetings: (o.meetings || []).map((m) => ({
    day_of_week: m.etDayOfWeek ?? m.dayOfWeek,
    start_time: m.etStartTime ?? m.startTime,
    duration_minutes: m.durationMinutes,
  })),
});

function sessionLabel(o) {
  const when = o.meetings?.length ? o.meetings.map(formatMeeting).join(" · ") : "Flexible / anytime";
  return { title: periodLabel(o.offeringPeriod), when };
}

export function ClassActionButton({ course, offerings }) {
  const [open, setOpen] = useState(false);
  // Available if any session can be registered now or saved to a plan.
  const available = offerings.some((o) => o.registrationOpenNow !== false || o.plannableNow !== false);
  return (
    <>
      <div className="sticky bottom-0 -mx-6 border-t border-brand-sand/40 bg-white/95 px-6 py-4 backdrop-blur">
        <button
          type="button"
          onClick={() => setOpen(true)}
          disabled={!available}
          className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50"
        >
          Register or add to plan
        </button>
        {!available && (
          <p className="mt-2 text-center text-xs font-semibold text-brand-taupe">
            Registration is not available for this existing class.
          </p>
        )}
      </div>
      {open && <ClassActionDialog course={course} offerings={offerings} onClose={() => setOpen(false)} />}
    </>
  );
}

export default function ClassActionDialog({ course, offerings, onClose }) {
  const [students, setStudents] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [step, setStep] = useState(1);
  const [studentId, setStudentId] = useState(null);
  const [selected, setSelected] = useState([]);
  const [action, setAction] = useState(null); // "register" (add to cart, registration open) | "plan"
  const [joinWaitlist, setJoinWaitlist] = useState(true);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState(null);
  const [cartCount, setCartCount] = useState(0); // classes in the family cart after adding
  const [discounts, setDiscounts] = useState(() => new Map()); // "studentId:offeringId" → reason
  const offeringKey = offerings.map((o) => o.id).join(",");
  useEffect(() => {
    loadMyClassDiscounts(offeringKey.split(",")).then(setDiscounts);
  }, [offeringKey]);

  const sessions = useMemo(
    () => [...offerings].sort((a, b) => periodSort(a.offeringPeriod, b.offeringPeriod)),
    [offerings],
  );
  const program = sessions[0]?.program;

  // Reload students (after an exception request) without changing the step.
  async function reloadStudents() {
    const data = await loadClassPlans();
    const all = (data?.students ?? []).filter((s) => s.can_edit && ["junior", "youth"].includes(s.member_type));
    setStudents([...all.filter((s) => s.member_type === program), ...all.filter((s) => s.member_type !== program)]);
  }

  useEffect(() => {
    loadClassPlans()
      .then((data) => {
        // Students in the class's own program first; the other program can still plan it (with an exception).
        const all = (data?.students ?? []).filter((s) => s.can_edit && ["junior", "youth"].includes(s.member_type));
        const list = [...all.filter((s) => s.member_type === program), ...all.filter((s) => s.member_type !== program)];
        setStudents(list);
        if (list.length === 1 && list[0].member_type === program) {
          setStudentId(list[0].id);
          setStep(2);
        }
      })
      .catch((e) => setLoadError(e.message));
  }, [program]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape" && !busy) onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const student = students?.find((s) => s.id === studentId);
  const canRegisterNow = Boolean(student?.can_register && student?.registration_status?.eligible);

  // Per-session state for the chosen student.
  const sessionInfo = useMemo(() => {
    if (!student) return {};
    const enrolled = student.enrolled.map((c) => ({ ...c }));
    const planned = student.plan;
    const info = {};
    for (const o of sessions) {
      const shape = toPlanShape(o);
      const conflictWith = [...enrolled, ...planned]
        .filter((c) => c.class_offering_id !== o.id && classesConflict(shape, c))
        .map((c) => c.title);
      info[o.id] = {
        registered: enrolled.some((c) => c.class_offering_id === o.id),
        waitlisted: student.waitlists.some((c) => c.class_offering_id === o.id),
        inPlan: planned.some((c) => c.class_offering_id === o.id),
        ageBlocked: (student.age_blocked_offering_ids || []).includes(o.id),
        exception: (student.exceptions || []).find((e) => (e.session_ids || []).includes(o.id)) || null,
        conflictWith: [...new Set(conflictWith)],
      };
    }
    return info;
  }, [student, sessions]);

  const openNow = (o) => o.registrationOpenNow !== false;
  const plannable = (o) => o.plannableNow !== false;
  const anyOpenNow = sessions.some(openNow);
  const anyPlannable = sessions.some((o) => plannable(o) && !sessionInfo[o.id]?.inPlan);

  const selectable = (o) => {
    const s = sessionInfo[o.id];
    if (!s || s.registered || s.waitlisted) return false;
    if (action === "register" && (!openNow(o) || s.ageBlocked || s.inPlan)) return false;
    if (action === "plan" && (s.inPlan || !plannable(o))) return false;
    return true;
  };

  // Pick defaults when the student changes.
  useEffect(() => {
    if (!student) return;
    const allBlocked = sessions.every((o) => sessionInfo[o.id]?.ageBlocked);
    setAction(canRegisterNow && anyOpenNow && !allBlocked ? "register" : anyPlannable ? "plan" : null);
  }, [studentId]);

  useEffect(() => {
    if (!student || !action) return;
    const open = sessions.filter(selectable);
    setSelected((cur) => {
      const kept = cur.filter((id) => open.some((o) => o.id === id));
      if (kept.length) return kept;
      // Registering: start with the sessions already on the plan.
      const onPlan = action === "register" ? open.filter((o) => sessionInfo[o.id]?.inPlan) : [];
      if (onPlan.length) return onPlan.map((o) => o.id);
      return open.length === 1 ? [open[0].id] : [];
    });
  }, [student, action, sessionInfo]);

  const chosen = sessions.filter((o) => selected.includes(o.id));
  const funded = Boolean(student?.state_funded);
  const discountFor = (o) => (student ? discounts.get(`${student.id}:${o.id}`) ?? null : null);
  const priceFor = (o) => (discountFor(o) ? 0 : classPrice(o, { funded }).total);
  const priceLabel = (o) => (discountFor(o) ? `Free · ${discountFor(o)}` : priceText(o, { funded }));
  const total = chosen.reduce((sum, o) => sum + priceFor(o), 0);
  const anyFull = chosen.some((o) => o.isFull);

  function toggle(id) {
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  // Both choices put the class on the student's plan. While registration is open, the plan is the
  // family cart: everything is checked out (and paid) together on the Registration page.
  async function submit() {
    setBusy(true);
    const out = [];
    for (const o of chosen) {
      try {
        const planItemId = await addToPlan(student.id, o.id);
        if (action === "register" && !joinWaitlist && planItemId) await setPlanItemWaitlist(planItemId, false);
        out.push({ offering: o, result: "saved" });
      } catch (e) {
        out.push({ offering: o, result: "error", message: e.message });
      }
    }
    if (action === "register") {
      try {
        const data = await loadClassPlans();
        setCartCount(
          (data?.students ?? [])
            .filter((st) => st.can_register && st.registration_status?.eligible)
            .reduce((n, st) => n + st.plan.filter((c) => c.registration_open_now !== false).length, 0),
        );
      } catch {
        setCartCount(0);
      }
    }
    setResults(out);
    setStep(4);
    setBusy(false);
  }

  const title = course?.title || sessions[0]?.title;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-brand-navy/55 p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="class-action-title" className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl border border-brand-sand/40 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-brand-sand/30 p-5">
          <div className="min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-brand-sky">
              {step === 4 ? "Done" : `Step ${Math.min(step, 3)} of 3`}
            </p>
            <h2 id="class-action-title" className="mt-0.5 text-xl font-extrabold text-brand-navy">{title}</h2>
          </div>
          <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className="rounded-lg p-1 text-brand-taupe hover:bg-brand-sand/20 disabled:opacity-50">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {loadError && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{loadError}</p>}
          {!loadError && students === null && <p className="text-sm text-brand-taupe">Loading…</p>}
          {students?.length === 0 && (
            <p className="text-sm text-brand-taupe">
              There's no Junior or Youth student on your account.
            </p>
          )}

          {/* STEP 1: student */}
          {step === 1 && students?.length > 0 && (
            <>
              <h3 className="font-bold text-brand-navy">Which student?</h3>
              <div className="space-y-2">
                {students.map((s) => {
                  const status = s.registration_status;
                  return (
                    <label key={s.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${studentId === s.id ? "border-brand-navy bg-brand-sky/10" : "border-brand-sand/50 hover:border-brand-sky"}`}>
                      <input type="radio" name="student" className="mt-1" checked={studentId === s.id} onChange={() => setStudentId(s.id)} />
                      <span>
                        <span className="block font-semibold text-brand-navy">{s.is_self ? `${s.first_name} (me)` : s.first_name}</span>
                        <span className="block text-xs text-brand-taupe">
                          {s.member_type !== program
                            ? `${s.member_type === "junior" ? "Junior" : "Youth"} student · this is a ${program === "junior" ? "Junior" : "Youth"} class, so an exception is needed`
                            : s.can_register && status?.eligible
                            ? "Registration is open"
                            : status?.blocking_reason || "Can be saved to a plan"}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </>
          )}

          {/* STEP 2: sessions + action */}
          {step === 2 && student && (
            <>
              <p className="text-sm text-brand-navy">
                For <strong>{student.first_name}</strong>
                {students.length > 1 && (
                  <button type="button" className="ml-2 text-xs font-semibold underline" onClick={() => setStep(1)}>change</button>
                )}
              </p>

              <fieldset className="space-y-2">
                <legend className="font-bold text-brand-navy">What would you like to do?</legend>
                <ActionOption
                  checked={action === "register"}
                  disabled={!canRegisterNow || !anyOpenNow}
                  onChange={() => setAction("register")}
                  title="Add to cart"
                  detail={
                    !canRegisterNow
                      ? student.registration_status?.blocking_reason || (student.is_self ? "Only a parent can register." : "Registration isn't open.")
                      : !anyOpenNow
                        ? "This class isn't part of the current registration period."
                        : "Keep browsing, then check out everything for the whole family at once."
                  }
                />
                {!(canRegisterNow && anyOpenNow) && <ActionOption
                  checked={action === "plan"}
                  disabled={!anyPlannable}
                  onChange={() => setAction("plan")}
                  title="Save to plan"
                  detail={
                    anyPlannable
                      ? "See it on the weekly schedule and register later with the whole plan."
                      : "Registration is not available for this existing class."
                  }
                />}
              </fieldset>

              <ExceptionBox
                student={student}
                program={program}
                sessions={sessions}
                sessionInfo={sessionInfo}
                onSent={reloadStudents}
              />

              <fieldset className="space-y-2">
                <legend className="font-bold text-brand-navy">
                  {sessions.length > 1 ? "Which sessions?" : "Session"}
                </legend>
                {sessions.map((o) => {
                  const s = sessionInfo[o.id] || {};
                  const { title: when1, when } = sessionLabel(o);
                  const can = selectable(o);
                  const tag = s.registered
                    ? "Registered"
                    : s.ageBlocked
                      ? (student.member_type !== program ? "Exception needed" : "Outside age range")
                    : s.waitlisted
                      ? "On waitlist"
                      : action === "register" && !openNow(o)
                        ? "Not open now"
                        : action === "plan" && !plannable(o)
                          ? "Registration closed"
                          : s.inPlan
                            ? (action === "register" ? "In cart" : "On plan")
                            : null;
                  return (
                    <label key={o.id} className={`flex items-start gap-3 rounded-xl border p-3 ${can ? "cursor-pointer border-brand-sand/50 hover:border-brand-sky" : "border-brand-sand/30 bg-stone-50 opacity-70"} ${selected.includes(o.id) ? "!border-brand-navy bg-brand-sky/10" : ""}`}>
                      <input type="checkbox" className="mt-1" disabled={!can} checked={selected.includes(o.id)} onChange={() => toggle(o.id)} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-brand-navy">{when1}</span>
                          {tag && <span className="rounded-full bg-brand-sand/30 px-2 py-0.5 text-[10px] font-extrabold uppercase text-brand-navy">{tag}</span>}
                        </span>
                        <span className="block text-xs text-brand-taupe">{when}</span>
                        <span className="block text-xs font-semibold text-brand-navy">
                          {o.isFull ? "Full (waitlist)" : o.seatsRemaining != null ? `${o.seatsRemaining} seats left` : "Open"}
                          {discountFor(o) ? ` · ${priceLabel(o)}` : classPrice(o, { funded }).total > 0 && ` · ${priceText(o, { funded })}`}
                        </span>
                        {s.ageBlocked && !s.registered && (
                          <span className="mt-0.5 flex items-start gap-1 text-xs font-semibold text-red-700">
                            <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                            {action === "register"
                              ? "Needs an approved exception before it can go in the cart. Request one above."
                              : "Needs an exception. You can save it to the plan and request one above."}
                          </span>
                        )}
                        {s.conflictWith?.length > 0 && !s.registered && (
                          <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-red-700">
                            <AlertTriangle size={12} /> Same time as {s.conflictWith.join(", ")}
                          </span>
                        )}
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            </>
          )}

          {/* STEP 3: confirm */}
          {step === 3 && student && (
            <>
              <h3 className="font-bold text-brand-navy">
                {action === "register" ? "Add to cart" : "Save to plan"} — {student.first_name}
              </h3>
              <ul className="divide-y divide-brand-sand/40 rounded-xl border border-brand-sand/40">
                {chosen.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <span>
                      <span className="font-semibold text-brand-navy">{periodLabel(o.offeringPeriod)}</span>
                      <span className="block text-xs text-brand-taupe">{sessionLabel(o).when}</span>
                    </span>
                    <span className="text-right text-brand-navy">{o.isFull ? "Full" : priceLabel(o)}</span>
                  </li>
                ))}
              </ul>
              {action === "register" && (
                <>
                  <p className="text-sm font-semibold text-brand-navy">Adds {money(total)} to the cart{funded && " (state-funded pricing)"}</p>
                  {anyFull && (
                    <label className="flex items-center gap-2 text-sm text-brand-navy">
                      <input type="checkbox" checked={joinWaitlist} onChange={(e) => setJoinWaitlist(e.target.checked)} />
                      Join the waitlist for any session that's full
                    </label>
                  )}
                  <p className="text-xs text-brand-taupe">
                    Seats aren't held yet. They're held for 10 minutes once you begin checkout on the Registration page.
                  </p>
                </>
              )}
            </>
          )}

          {/* STEP 4: results */}
          {step === 4 && results && (
            <>
              <ul className="space-y-2">
                {results.map((r) => {
                  const good = ["enrolled", "already_enrolled", "saved"].includes(r.result);
                  const label = {
                    enrolled: "Registered",
                    held: "In line · added after registration closes if there's room",
                    awaiting_payment: "Seat held · waiting for payment",
                    already_enrolled: "Already registered",
                    waitlisted: `Waitlisted${r.waitlist_position ? ` (#${r.waitlist_position})` : ""}`,
                    full: "Full — not waitlisted",
                    saved: action === "register" ? "Added to cart" : "Saved to plan",
                    error: "Not completed",
                  }[r.result] || r.result;
                  return (
                    <li key={r.offering?.id ?? "message"} className="rounded-xl border border-brand-sand/40 p-3 text-sm">
                      {r.offering && <span className="font-semibold text-brand-navy">{periodLabel(r.offering.offeringPeriod)}</span>}
                      <span className={`ml-2 inline-flex items-center gap-1 font-bold ${good ? "text-green-700" : ["waitlisted", "held", "awaiting_payment"].includes(r.result) ? "text-brand-navy" : "text-red-700"}`}>
                        {good && <CheckCircle2 size={14} />} {label}
                      </span>
                      {r.result === "error" && <p className="text-xs text-brand-taupe">{r.message}</p>}
                      {r.schedule_conflicts?.length > 0 && <p className="text-xs text-red-700">Heads up: this overlaps another class.</p>}
                    </li>
                  );
                })}
              </ul>
              {action !== "register" && (
                <div className="flex flex-wrap gap-4 text-sm font-semibold text-brand-navy">
                  <Link to="/registration" className="underline">Open class planner</Link>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-brand-sand/30 p-4">
          {step > 1 && step < 4 && !(step === 2 && students?.length === 1) ? (
            <button type="button" disabled={busy} onClick={() => setStep(step - 1)} className="btn-secondary inline-flex items-center gap-1">
              <ChevronLeft size={16} /> Back
            </button>
          ) : <span />}

          {step === 1 && (
            <button type="button" className="btn-primary" disabled={!studentId} onClick={() => setStep(2)}>Next</button>
          )}
          {step === 2 && (
            <button type="button" className="btn-primary" disabled={!selected.length || !action} onClick={() => setStep(3)}>
              Next
            </button>
          )}
          {step === 3 && (
            <button type="button" className="btn-primary inline-flex items-center gap-2" disabled={busy} onClick={submit}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : action === "plan" ? <BookmarkPlus size={16} /> : <ShoppingCart size={16} />}
              {action === "plan"
                ? `Save ${chosen.length > 1 ? `${chosen.length} sessions` : ""} to plan`.replace("  ", " ")
                : "Add to cart"}
            </button>
          )}
          {step === 4 && action === "register" && (
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={onClose}>Keep browsing</button>
              {cartCount > 0 && (
                <Link to="/registration#cart" className="btn-primary inline-flex items-center gap-2">
                  <ShoppingCart size={16} /> Check out ({cartCount} {cartCount === 1 ? "class" : "classes"})
                </Link>
              )}
            </div>
          )}
          {step === 4 && action !== "register" && (
            <button type="button" className="btn-secondary" onClick={onClose}>Done</button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Ask for an exception right here (one request covers every session of the class).
function ExceptionBox({ student, program, sessions, sessionInfo, onSent }) {
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const infos = sessions.map((o) => sessionInfo[o.id]).filter(Boolean);
  const exception = infos.find((i) => i.exception)?.exception || null;
  const needed = infos.some((i) => i.ageBlocked && !i.registered);
  if (!needed && exception?.status !== "approved") return null;

  const otherProgram = student.member_type !== program;
  const why = otherProgram
    ? `it's a ${program === "junior" ? "Junior" : "Youth"} class`
    : "it's outside the class's age range";

  if (exception?.status === "approved") {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
        <p className="font-bold">Exception approved for {student.first_name}</p>
        <p className="mt-0.5 text-xs">
          Registering during the registration period puts {student.first_name} in line. Students are added after
          registration closes, if there's room.
        </p>
      </div>
    );
  }
  if (exception?.status === "pending") {
    return (
      <div className="rounded-xl border border-brand-gold/50 bg-brand-gold/10 p-3 text-sm text-brand-navy">
        <p className="font-bold">Exception requested · waiting for the teacher</p>
        <p className="mt-0.5 text-xs">You can still save this class to {student.first_name}'s plan while you wait.</p>
      </div>
    );
  }

  async function send() {
    setSending(true);
    setError("");
    try {
      const blocked = sessions.find((o) => sessionInfo[o.id]?.ageBlocked) || sessions[0];
      await requestClassException(student.id, blocked.id, reason.trim());
      setReason("");
      await onSent();
    } catch (e) {
      setError(e.message || "The request could not be sent.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="rounded-xl border border-red-200 bg-red-50/60 p-3 text-sm">
      <p className="font-bold text-brand-navy">
        {student.first_name} needs an exception for this class ({why})
      </p>
      {exception?.status === "denied" && (
        <p className="mt-0.5 text-xs text-red-800">
          An earlier request was denied{exception.review_notes ? `: “${exception.review_notes}”` : "."} You can ask again.
        </p>
      )}
      <label className="mt-2 block text-xs font-semibold text-brand-navy">
        Why is this class a good fit for {student.first_name}?
        <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-brand-sand/60 bg-white px-2 py-1.5 text-sm font-normal" />
      </label>
      <p className="mt-1 text-xs text-brand-taupe">
        One request covers every session. The teacher can answer any time; if approved, {student.first_name} is added
        after registration closes if there's room.
      </p>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
      <button type="button" className="btn-primary mt-2 !px-3 !py-1.5 text-xs" disabled={sending || !reason.trim()} onClick={send}>
        {sending ? "Sending…" : "Send request"}
      </button>
    </div>
  );
}

function ActionOption({ checked, disabled, onChange, title, detail }) {
  return (
    <label className={`flex items-start gap-3 rounded-xl border p-3 ${disabled ? "border-brand-sand/30 bg-stone-50 opacity-60" : "cursor-pointer border-brand-sand/50 hover:border-brand-sky"} ${checked ? "!border-brand-navy bg-brand-sky/10" : ""}`}>
      <input type="radio" name="class-action" className="mt-1" checked={checked} disabled={disabled} onChange={onChange} />
      <span>
        <span className="block font-semibold text-brand-navy">{title}</span>
        <span className="block text-xs text-brand-taupe">{detail}</span>
      </span>
    </label>
  );
}