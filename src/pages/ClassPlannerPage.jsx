import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  CheckCircle2,
  Clock3,
  HandHeart,
  Infinity as InfinityIcon,
  Loader2,
  ShoppingCart,
  LockKeyhole,
  Send,
  X,
  Trash2,
} from "lucide-react";
import { periodLabel } from "../data/classes";
import WeeklySchedule, {
  PeriodBadge,
  ScheduleLegend,
  ClassListTable,
  defaultTerm,
  classesConflict,
  groupAcrossSessions,
  inTerm,
  meetingText,
  termsFor,
} from "../components/classes/WeeklySchedule";
import ClassInfoDialog from "../components/classes/ClassInfoDialog";
import {
  leaveWaitlist,
  loadClassPlans,
  removeFromPlan,
  reorderPlan,
  requestClassException,
  setPlanItemWaitlist,
  withdrawClassException,
  withdrawEnrollment,
} from "../data/classPlans";
import { classPrice, priceText } from "../lib/classPrice";
import { loadMyClassDiscounts, startRegistrationCheckout, startWaitlistCheckout } from "../data/registrationCheckout";
import SeatHoldCheckout from "../components/payments/SeatHoldCheckout";
import FriendPayLinks from "../components/payments/FriendPayLinks";
import PayLinkShare from "../components/payments/PayLinkShare";
import { startFriendPayLink } from "../data/payLinks";

const money = (n) =>
  Number(n || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });

// ---------- page ----------

export default function ClassPlannerPage() {
  const [data, setData] = useState(null);
  const [studentId, setStudentId] = useState(null);
  const [term, setTerm] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState(null);
  const [withdrawing, setWithdrawing] = useState(null); // grouped registered class being withdrawn
  const [notice, setNotice] = useState("");
  const [openClass, setOpenClass] = useState(null); // class shown in the details window
  const [checkout, setCheckout] = useState(null); // seats held while paying
  const [newPayLink, setNewPayLink] = useState(null); // bring-a-friend link just made, to share
  const [payLinksKey, setPayLinksKey] = useState(0);
  const [discounts, setDiscounts] = useState(() => new Map()); // "studentId:offeringId" → reason (e.g. Teacher's child)

  async function refresh() {
    const next = await loadClassPlans();
    setData(next);
    loadMyClassDiscounts(
      next.students.flatMap((s) => [...s.plan, ...s.waitlists].map((c) => c.class_offering_id)),
    ).then(setDiscounts);
    setStudentId((current) =>
      current && next.students.some((s) => s.id === current) ? current : next.students[0]?.id ?? null,
    );
  }

  useEffect(() => {
    refresh().catch((e) => setError(e.message));
  }, []);

  // A link like /registration?student=<id>#waitlist (from a notification) opens that child's tab.
  const [params] = useSearchParams();
  const wantedStudent = params.get("student");
  useEffect(() => {
    if (wantedStudent && data?.students.some((s) => s.id === wantedStudent)) setStudentId(wantedStudent);
  }, [wantedStudent, data]);

  const student = data?.students.find((s) => s.id === studentId);

  const all = useMemo(() => {
    if (!student) return [];
    return [
      ...student.enrolled.map((c) => ({ ...c, kind: "enrolled" })),
      ...student.plan.map((c) => ({ ...c, kind: "planned" })),
      ...student.waitlists.map((c) => ({ ...c, kind: "waitlisted" })),
    ];
  }, [student]);

  const terms = useMemo(() => termsFor(all, student?.member_type), [all, student]);
  // Default: the first term that hasn't ended (same rule as the dashboard and print view).
  const activeTerm = terms.includes(term) ? term : defaultTerm(terms, all, data?.school_year?.name, data?.calendar_periods, student?.member_type);

  // Conflicts that matter: a planned class against registered or other planned classes.
  const conflicts = useMemo(() => {
    const map = {};
    const firm = all.filter((c) => c.kind !== "waitlisted");
    for (const p of all.filter((c) => c.kind === "planned")) {
      const hits = firm.filter((o) => o !== p && classesConflict(p, o));
      if (hits.length) map[p.class_offering_id] = hits.map((h) => h.title);
    }
    return map;
  }, [all]);

  if (error && !data) return <PageShell><ErrorBox message={error} /></PageShell>;
  if (!data) return <PageShell><p className="text-brand-taupe">Loading…</p></PageShell>;

  if (data.students.length === 0) {
    return (
      <PageShell year={data.school_year?.name}>
        <p className="rounded-2xl border border-brand-sand/45 bg-white p-6 text-brand-taupe">
          There are no Junior or Youth students on your account.
        </p>
      </PageShell>
    );
  }

  const status = student?.registration_status;
  const windowOpen = Boolean(status?.registration_window_open);
  const plannedFees = student?.plan.reduce((sum, c) => sum + classPrice(c, { funded: student.state_funded }).total, 0) ?? 0;

  const limit = status && !status.unlimited_classes ? status.effective_class_limit : null;
  const overLimit =
    student?.member_type === "junior" && limit != null &&
    (student.junior_class_count ?? 0) + student.plan.length > limit;

  async function run(action) {
    setBusy(true);
    setError("");
    try {
      await action();
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  // Sessions of the same class (same title + meeting time) are one row and move together.
  const planGroups = groupPlan(student?.plan ?? []);

  function move(index, delta) {
    const order = planGroups.map((g) => g.items);
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    run(() => reorderPlan(student.id, order.flat().map((c) => c.plan_item_id)));
  }

  function removeItems(items) {
    run(async () => {
      for (const c of items) await removeFromPlan(c.plan_item_id);
    });
  }

  function setWaitlist(items, value) {
    run(async () => {
      for (const c of items) await setPlanItemWaitlist(c.plan_item_id, value);
    });
  }

  // Check out the family cart: every picked class, from every child, in one go.
  // Free classes and waitlists go through right away; paid classes are held for 10 minutes while paying.
  function checkoutCart(rows) {
    const named = (list) =>
      (list ?? []).map((r) => {
        const row = rows.find((x) => x.c.class_offering_id === r.offering_id && x.student.id === r.student_id);
        return { ...r, title: r.title ?? row?.c.title, student_name: row?.student.first_name };
      });
    run(async () => {
      try {
        const res = await startRegistrationCheckout(
          rows.map(({ student: st, c }) => ({
            student_id: st.id,
            offering_id: c.class_offering_id,
            join_waitlist: Boolean(c.join_waitlist_if_full),
          })),
        );
        setResults(named(res?.results));
        if (res?.client_secret) setCheckout(res);
      } catch (e) {
        if (e.results) setResults(named(e.results));
        throw e;
      }
    });
  }

  // Bring-a-friend: hold the friend's classes 24 hours and make a link their own parent pays from.
  function sendPayLink(rows) {
    run(async () => {
      const res = await startFriendPayLink(
        rows.map(({ student: st, c }) => ({
          student_id: st.id,
          offering_id: c.class_offering_id,
          join_waitlist: Boolean(c.join_waitlist_if_full),
        })),
      );
      setResults(
        (res?.results ?? []).map((r) => {
          const row = rows.find((x) => x.c.class_offering_id === r.offering_id);
          return { ...r, title: row?.c.title, student_name: row?.student.first_name };
        }),
      );
      if (res?.link) setNewPayLink(res.link);
      setPayLinksKey((k) => k + 1);
    });
  }

  // Accept & pay for a waitlist seat offer.
  function acceptOffer(entry) {
    run(async () => {
      const res = await startWaitlistCheckout(entry.waitlist_entry_id);
      if (res?.client_secret) setCheckout({ ...res, waitlistTitle: entry.title });
      else setNotice(`${student.first_name} is registered for ${entry.title}.`);
    });
  }

  function finishCheckout(outcome) {
    if (checkout?.waitlistTitle && outcome === "paid") setNotice(`Paid! ${student.first_name} is registered for ${checkout.waitlistTitle}.`);
    setCheckout(null);
    setResults((rs) =>
      rs && rs.map((r) =>
        r.result !== "awaiting_payment"
          ? r
          : outcome === "paid"
            ? { ...r, result: "enrolled" }
            : { ...r, result: "not_registered", message: "Not paid, so the seat was let go. It's still on your plan." },
      ),
    );
    refresh().catch(() => {});
    // Stripe's confirmation can take a few seconds to reach us.
    if (outcome === "paid") [2500, 6000].forEach((ms) => setTimeout(() => refresh().catch(() => {}), ms));
  }

  return (
    <PageShell year={data.school_year?.name}>
      <RegistrationStatus data={data} />

      <FriendPayLinks reloadKey={payLinksKey} onChanged={() => refresh().catch(() => {})} />
      <FamilyCart data={data} busy={busy} discounts={discounts} onCheckout={checkoutCart} onPayLink={sendPayLink} />
      {newPayLink && <PayLinkCreated link={newPayLink} onClose={() => setNewPayLink(null)} />}
      {results && <Results results={results} onClose={() => setResults(null)} />}
      {checkout && <SeatHoldCheckout checkout={checkout} onFinish={finishCheckout} fromPlan={!checkout.waitlistTitle} />}

      {/* Student tabs */}
      {data.students.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {data.students.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => { setStudentId(s.id); setResults(null); setTerm(null); }}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                s.id === studentId ? "bg-brand-navy text-white" : "bg-white text-brand-navy ring-1 ring-brand-sand hover:bg-brand-sand/20"
              }`}
            >
              {s.is_self ? "My plan" : s.first_name}
              <span className="ml-1.5 text-xs opacity-75">{s.plan.length}</span>
            </button>
          ))}
        </div>
      )}

      {error && <ErrorBox message={error} />}

      {/* Registration status + action */}
      <section className="flex flex-col gap-3 rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-brand-navy">
            {student.is_self ? "My class plan" : `${student.first_name}'s class plan`}
            <span className="ml-2 align-middle text-xs font-semibold uppercase tracking-wide text-brand-taupe">
              {student.member_type}
            </span>
          </h2>
          <p className="mt-1 text-sm text-brand-taupe">
            {student.plan.length} planned · {money(plannedFees)} in class fees
            {limit != null && student.member_type === "junior" &&
              ` · ${student.junior_class_count ?? 0} of ${limit} Junior classes used`}
          </p>
          {!status && !student.is_self && (
            <p className="mt-1 text-sm font-semibold text-brand-navy">
              Registration isn't set up for this school year yet.
            </p>
          )}
          {status && !status.eligible && (
            <p className="mt-1 text-sm font-semibold text-brand-navy">
              {status.blocking_reason || "Registration isn't available yet."}
            </p>
          )}
          {student.is_self && !student.can_register && (
            <p className="mt-1 text-sm text-brand-taupe">
              A parent will register your plan when registration opens.
            </p>
          )}
        </div>

      </section>

      {overLimit && (
        <Notice>
          This plan has more Junior classes than {student.first_name} can register for ({limit}). Classes are
          registered in priority order, so the ones at the bottom may not go through.
        </Notice>
      )}

      {notice && (
        <p role="status" className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{notice}</p>
      )}
      {withdrawing && (
        <WithdrawDialog
          group={withdrawing}
          studentName={student.first_name}
          busy={busy}
          onClose={() => setWithdrawing(null)}
          onConfirm={(items) =>
            run(async () => {
              const out = [];
              for (const c of items) out.push(await withdrawEnrollment(c.enrollment_id));
              const refundable = out.some((r) => r?.refundable);
              setNotice(
                `${student.first_name} was withdrawn from ${withdrawing.title}.` +
                  (refundable ? " The class fee is refundable; any unpaid fee was cancelled." : ""),
              );
              setWithdrawing(null);
            })
          }
        />
      )}

      {/* Weekly view */}
      <section className="rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-brand-navy">
            <CalendarDays size={20} /> Weekly schedule
          </h2>
          {terms.length > 1 && (
            <div className="flex flex-wrap gap-1 rounded-lg bg-brand-sand/15 p-1">
              {terms.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTerm(t)}
                  className={`rounded-md px-3 py-1 text-sm font-semibold ${
                    t === activeTerm ? "bg-white text-brand-navy shadow-sm" : "text-brand-taupe hover:text-brand-navy"
                  }`}
                >
                  {periodLabel(t)}
                </button>
              ))}
            </div>
          )}
        </div>
        <ScheduleLegend />
        <WeeklySchedule classes={all.filter((c) => inTerm(c, activeTerm))} conflicts={conflicts} onSelect={setOpenClass} />
      </section>

      {/* Plan list */}
      <section className="space-y-3 rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-brand-navy">Planned classes</h2>
          <Link to="/classes" className="text-sm font-semibold text-brand-navy underline">Browse classes</Link>
        </div>
        {student.plan.length === 0 ? (
          <p className="text-sm text-brand-taupe">
            Nothing planned yet. Open a class in the <Link to="/classes" className="font-semibold underline">catalog</Link> and
            choose <strong>Save to plan</strong>.
          </p>
        ) : (
          <>
            <p className="text-xs text-brand-taupe">
              Classes register in this order. Put the ones that matter most at the top.
            </p>
            <ol className="space-y-2">
              {planGroups.map((g, i) => (
                <PlanRow
                  key={g.items.map((c) => c.plan_item_id).join("-")}
                  group={g}
                  index={i}
                  count={planGroups.length}
                  editable={student.can_edit}
                  busy={busy}
                  conflicts={conflicts}
                  registrationOpen={windowOpen}
                  onMove={move}
                  onRemove={removeItems}
                  onWaitlist={setWaitlist}
                  onOpen={(c) => setOpenClass({ ...c, kind: "planned" })}
                  exceptionActions={{
                    studentName: student.first_name,
                    studentProgram: student.member_type,
                    canAct: student.can_register,
                    request: (offeringId, reason) => run(() => requestClassException(student.id, offeringId, reason)),
                    withdraw: (requestId) => run(() => withdrawClassException(requestId)),
                  }}
                />
              ))}
            </ol>
          </>
        )}
      </section>

      {/* Waitlists */}
      {student.waitlists.length > 0 && (
        <section id="waitlist" className="scroll-mt-24 space-y-3 rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-lg font-extrabold text-brand-navy">Waitlists</h2>
            <p className="mt-1 text-xs text-brand-taupe">
              Full classes this student is waiting for, with their place in line.
            </p>
          </div>
          <ul className="space-y-2">
            {groupPlan(student.waitlists).map((g) => {
              const first = g.items[0];
              const multi = g.items.length > 1;
              const offered = g.items.some((c) => c.waitlist_status === "offered");
              return (
                <li
                  key={g.items.map((c) => c.waitlist_entry_id).join("-")}
                  className={`rounded-xl border border-dashed px-3 py-2.5 ${
                    offered ? "border-brand-gold bg-brand-gold/10" : "border-brand-taupe/50"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <ClassTitleButton title={first.title} onClick={() => setOpenClass({ ...first, kind: "waitlisted" })} />
                        <PeriodBadge periods={g.items.map((c) => c.offering_period)} />
                        <span className="text-xs text-brand-taupe">
                          {first.meetings?.length ? first.meetings.map(meetingText).join("; ") : "No set meeting time"}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {g.items.map((c) => (
                        <WaitlistChip
                          key={c.waitlist_entry_id}
                          entry={c}
                          label={multi ? shortSession(c.offering_period) : ""}
                          canAct={student.can_register}
                          busy={busy}
                          onLeave={() => run(() => leaveWaitlist(c.waitlist_entry_id))}
                          price={discounts.has(`${student.id}:${c.class_offering_id}`) ? 0 : classPrice(c, { funded: student.state_funded }).total}
                          onAccept={() => acceptOffer(c)}
                        />
                      ))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Registered */}
      {student.enrolled.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-extrabold text-brand-navy">Registered</h2>
          <ClassListTable
            classes={student.enrolled}
            onSelect={(c) => setOpenClass({ ...c, kind: "enrolled" })}
            renderAction={(g) =>
              g.offerings.some((o) => o.can_withdraw) ? (
                <button type="button" className="text-xs font-semibold text-red-700 underline hover:text-red-900"
                  onClick={() => { setNotice(""); setWithdrawing(g); }}>
                  Withdraw
                </button>
              ) : null
            }
          />
        </section>
      )}

      <ClassInfoDialog item={openClass} allClasses={all} onClose={() => setOpenClass(null)} showClassroom={false} />
    </PageShell>
  );
}

// ---------- pieces ----------

function ClassTitleButton({ title, onClick }) {
  return (
    <button type="button" onClick={onClick} className="focus-ring rounded text-left font-semibold text-brand-navy underline decoration-brand-sand underline-offset-2 hover:decoration-brand-navy">
      {title}
    </button>
  );
}

// Family-wide registration status for the year shown (moved here from the dashboard).
// Uses each program's status from get_my_class_plans (get_household_registration_status).
function formatEastern(value) {
  return new Date(value).toLocaleString("en-US", {
    timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  }) + " ET";
}

function RegistrationStatus({ data }) {
  const byProgram = {};
  for (const s of data.students) {
    if (s.registration_status && !byProgram[s.member_type]) byProgram[s.member_type] = s.registration_status;
  }
  const programs = ["junior", "youth"].filter((p) => data.students.some((s) => s.member_type === p));
  if (!programs.length) return null;
  const any = Object.values(byProgram)[0];
  const windowOpen = Object.values(byProgram).some((st) => st.registration_window_open);

  // Registration periods for this year (from get_my_class_plans). Times shown in Eastern, like other deadlines.
  const now = Date.now();
  const periods = (data.registration_periods ?? []).slice().sort((a, b) => String(a.opens_at).localeCompare(String(b.opens_at)));
  const current = periods.find((w) => new Date(w.opens_at).getTime() <= now && (!w.closes_at || new Date(w.closes_at).getTime() >= now));
  const next = periods.find((w) => new Date(w.opens_at).getTime() > now);
  const scopeLabel = (w) => (w.scope === "spring" ? "spring classes" : "all classes");
  const badge = !any
    ? "Not set up yet"
    : windowOpen
      ? `Registration is open${current ? ` for ${scopeLabel(current)}${current.closes_at ? ` · closes ${formatEastern(current.closes_at)}` : ""}` : ""}`
      : next
        ? `Registration opens ${formatEastern(next.opens_at)} for ${scopeLabel(next)}`
        : "Registration is closed";
  const reasons = [...new Set(Object.values(byProgram).filter((st) => !st.eligible && st.blocking_reason)
    .map((st) => st.blocking_reason))].filter((r) => r !== "Registration is not currently open.");

  return (
    <section className="rounded-2xl border border-brand-sand/45 bg-white px-5 py-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-brand-taupe">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold ${
              windowOpen ? "bg-emerald-50 text-emerald-800" : "bg-brand-sand/20 text-brand-navy"
            }`}
          >
            {windowOpen ? <CheckCircle2 size={13} /> : <Clock3 size={13} />}
            {badge}
          </span>
        </div>
        <Link to="/contributions" className="inline-flex items-center gap-1.5 text-sm font-extrabold text-brand-navy hover:text-brand-junior">
          <HandHeart size={16} /> My contributions <ArrowRight size={14} />
        </Link>
      </div>

      <div className={`mt-3 grid gap-2 ${programs.length > 1 ? "sm:grid-cols-2" : ""}`}>
        {programs.map((p) => {
          const st = byProgram[p];
          const allowance = !st
            ? "Not set up"
            : st.unlimited_classes || (st.effective_class_limit == null && st.contribution_satisfied)
              ? "Unlimited classes"
              : st.contribution_required && !st.contribution_satisfied
                ? "Contribution required"
                : `${st.effective_class_limit}-class limit`;
          const Icon = allowance === "Unlimited classes" ? InfinityIcon : allowance.endsWith("limit") ? CheckCircle2 : LockKeyhole;
          return (
            <span
              key={p}
              className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl px-3 py-2 text-sm ${
                p === "junior" ? "bg-brand-junior/10" : "bg-brand-sky/15"
              }`}
            >
              <Icon size={15} className={p === "junior" ? "text-brand-junior" : "text-brand-navy"} />
              <strong className="text-brand-navy">{p === "junior" ? "Junior" : "Youth"}</strong>
              <span className="text-brand-navy">{allowance}</span>
              {st?.contribution_required && (
                <span className="text-brand-taupe">· Contribution {st.contribution_satisfied ? "met" : "not met"}</span>
              )}
            </span>
          );
        })}
      </div>

      {reasons.map((r) => (
        <p key={r} className="mt-2 text-sm font-semibold text-brand-navy">{r}</p>
      ))}
    </section>
  );
}

function formatDeadline(value) {
  if (!value) return "";
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

const todayEastern = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

// Withdraw from a registered class (one row may hold several sessions).
function WithdrawDialog({ group, studentName, busy, onClose, onConfirm }) {
  const sessions = group.offerings.filter((o) => o.can_withdraw && o.enrollment_id);
  const [selected, setSelected] = useState(sessions.map((o) => o.enrollment_id));
  const chosen = sessions.filter((o) => selected.includes(o.enrollment_id));
  const today = todayEastern();

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && !busy && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-brand-navy/55 p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
        <h2 className="text-lg font-extrabold text-brand-navy">Withdraw {studentName}</h2>
        <p className="mt-1 text-sm text-brand-taupe">{group.title}</p>

        <ul className="mt-4 space-y-2">
          {sessions.map((o) => {
            const refundable = !o.refund_deadline || today <= o.refund_deadline;
            return (
              <li key={o.enrollment_id}>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-brand-sand/50 p-3">
                  {sessions.length > 1 && (
                    <input type="checkbox" className="mt-1" checked={selected.includes(o.enrollment_id)}
                      onChange={() => setSelected((cur) => cur.includes(o.enrollment_id)
                        ? cur.filter((x) => x !== o.enrollment_id) : [...cur, o.enrollment_id])} />
                  )}
                  <span className="text-sm">
                    <span className="block font-semibold text-brand-navy">{periodLabel(o.offering_period)}</span>
                    <span className={`block text-xs ${refundable ? "text-emerald-800" : "text-brand-taupe"}`}>
                      {Number(o.fee) > 0
                        ? refundable
                          ? `Class fee refundable through ${formatDeadline(o.refund_deadline)}`
                          : `No refund: the deadline was ${formatDeadline(o.refund_deadline)}`
                        : "No class fee"}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        <p className="mt-3 text-xs text-brand-taupe">
          The seat goes to the next student on the waitlist, if there is one.
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-secondary" disabled={busy} onClick={onClose}>Keep class</button>
          <button type="button" className="btn-danger" disabled={busy || chosen.length === 0} onClick={() => onConfirm(chosen)}>
            {busy ? "Withdrawing…" : `Withdraw${chosen.length > 1 ? ` from ${chosen.length} sessions` : ""}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// One waitlisted session: place in line (with Leave), or a seat offer (Accept / Decline).
function WaitlistChip({ entry, label, canAct, busy, onLeave, onAccept, price = 0 }) {
  const [confirming, setConfirming] = useState(false);
  const prefix = label ? `${label} · ` : "";

  if (entry.held) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
          {prefix}Exception approved · added after registration closes if there's room
        </span>
        {canAct && !confirming && (
          <button type="button" className="btn-icon-danger !p-1.5" disabled={busy} title="Leave this line"
            aria-label="Leave this line" onClick={() => setConfirming(true)}>
            <Trash2 size={15} />
          </button>
        )}
        {canAct && confirming && (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-800">
            Leave the line?
            <button type="button" disabled={busy} onClick={onLeave} className="rounded-md bg-red-700 px-2 py-0.5 font-semibold text-white">Leave</button>
            <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="font-semibold underline">Cancel</button>
          </span>
        )}
      </span>
    );
  }

  if (entry.waitlist_status === "offered") {
    const expires = entry.offer_expires_at
      ? new Date(entry.offer_expires_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
      : null;
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-brand-gold/30 px-2 py-0.5 text-[11px] font-bold text-brand-navy">
        {prefix}Seat offered{expires && <span className="font-normal">· {price > 0 ? "accept and pay" : "accept"} by {expires}</span>}
        {canAct && (
          <>
            <button type="button" disabled={busy} onClick={onAccept} className="rounded-full bg-brand-navy px-2 py-0.5 text-white">
              {price > 0 ? `Accept & pay ${money(price)}` : "Accept"}
            </button>
            <button type="button" disabled={busy} onClick={onLeave} className="underline">Decline</button>
          </>
        )}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-brand-navy">
        {prefix}#{entry.place_in_line} in line
      </span>
      {canAct && !confirming && (
        <button type="button" className="btn-icon-danger !p-1.5" disabled={busy}
          aria-label={`Leave waitlist${label ? ` for ${label}` : ""}`} title="Leave waitlist"
          onClick={() => setConfirming(true)}>
          <Trash2 size={15} />
        </button>
      )}
      {canAct && confirming && (
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-800">
          Leave this waitlist?
          <button type="button" disabled={busy} onClick={onLeave}
            className="rounded-md bg-red-700 px-2 py-0.5 font-semibold text-white hover:bg-red-800">Leave</button>
          <button type="button" disabled={busy} onClick={() => setConfirming(false)}
            className="font-semibold underline">Cancel</button>
        </span>
      )}
    </span>
  );
}

function PageShell({ year, children }) {
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold text-brand-navy">Registration</h1>
        <p className="mt-1 text-sm text-brand-taupe">
          {year ? `${year} · ` : ""}Check your family's registration status, plan classes on the weekly schedule, then check out everyone's classes together from the cart.
        </p>
      </header>
      {children}
    </div>
  );
}

function ErrorBox({ message }) {
  return <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{message}</p>;
}

function Notice({ children }) {
  return (
    <p className="flex gap-2 rounded-xl bg-brand-gold/15 px-4 py-3 text-sm text-brand-navy">
      <AlertTriangle size={18} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function ClassSummary({ item, periods }) {
  return (
    <div className="min-w-0">
      <p className="flex flex-wrap items-center gap-2 font-semibold text-brand-navy">
        {item.title}
        <PeriodBadge periods={periods ?? [item.offering_period]} />
      </p>
      <p className="mt-0.5 text-xs text-brand-taupe">
        {item.meetings?.length ? item.meetings.map(meetingText).join("; ") : "No set meeting time"}
        {Number(item.fee) > 0 && ` · ${priceText(item)}`}
      </p>
    </div>
  );
}

// Group a student's plan into rows: one per class, with the sessions they planned.
function groupPlan(plan) {
  const groups = [];
  const byKey = new Map();
  for (const c of plan) {
    const meet = (c.meetings || []).map((m) => `${m.day_of_week}-${m.start_time}-${m.duration_minutes}`).sort().join("|");
    const key = `${c.program}|${c.title}|${meet}`;
    if (!byKey.has(key)) {
      const g = { key, items: [] };
      byKey.set(key, g);
      groups.push(g);
    }
    byKey.get(key).items.push(c);
  }
  for (const g of groups) g.items.sort((a, b) => String(a.offering_period).localeCompare(String(b.offering_period)));
  return groups;
}

const shortSession = (p) =>
  ({ fall_session_1: "Fall 1", fall_session_2: "Fall 2", spring_session_1: "Spring 1", spring_session_2: "Spring 2" })[p] ||
  periodLabel(p);

function seatLabel(c) {
  if (c.is_full) return "Full";
  if (c.seats_remaining != null) return `${c.seats_remaining} seat${c.seats_remaining === 1 ? "" : "s"} left`;
  return "Open";
}

function PlanRow({ group, index, count, editable, busy, conflicts, registrationOpen, onMove, onRemove, onWaitlist, onOpen, exceptionActions }) {
  const items = group.items;
  const first = items[0];
  const multi = items.length > 1;
  const prefix = (c) => (multi ? `${shortSession(c.offering_period)}: ` : "");

  // Problems, one line each (session named when it only affects one of them).
  const problems = [];
  const add = (c, text) => problems.push(`${prefix(c)}${text}`);
  const allSame = (fn) => items.every((c) => fn(c)) && multi;
  const conflictNames = [...new Set(items.flatMap((c) => conflicts[c.class_offering_id] || []))];
  if (conflictNames.length) {
    const affected = items.filter((c) => conflicts[c.class_offering_id]);
    problems.push(`${affected.length === items.length || !multi ? "" : affected.map((c) => shortSession(c.offering_period)).join(", ") + ": "}Same time as ${conflictNames.join(", ")}`);
  }
  const checks = [
    [(c) => c.status !== "published" && c.status !== "registration_open", "No longer available"],
    [(c) => c.plannable_now === false, "Registration is not available for this existing class."],
    [(c) => c.plannable_now !== false && registrationOpen && c.registration_open_now === false, "Not part of the current registration period"],
  ];
  for (const [test, text] of checks) {
    if (allSame(test)) problems.push(text);
    else items.filter(test).forEach((c) => add(c, text));
  }

  const exception = items.find((c) => c.exception)?.exception || null;
  const needsException = items.some((c) => c.age_eligible === false) && exception?.status !== "approved";
  const waitlistOn = items.every((c) => c.join_waitlist_if_full);
  const sameSeats = !multi; // one chip per planned session, each removable on its own

  return (
    <li className={`rounded-xl border border-brand-sand/50 px-3 py-2.5 ${problems.length || needsException ? "border-l-4 border-l-red-500" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-navy text-[11px] font-bold text-white">
          {index + 1}
        </span>

        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <ClassTitleButton title={first.title} onClick={() => onOpen?.(first)} />
            <PeriodBadge periods={items.map((c) => c.offering_period)} />
            <span className="text-xs text-brand-taupe">
              {first.meetings?.length ? first.meetings.map(meetingText).join("; ") : "No set meeting time"}
            </span>
          </p>
        </div>

        {/* Seats: one chip, or one per planned session when they differ */}
        <div className="flex flex-wrap items-center gap-1">
          {(sameSeats ? [first] : items).map((c) => (
            <span
              key={c.plan_item_id}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                c.is_full ? "bg-brand-gold/25 text-brand-navy" : "bg-emerald-50 text-emerald-800"
              }`}
            >
              {!sameSeats && `${shortSession(c.offering_period)} · `}
              {seatLabel(c)}
              {editable && multi && (
                <button type="button" aria-label={`Remove ${shortSession(c.offering_period)} only`} title="Remove this session only"
                  disabled={busy} onClick={() => onRemove([c])} className="ml-0.5 opacity-60 hover:opacity-100">×</button>
              )}
            </span>
          ))}
        </div>

        {editable && (
          <div className="flex shrink-0 items-center gap-1">
            <label className="mr-1 inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-brand-navy" title="If a session is full when this registers, join its waitlist">
              <input type="checkbox" className="h-3.5 w-3.5" checked={waitlistOn} disabled={busy}
                onChange={(e) => onWaitlist(items, e.target.checked)} />
              Waitlist if full
            </label>
            <button type="button" className="btn-icon !p-1.5" aria-label="Move up" disabled={busy || index === 0} onClick={() => onMove(index, -1)}>
              <ArrowUp size={15} />
            </button>
            <button type="button" className="btn-icon !p-1.5" aria-label="Move down" disabled={busy || index === count - 1} onClick={() => onMove(index, 1)}>
              <ArrowDown size={15} />
            </button>
            <button type="button" className="btn-icon-danger !p-1.5" aria-label={multi ? "Remove all sessions from plan" : "Remove from plan"}
              title={multi ? "Remove all planned sessions" : "Remove from plan"} disabled={busy} onClick={() => onRemove(items)}>
              <Trash2 size={15} />
            </button>
          </div>
        )}
      </div>

      {problems.map((t) => (
        <p key={t} className="mt-1 flex items-center gap-1 pl-9 text-xs font-semibold text-red-700">
          <AlertTriangle size={13} className="shrink-0" /> {t}
        </p>
      ))}
      {(needsException || exception) && (
        <ExceptionLine
          exception={exception}
          needed={needsException}
          offeringId={first.class_offering_id}
          classProgram={first.program}
          busy={busy}
          {...exceptionActions}
        />
      )}

    </li>
  );
}

// Age exception for the whole class (all sessions): request, status, withdraw.
function ExceptionLine({ exception, needed, offeringId, classProgram, busy, studentName, studentProgram, canAct, request, withdraw }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const status = exception?.status;

  if (status === "approved") {
    return (
      <p className="mt-1 pl-9 text-xs font-semibold text-emerald-700">
        <CheckCircle2 size={13} className="mr-1 inline align-[-2px]" />
        Exception approved for all sessions{exception.review_notes ? ` · “${exception.review_notes}”` : ""}
      </p>
    );
  }
  if (!needed) return null;

  if (status === "pending") {
    return (
      <p className="mt-1 flex flex-wrap items-center gap-2 pl-9 text-xs font-semibold text-brand-navy">
        <span className="rounded-full bg-brand-gold/30 px-2 py-0.5">Exception requested · waiting for the teacher</span>
        {canAct && (
          <button type="button" disabled={busy} onClick={() => withdraw(exception.id)} className="underline">Withdraw request</button>
        )}
      </p>
    );
  }

  return (
    <div className="mt-1 pl-9 text-xs">
      <p className="flex flex-wrap items-center gap-2 font-semibold text-red-700">
        <AlertTriangle size={13} className="shrink-0" />
        {status === "denied"
          ? `Exception denied${exception.review_notes ? `: “${exception.review_notes}”` : ""}`
          : classProgram && studentProgram && classProgram !== studentProgram
            ? `This is a ${classProgram === "junior" ? "Junior" : "Youth"} class. An exception is needed.`
            : "Outside this class's age range. An exception is needed."}
        {canAct && !open && (
          <button type="button" disabled={busy} onClick={() => setOpen(true)}
            className="rounded-lg border border-brand-navy px-2 py-0.5 font-bold text-brand-navy hover:bg-brand-sky/10">
            {status === "denied" ? "Ask again" : "Request an exception"}
          </button>
        )}
      </p>
      {open && (
        <form
          className="mt-2 max-w-xl space-y-2 rounded-xl border border-brand-sand/50 bg-brand-sand/5 p-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!reason.trim()) return;
            await request(offeringId, reason.trim());
            setOpen(false);
            setReason("");
          }}
        >
          <label className="block font-semibold text-brand-navy">
            Why is this class a good fit for {studentName}?
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-brand-sand/60 px-2 py-1.5 font-normal text-brand-navy"
            />
          </label>
          <p className="text-brand-taupe">
            One request covers every session of this class. The teacher can answer any time; if approved, {studentName} is added after registration closes if there's room.
          </p>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary !px-3 !py-1.5 text-xs" disabled={busy || !reason.trim()}>Send request</button>
            <button type="button" className="text-xs font-bold underline" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

// ---------- family cart ----------
// Every child's planned classes that are open for registration right now. Untick to leave one for later.
function FamilyCart({ data, busy, discounts, onCheckout, onPayLink }) {
  const [skipped, setSkipped] = useState(() => new Set()); // plan_item_ids left out this time

  const groups = data.students
    .filter((st) => (st.can_register || st.can_send_pay_link) && st.registration_status?.eligible)
    .map((st) => ({
      student: st,
      rows: st.plan
        .filter((c) => c.registration_open_now !== false)
        .map((c) => {
          const needsException = c.age_eligible === false && c.exception?.status !== "approved";
          const discount = discounts?.get(`${st.id}:${c.class_offering_id}`) ?? null;
          const price = discount ? 0 : classPrice(c, { funded: st.state_funded }).total;
          return { student: st, c, needsException, price, discount };
        }),
    }))
    .filter((g) => g.rows.length > 0);

  if (groups.length === 0) return null;

  const all = groups.flatMap((g) => g.rows);
  const isOn = (r) => !r.needsException && !skipped.has(r.c.plan_item_id);
  // Bring-a-friend students are paid for by their own parent, through a pay link.
  const friendGroups = groups.filter((g) => g.student.is_bring_a_friend);
  const familyRows = groups.filter((g) => !g.student.is_bring_a_friend).flatMap((g) => g.rows);
  const picked = familyRows.filter(isOn);
  const total = picked.reduce((sum, r) => sum + (r.c.is_full ? 0 : r.price), 0);
  const pickedAll = all.filter(isOn);

  function toggle(id, on) {
    setSkipped((cur) => {
      const next = new Set(cur);
      if (on) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <section id="cart" className="scroll-mt-24 rounded-2xl border border-brand-navy/25 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-brand-sand/30 px-5 py-3">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-brand-navy">
          <ShoppingCart size={18} /> Cart
          <span className="text-sm font-semibold text-brand-taupe">{pickedAll.length} of {all.length}</span>
        </h2>
        <Link to="/classes" className="text-sm font-semibold text-brand-navy underline">Add more classes</Link>
      </div>

      <div className="divide-y divide-brand-sand/30">
        {groups.map((g) => (
          <div key={g.student.id} className="px-5 py-3">
            <p className="mb-1 text-xs font-extrabold uppercase tracking-wide text-brand-taupe">
              {g.student.is_self ? "Me" : g.student.first_name}
              {g.student.is_bring_a_friend && <span className="ml-2 normal-case tracking-normal text-brand-gold">Bring A Friend · their parent pays</span>}
            </p>
            <ul className="space-y-1">
              {g.rows.map((r) => {
                const on = !r.needsException && !skipped.has(r.c.plan_item_id);
                return (
                  <li key={r.c.plan_item_id}>
                    <label className={`flex items-center gap-3 rounded-lg px-1 py-1 text-sm ${r.needsException ? "opacity-60" : "cursor-pointer hover:bg-brand-sand/10"}`}>
                      <input
                        type="checkbox"
                        className="h-4 w-4 shrink-0 accent-brand-navy"
                        checked={on}
                        disabled={r.needsException || busy}
                        onChange={(e) => toggle(r.c.plan_item_id, e.target.checked)}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="font-semibold text-brand-navy">{r.c.title}</span>
                        <span className="ml-2 text-xs text-brand-taupe">{periodLabel(r.c.offering_period)}</span>
                        {r.needsException && <span className="block text-xs text-brand-taupe">Needs an approved exception first</span>}
                        {!r.needsException && r.c.is_full && (
                          <span className="block text-xs font-semibold text-brand-navy">
                            {r.c.join_waitlist_if_full ? "Full · joins the waitlist (nothing to pay now)" : "Full · won't be registered"}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-right font-semibold text-brand-navy">
                        {r.c.is_full ? "—" : r.price > 0 ? money(r.price) : "Free"}
                        {r.discount && !r.c.is_full && (
                          <span className="block text-[11px] font-semibold text-emerald-700">{r.discount}</span>
                        )}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            {g.student.is_bring_a_friend && (() => {
              const on = g.rows.filter(isOn);
              const sum = on.reduce((t, r) => t + (r.c.is_full ? 0 : r.price), 0);
              return (
                <div className="mt-2 flex flex-col gap-2 rounded-xl bg-brand-gold/10 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-brand-taupe">
                    Seats are held 24 hours while {g.student.first_name}'s parent pays from a link you send them.
                  </p>
                  <button
                    type="button"
                    disabled={busy || on.length === 0}
                    onClick={() => onPayLink(on)}
                    className="btn-secondary inline-flex shrink-0 items-center justify-center gap-2 !px-4 !py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                    {on.length === 0 ? "Pick a class" : sum > 0 ? `Send pay link · ${money(sum)}` : "Register"}
                  </button>
                </div>
              );
            })()}
          </div>
        ))}
      </div>

      {familyRows.length > 0 && (
      <div className="flex flex-col gap-3 rounded-b-2xl border-t border-brand-sand/30 bg-brand-sand/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-brand-taupe">
          Seats aren't held until you begin checkout. Then they're held for 10 minutes while you pay.
        </p>
        <button
          type="button"
          disabled={busy || picked.length === 0}
          onClick={() => onCheckout(picked)}
          className="btn-primary inline-flex shrink-0 items-center justify-center gap-2 !px-5 !py-2.5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <ShoppingCart size={16} />}
          {picked.length === 0 ? "Pick a class" : total > 0 ? `Check out ${money(total)}` : "Register"}
        </button>
      </div>
      )}
    </section>
  );
}

function PayLinkCreated({ link, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-navy/30 p-4" role="dialog" aria-modal="true" aria-label="Send the pay link">
      <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-extrabold text-brand-navy">Send this to {link.parent_name || `${link.student_name}'s parent`}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded p-1 text-brand-taupe hover:bg-brand-sand/20"><X size={18} /></button>
        </div>
        <p className="mt-1 text-sm text-brand-taupe">
          {link.student_name}'s seats are held for 24 hours ({money(link.total)}). Their parent opens the link and pays with a card; no account needed.
        </p>
        <div className="mt-3"><PayLinkShare link={link} /></div>
        <p className="mt-3 text-xs text-brand-taupe">You can share it again or cancel it from "Waiting for a parent to pay" on this page.</p>
        <div className="mt-4 text-right">
          <button type="button" onClick={onClose} className="btn-secondary !px-4 !py-2 text-sm">Done</button>
        </div>
      </div>
    </div>
  );
}

function Results({ results, onClose }) {
  const label = {
    enrolled: "Registered",
    held: "In line · added after registration closes if there's room",
    awaiting_payment: "Seat held · waiting for payment",
    awaiting_parent_payment: "Seat held 24 hours · waiting for their parent to pay",
    already_enrolled: "Already registered",
    waitlisted: "Waitlisted",
    full: "Full (not waitlisted)",
    not_registered: "Not registered",
  };
  return (
    <section className="space-y-2 rounded-2xl border border-brand-navy/30 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-brand-navy">Registration results</h2>
        <button type="button" onClick={onClose} className="text-sm font-semibold text-brand-navy underline">Dismiss</button>
      </div>
      {results.length === 0 && <p className="text-sm text-brand-taupe">There was nothing to register.</p>}
      <ul className="divide-y divide-brand-sand/40">
        {results.map((r, i) => {
          const good = r.result === "enrolled" || r.result === "already_enrolled";
          return (
            <li key={r.plan_item_id ?? `${r.offering_id}-${i}`} className="py-2 text-sm">
              <span className="font-semibold text-brand-navy">{r.title}</span>
              {r.student_name && <span className="ml-1 text-brand-taupe">· {r.student_name}</span>}
              <span className={`ml-2 font-bold ${good ? "text-green-700" : ["waitlisted", "awaiting_payment", "held"].includes(r.result) ? "text-brand-navy" : "text-red-700"}`}>
                {label[r.result] || r.result}
                {r.result === "waitlisted" && r.waitlist_position ? ` (#${r.waitlist_position})` : ""}
              </span>
              {!good && r.result !== "awaiting_payment" && r.message && <p className="text-xs text-brand-taupe">{r.message}</p>}
              {r.schedule_conflicts?.length > 0 && (
                <p className="text-xs text-red-700">Has a time conflict with another class.</p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}