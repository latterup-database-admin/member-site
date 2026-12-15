import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, ChevronRight, CreditCard, Loader2, Lock, Printer, ReceiptText, X } from "lucide-react";
import { getPaymentsData, startCheckout } from "../data/payments";

// Payments: what the family owes, and paying it through Stripe's secure checkout.
// Latter UP covers the card fee, so families pay exactly what's shown.

const money = (v) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(v ?? 0));

const PERIODS = {
  fall: "Fall",
  spring: "Spring",
  year_long: "Year-long",
  fall_session_1: "Fall Session 1",
  fall_session_2: "Fall Session 2",
  spring_session_1: "Spring Session 1",
  spring_session_2: "Spring Session 2",
};

function formatDate(value) {
  if (!value) return "";
  // due_at is the end of the due day in Eastern time; show that day.
  const d = new Date(new Date(value).getTime() - 1000);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });
}

function chargeTitle(c) {
  if (c.type === "membership_dues") return "Membership dues";
  return c.course_title || c.description || "Charge";
}

function chargeDetail(c) {
  return [c.student_name, PERIODS[c.offering_period]].filter(Boolean).join(" · ");
}

const STATUS = {
  paid: ["Paid", "bg-emerald-50 text-emerald-700"],
  waived: ["Waived", "bg-stone-100 text-brand-taupe"],
  refunded: ["Refunded", "bg-stone-100 text-brand-taupe"],
  partially_paid: ["Partly paid", "bg-brand-gold/20 text-brand-navy"],
};

const PAYMENT_STATUS = {
  succeeded: "Paid",
  processing: "Processing",
  failed: "Didn't go through",
  refunded: "Refunded",
  partially_refunded: "Partly refunded",
};

export default function PaymentsPage() {
  const [params, setParams] = useSearchParams();
  const checkoutResult = params.get("checkout");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null); // Set of charge ids, null until loaded
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    getPaymentsData()
      .then((d) => {
        setData(d);
        setSelected((s) => s ?? new Set(d.charges.filter((c) => c.can_pay).map((c) => c.id)));
      })
      .catch((err) => setError(err.message));
  }, [reload]);

  // Right after paying, Stripe's confirmation can take a few seconds to arrive: check again a few times.
  useEffect(() => {
    if (checkoutResult !== "success") return undefined;
    let n = 0;
    const t = setInterval(() => {
      n += 1;
      setReload((r) => r + 1);
      if (n >= 5) clearInterval(t);
    }, 3000);
    return () => clearInterval(t);
  }, [checkoutResult]);

  const due = useMemo(() => (data?.charges ?? []).filter((c) => c.can_pay), [data]);
  const picked = due.filter((c) => selected?.has(c.id));
  const total = picked.reduce((sum, c) => sum + Number(c.balance_due), 0);
  const overdue = due.filter((c) => c.overdue);
  const nextDue = due.filter((c) => c.due_at && !c.overdue).sort((a, b) => a.due_at.localeCompare(b.due_at))[0];

  async function pay() {
    setPaying(true);
    setPayError("");
    try {
      const url = await startCheckout(picked.map((c) => c.id));
      window.location.assign(url);
    } catch (err) {
      setPayError(err.message);
      setPaying(false);
    }
  }

  function toggle(id, on) {
    setSelected((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  }

  if (error) return <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>;
  if (!data) return <p className="text-brand-taupe">Loading…</p>;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header>
        <h1 className="brand-title text-3xl text-brand-navy">Payments</h1>
        <p className="mt-1 text-sm text-brand-taupe">Membership dues and class fees for your family.</p>
      </header>

      {checkoutResult === "success" && (
        <Banner tone="green" onClose={() => setParams({}, { replace: true })}>
          <CheckCircle2 size={18} /> Thank you! Your payment went through. Stripe is emailing your receipt, and this page updates in a moment.
        </Banner>
      )}
      {checkoutResult === "cancelled" && (
        <Banner tone="sand" onClose={() => setParams({}, { replace: true })}>
          Payment cancelled. Nothing was charged.
        </Banner>
      )}

      {/* Summary */}
      <section className="grid gap-3 sm:grid-cols-3">
        <Stat label="Balance due" value={money(data.balance_due)} strong />
        <Stat
          label={overdue.length ? "Overdue" : "Next due date"}
          value={overdue.length ? `${overdue.length} ${overdue.length === 1 ? "item" : "items"}` : nextDue ? formatDate(nextDue.due_at) : "—"}
          warn={overdue.length > 0}
        />
        <Stat
          label="Total paid"
          value={money(
            data.payments
              .filter((p) => p.status === "succeeded")
              .reduce((s, p) => s + Number(p.amount) - (p.refunds ?? []).reduce((t, x) => t + Number(x.amount), 0), 0),
          )}
        />
      </section>

      {/* What's due */}
      <section className="overflow-hidden rounded-2xl border border-brand-sand/45 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-sand/30 px-5 py-3">
          <h2 className="text-lg font-extrabold text-brand-navy">What's due</h2>
          {due.length > 1 && (
            <button
              type="button"
              className="text-sm font-bold text-brand-navy underline-offset-2 hover:underline"
              onClick={() => setSelected(picked.length === due.length ? new Set() : new Set(due.map((c) => c.id)))}
            >
              {picked.length === due.length ? "Clear selection" : "Select all"}
            </button>
          )}
        </div>
        {due.length === 0 ? (
          <p className="flex items-center gap-2 px-5 py-6 text-sm font-semibold text-emerald-800">
            <CheckCircle2 size={18} /> You're all paid up.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-brand-sand/25">
              {due.map((c) => (
                <li key={c.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-5 py-3 hover:bg-brand-sky/5">
                    <input type="checkbox" className="h-4 w-4" checked={selected?.has(c.id) ?? false} onChange={(e) => toggle(c.id, e.target.checked)} disabled={paying} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-brand-navy">{chargeTitle(c)}</span>
                      <span className="block text-xs text-brand-taupe">
                        {[chargeDetail(c), c.status === "partially_paid" && `${money(c.paid_amount)} of ${money(c.amount)} paid`].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="hidden text-right text-xs sm:block">
                      {c.due_at &&
                        (c.overdue ? (
                          <span className="inline-flex items-center gap-1 font-extrabold text-[#9f3d39]">
                            <AlertTriangle size={13} /> Overdue · was due {formatDate(c.due_at)}
                          </span>
                        ) : (
                          <span className="text-brand-taupe">Due {formatDate(c.due_at)}</span>
                        ))}
                    </span>
                    <span className="w-24 text-right font-extrabold text-brand-navy">{money(c.balance_due)}</span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-sand/30 bg-stone-50 px-5 py-4">
              <p className="flex items-center gap-1.5 text-xs text-brand-taupe">
                <Lock size={13} /> Secure checkout by Stripe. Latter UP covers the card fee.
              </p>
              <div className="flex items-center gap-3">
                {payError && <p role="alert" className="text-sm text-red-700">{payError}</p>}
                <button type="button" className="btn-primary inline-flex items-center gap-2 !px-5 !py-2.5" disabled={paying || picked.length === 0} onClick={pay}>
                  {paying ? <Loader2 size={16} className="animate-spin" /> : <CreditCard size={16} />}
                  {paying ? "Opening checkout…" : picked.length === 0 ? "Pick something to pay" : `Pay ${money(total)}`}
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <History data={data} />
    </div>
  );
}

const METHOD = { stripe: "Card", check: "Check", cash: "Cash", bank: "Bank transfer" };

function shortDate(value) {
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// One list, newest first: each payment with what it covered, plus anything waived or refunded.
function History({ data }) {
  const [receipt, setReceipt] = useState(null);
  const byId = Object.fromEntries(data.charges.map((c) => [c.id, c]));
  const covered = new Set(data.payments.flatMap((p) => (p.items ?? []).map((i) => i.charge_id)));

  const rows = [
    ...data.payments.map((p) => ({ kind: "payment", key: p.id, at: p.paid_at || p.created_at, p })),
    ...data.charges
      .filter((c) => !c.can_pay && (c.status === "waived" || ((c.status === "refunded" || c.status === "paid") && !covered.has(c.id))))
      .map((c) => ({ kind: "charge", key: c.id, at: c.settled_at || c.due_at, c })),
  ].sort((a, b) => String(b.at ?? "").localeCompare(String(a.at ?? "")));

  if (rows.length === 0) return null;

  return (
    <section className="rounded-2xl border border-brand-sand/45 bg-white shadow-sm">
      <h2 className="flex items-center gap-2 border-b border-brand-sand/30 px-5 py-3 text-lg font-extrabold text-brand-navy">
        <ReceiptText size={18} /> History
      </h2>
      <ul className="divide-y divide-brand-sand/25">
        {rows.map((r) =>
          r.kind === "payment" ? (
            <li key={r.key}>
              <button
                type="button"
                onClick={() => setReceipt(r.p)}
                className="group block w-full px-5 py-3 text-left hover:bg-brand-sand/10 focus-visible:bg-brand-sand/10"
              >
                <div className="flex items-center gap-3 text-sm">
                  <span className="w-28 shrink-0 text-brand-taupe">{shortDate(r.at)}</span>
                  <span className="min-w-0 flex-1 font-semibold text-brand-navy">
                    Payment · {METHOD[r.p.provider] ?? "Other"}
                  </span>
                  {r.p.status !== "succeeded" && (
                    <span className="rounded-full bg-brand-gold/20 px-2 py-0.5 text-[10px] font-extrabold uppercase text-brand-navy">
                      {PAYMENT_STATUS[r.p.status] ?? r.p.status}
                    </span>
                  )}
                  <span className="w-24 text-right font-bold text-brand-navy">{money(r.p.amount)}</span>
                  <ChevronRight size={16} className="shrink-0 text-brand-taupe group-hover:text-brand-navy" />
                </div>
                {r.p.items?.length > 0 && (
                  <ul className="mt-1.5 space-y-0.5 pr-7 sm:pl-[7.75rem]">
                    {r.p.items.map((i) => {
                      const c = byId[i.charge_id];
                      return (
                        <li key={i.charge_id} className="flex gap-3 text-xs text-brand-taupe">
                          <span className="min-w-0 flex-1 truncate">
                            {c ? chargeTitle(c) : "Charge"}
                            {c?.student_name ? ` · ${c.student_name}` : ""}
                          </span>
                          <span className="w-24 text-right">{money(i.amount)}</span>
                        </li>
                      );
                    })}
                    {(r.p.refunds ?? []).map((x, n) => {
                      const c = byId[x.charge_id];
                      return (
                        <li key={`refund-${n}`} className="flex gap-3 text-xs font-semibold text-emerald-700">
                          <span className="min-w-0 flex-1 truncate">
                            Refunded {shortDate(x.refunded_at)}{c ? ` · ${chargeTitle(c)}` : ""}
                          </span>
                          <span className="w-24 text-right">−{money(x.amount)}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </button>
            </li>
          ) : (
            <li key={r.key} className="flex items-center gap-3 px-5 py-3 text-sm">
              <span className="w-28 shrink-0 text-brand-taupe">{r.at ? shortDate(r.at) : ""}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-brand-navy">{chargeTitle(r.c)}</span>
                {(chargeDetail(r.c) || r.c.waiver_reason) && (
                  <span className="block text-xs text-brand-taupe">
                    {[chargeDetail(r.c), r.c.waiver_reason].filter(Boolean).join(" · ")}
                  </span>
                )}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${(STATUS[r.c.status] ?? [])[1] ?? ""}`}>
                {(STATUS[r.c.status] ?? [r.c.status])[0]}
              </span>
              <span className="w-24 text-right text-brand-navy">{money(r.c.amount)}</span>
            </li>
          ),
        )}
      </ul>
      {receipt && <Receipt payment={receipt} charges={byId} onClose={() => setReceipt(null)} />}
    </section>
  );
}

// A printable receipt for one payment.
function Receipt({ payment, charges, onClose }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const when = new Date(payment.paid_at || payment.created_at);
  const items = payment.items ?? [];
  const number = String(payment.id).slice(0, 8).toUpperCase();

  return createPortal(
    <div
      className="receipt-portal fixed inset-0 z-[70] flex items-center justify-center overscroll-contain bg-brand-navy/55 p-3 sm:p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <style>{`@media print {
        body > *:not(.receipt-portal) { display: none !important; }
        .receipt-portal { position: static !important; background: none !important; padding: 0 !important; display: block !important; }
        .receipt-card { box-shadow: none !important; border: none !important; max-height: none !important; max-width: none !important; }
        .receipt-actions { display: none !important; }
      }`}</style>
      <div role="dialog" aria-modal="true" aria-labelledby="receipt-title" className="receipt-card flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-2xl border border-brand-sand/40 bg-white shadow-2xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-brand-sand/30 p-5">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-brand-sky">Latter UP</p>
            <h2 id="receipt-title" className="mt-0.5 text-xl font-extrabold text-brand-navy">Receipt</h2>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="receipt-actions rounded-lg p-1 text-brand-taupe hover:bg-brand-sand/20">
            <X size={20} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
            <dt className="text-brand-taupe">Date</dt>
            <dd className="text-brand-navy">
              {when.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })},{" "}
              {when.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
            </dd>
            {payment.paid_by && (
              <>
                <dt className="text-brand-taupe">Paid by</dt>
                <dd className="text-brand-navy">{payment.paid_by}</dd>
              </>
            )}
            <dt className="text-brand-taupe">Method</dt>
            <dd className="text-brand-navy">{payment.provider === "stripe" ? "Card (Stripe)" : METHOD[payment.provider] ?? "Other"}</dd>
            <dt className="text-brand-taupe">Status</dt>
            <dd className="text-brand-navy">{PAYMENT_STATUS[payment.status] ?? payment.status}</dd>
            <dt className="text-brand-taupe">Receipt #</dt>
            <dd className="font-mono text-brand-navy">{number}</dd>
          </dl>

          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-brand-sand/50 text-left text-xs uppercase tracking-wide text-brand-taupe">
                <th className="pb-1.5 font-semibold">Item</th>
                <th className="pb-1.5 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-sand/30">
              {items.length === 0 && (
                <tr>
                  <td colSpan={2} className="py-2 text-brand-taupe">{payment.notes || "Payment"}</td>
                </tr>
              )}
              {items.map((i) => {
                const c = charges[i.charge_id];
                const partial = c && Number(i.amount) < Number(c.amount);
                return (
                  <tr key={i.charge_id}>
                    <td className="py-2 pr-3">
                      <span className="block font-semibold text-brand-navy">{c ? chargeTitle(c) : "Charge"}</span>
                      {c && (chargeDetail(c) || partial) && (
                        <span className="block text-xs text-brand-taupe">
                          {[chargeDetail(c), partial ? `part of ${money(c.amount)}` : ""].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-right align-top text-brand-navy">{money(i.amount)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-brand-navy/70">
                <td className="pt-2 font-extrabold text-brand-navy">Total paid</td>
                <td className="pt-2 text-right font-extrabold text-brand-navy">{money(payment.amount)}</td>
              </tr>
              {(payment.refunds ?? []).map((x, n) => {
                const c = charges[x.charge_id];
                return (
                  <tr key={`refund-${n}`}>
                    <td className="pt-1 text-emerald-700">
                      Refunded {shortDate(x.refunded_at)}{c ? ` · ${chargeTitle(c)}` : ""}
                    </td>
                    <td className="pt-1 text-right text-emerald-700">−{money(x.amount)}</td>
                  </tr>
                );
              })}
              {(payment.refunds ?? []).length > 0 && (
                <tr>
                  <td className="pt-1 font-extrabold text-brand-navy">Net paid</td>
                  <td className="pt-1 text-right font-extrabold text-brand-navy">
                    {money(Number(payment.amount) - payment.refunds.reduce((t, x) => t + Number(x.amount), 0))}
                  </td>
                </tr>
              )}
            </tfoot>
          </table>

          {payment.provider === "stripe" && (
            <p className="text-xs text-brand-taupe">Paid online through Stripe. Keep this for your records.</p>
          )}
        </div>

        <div className="receipt-actions flex shrink-0 justify-end gap-2 border-t border-brand-sand/30 p-4">
          <button type="button" className="btn-secondary inline-flex items-center gap-2" onClick={() => window.print()}>
            <Printer size={16} /> Print
          </button>
          <button type="button" className="btn-primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Stat({ label, value, strong = false, warn = false }) {
  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${warn ? "border-[#9f3d39]/30 bg-red-50" : strong ? "border-brand-navy bg-brand-navy text-white" : "border-brand-sand/45 bg-white"}`}>
      <p className={`text-xs font-extrabold uppercase tracking-wide ${strong ? "text-white/70" : warn ? "text-[#9f3d39]" : "text-brand-taupe"}`}>{label}</p>
      <p className={`mt-1 text-2xl font-extrabold ${strong ? "text-white" : warn ? "text-[#9f3d39]" : "text-brand-navy"}`}>{value}</p>
    </div>
  );
}

function Banner({ tone, onClose, children }) {
  const tones = { green: "border-emerald-200 bg-emerald-50 text-emerald-900", sand: "border-brand-sand/50 bg-brand-sand/15 text-brand-navy" };
  return (
    <div role="status" className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-semibold ${tones[tone]}`}>
      <span className="flex items-start gap-2">{children}</span>
      <button type="button" onClick={onClose} className="text-xs font-bold underline">
        Dismiss
      </button>
    </div>
  );
}