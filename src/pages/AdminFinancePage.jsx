import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Banknote, CheckCircle2, ChevronRight, CreditCard, Download, Loader2, Plus, RotateCcw, Search, X, XCircle } from "lucide-react";
import {
  approveRefund,
  denyRefund,
  loadAdminRefunds,
  loadFinanceFamilies,
  loadFinancePayments,
  loadHouseholdFinance,
  recordPayment,
  waiveCharge,
} from "../data/adminFinance";
import { usePermissions } from "../contexts/PermissionContext";

// Admin → Finance: refunds to approve, family balances (waive, record cash/check), and the payments list.

const money = (v) => Number(v ?? 0).toLocaleString("en-US", { style: "currency", currency: "USD" });
const shortDate = (v) => (v ? new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");
const METHOD = { stripe: "Card", cash: "Cash", check: "Check", bank: "Bank transfer", manual: "Recorded by hand", other: "Other" };
const SOURCE = { withdrawal: "Withdrew before the refund deadline", late_payment: "Paid after the seat hold ended" };

const TABS = [
  { key: "refunds", label: "Refunds" },
  { key: "families", label: "Families" },
  { key: "payments", label: "Payments" },
];

export default function AdminFinancePage() {
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("admin.finance.manage");
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "refunds";
  const [refundCount, setRefundCount] = useState(null);

  useEffect(() => {
    loadAdminRefunds("open").then((r) => setRefundCount(r?.length ?? 0)).catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <header>
        <Link to="/admin" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy">
          <ArrowLeft size={14} /> Admin
        </Link>
        <h1 className="brand-title mt-3 text-3xl text-brand-navy">Finance</h1>
        <p className="mt-1 text-sm text-brand-taupe">Refunds, family balances and payments.</p>
      </header>

      <nav role="tablist" aria-label="Finance sections" className="flex flex-wrap gap-1 border-b border-brand-sand/40">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setParams(t.key === "refunds" ? {} : { tab: t.key }, { replace: true })}
            className={`focus-ring -mb-px inline-flex items-center gap-2 rounded-t-xl border-b-2 px-4 py-2.5 text-sm font-extrabold transition ${
              tab === t.key ? "border-brand-navy text-brand-navy" : "border-transparent text-brand-taupe hover:text-brand-navy"
            }`}
          >
            {t.label}
            {t.key === "refunds" && refundCount > 0 && (
              <span className="rounded-full bg-brand-gold/25 px-2 py-0.5 text-[10px] font-extrabold text-brand-navy">{refundCount}</span>
            )}
          </button>
        ))}
      </nav>

      {tab === "refunds" && <RefundsTab canManage={canManage} onCount={setRefundCount} />}
      {tab === "families" && <FamiliesTab canManage={canManage} />}
      {tab === "payments" && <PaymentsTab />}
    </div>
  );
}

// ---------- Refunds ----------
function RefundsTab({ canManage, onCount }) {
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "done" ? "done" : "open";
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [approving, setApproving] = useState(null);
  const [denying, setDenying] = useState(null);
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setError("");
    try {
      const [list, open] = await Promise.all([loadAdminRefunds(view), view === "open" ? null : loadAdminRefunds("open")]);
      setRows(list ?? []);
      onCount((view === "open" ? list : open)?.length ?? 0);
    } catch (e) {
      setError(e.message);
      setRows([]);
    }
  }, [view, onCount]);

  useEffect(() => {
    setRows(null);
    refresh();
  }, [refresh]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[["open", "Waiting"], ["done", "Done"]].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setParams(key === "open" ? {} : { view: key }, { replace: true })}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
              view === key ? "bg-brand-navy text-white" : "bg-white text-brand-navy ring-1 ring-brand-sand hover:bg-brand-sand/20"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {notice && (
        <p role="status" className="flex items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {notice}
          <button type="button" onClick={() => setNotice("")} aria-label="Dismiss" className="rounded p-0.5 hover:bg-green-100"><X size={16} /></button>
        </p>
      )}
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
      {rows === null && <p className="text-sm text-brand-taupe">Loading…</p>}
      {rows?.length === 0 && !error && (
        <p className="rounded-2xl border border-brand-sand/45 bg-white p-6 text-sm text-brand-taupe shadow-sm">
          {view === "open" ? "No refunds waiting. Nice!" : "No refunds in the last year."}
        </p>
      )}

      {rows?.length > 0 && (
        <ul className="space-y-3">
          {rows.map((r) => (
            <RefundCard
              key={r.id}
              r={r}
              canManage={canManage}
              onApprove={() => setApproving(r)}
              onDeny={() => setDenying(r)}
            />
          ))}
        </ul>
      )}

      {approving && (
        <ApproveDialog
          r={approving}
          onClose={() => setApproving(null)}
          onDone={(msg) => {
            setApproving(null);
            setNotice(msg);
            refresh();
          }}
        />
      )}
      {denying && (
        <DenyDialog
          r={denying}
          onClose={() => setDenying(null)}
          onDone={(msg) => {
            setDenying(null);
            setNotice(msg);
            refresh();
          }}
        />
      )}
    </div>
  );
}

function RefundCard({ r, canManage, onApprove, onDeny }) {
  const card = r.payment?.provider === "stripe";
  const waiting = r.status === "due" || r.status === "pending";
  const what = r.class ? `${r.student ? `${r.student} · ` : ""}${r.class}` : "Payment";
  return (
    <li className="rounded-2xl border border-brand-sand/45 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-extrabold text-brand-navy">{r.family || "Family"}</span>
            {!waiting && (
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                r.status === "succeeded" ? "bg-emerald-50 text-emerald-700" : "bg-stone-100 text-brand-taupe"
              }`}>
                {r.status === "succeeded" ? "Refunded" : "Denied"}
              </span>
            )}
            {r.status === "pending" && (
              <span className="rounded-full bg-brand-gold/25 px-2 py-0.5 text-[10px] font-extrabold uppercase text-brand-navy">Sending…</span>
            )}
          </p>
          <p className="mt-0.5 text-sm text-brand-navy">{what}</p>
          <p className="mt-0.5 text-xs text-brand-taupe">
            {SOURCE[r.source] || r.reason}
            {r.withdrawn_at ? ` · withdrew ${shortDate(r.withdrawn_at)}` : ""}
          </p>
          {r.payment && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-brand-taupe">
              {card ? <CreditCard size={13} /> : <Banknote size={13} />}
              Paid {money(r.original_amount)} by {METHOD[r.payment.provider] ?? "other"}
              {r.payment.paid_at ? ` on ${shortDate(r.payment.paid_at)}` : ""}
              {r.payment.paid_by ? ` · ${r.payment.paid_by}` : ""}
            </p>
          )}
          {!waiting && (
            <p className="mt-1 text-xs text-brand-taupe">
              {r.status === "succeeded" ? `Refunded ${money(r.amount)}` : "Denied"}
              {r.decided_by ? ` by ${r.decided_by}` : ""}
              {r.decided_at ? ` on ${shortDate(r.decided_at)}` : ""}
              {r.note ? ` · “${r.note}”` : ""}
            </p>
          )}
          {waiting && r.note && <p className="mt-1 text-xs font-semibold text-red-700">{r.note}</p>}
        </div>
        <div className="flex flex-col items-end gap-2">
          <span className="text-lg font-extrabold text-brand-navy">{money(waiting ? r.original_amount : r.amount)}</span>
          {waiting && canManage && r.status === "due" && (
            <div className="flex gap-2">
              <button type="button" onClick={onDeny} className="btn-secondary !px-3 !py-1.5 text-sm">Deny</button>
              <button type="button" onClick={onApprove} className="btn-primary inline-flex items-center gap-1.5 !px-3 !py-1.5 text-sm">
                <RotateCcw size={15} /> Refund
              </button>
            </div>
          )}
          {waiting && !canManage && <span className="text-xs text-brand-taupe">Someone with Finance access can approve</span>}
        </div>
      </div>
    </li>
  );
}

function Dialog({ title, children, footer, onClose, busy }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [busy, onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-brand-navy/55 p-3 sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="finance-dialog-title" className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-2xl border border-brand-sand/40 bg-white shadow-2xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-brand-sand/30 p-5">
          <h2 id="finance-dialog-title" className="text-xl font-extrabold text-brand-navy">{title}</h2>
          <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className="rounded-lg p-1 text-brand-taupe hover:bg-brand-sand/20 disabled:opacity-50">
            <X size={20} />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">{children}</div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-brand-sand/30 p-4">{footer}</div>
      </div>
    </div>,
    document.body,
  );
}

function Summary({ r }) {
  return (
    <div className="rounded-xl bg-brand-sand/10 px-4 py-3 text-sm">
      <p className="font-extrabold text-brand-navy">{r.family}</p>
      <p className="text-brand-navy">{r.class ? `${r.student ? `${r.student} · ` : ""}${r.class}` : "Payment"}</p>
      <p className="text-xs text-brand-taupe">
        Paid {money(r.original_amount)} by {METHOD[r.payment?.provider] ?? "other"}
        {r.payment?.paid_at ? ` on ${shortDate(r.payment.paid_at)}` : ""}
      </p>
    </div>
  );
}

function ApproveDialog({ r, onClose, onDone }) {
  const card = r.payment?.provider === "stripe";
  const [amount, setAmount] = useState(String(Number(r.original_amount).toFixed(2)));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const value = Number(amount);
  const valid = Number.isFinite(value) && value > 0 && value <= Number(r.original_amount);
  const partial = valid && value < Number(r.original_amount);

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await approveRefund(r.id, Math.round(value * 100) / 100, note);
      onDone(card ? `Refunded ${money(value)} to ${r.family}'s card.` : `Marked ${money(value)} as refunded to ${r.family}.`);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Approve refund"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn-secondary" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary inline-flex items-center gap-2" disabled={busy || !valid || (partial && !note.trim())} onClick={submit}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
            {card ? `Refund ${valid ? money(value) : ""} to card` : `Mark ${valid ? money(value) : ""} refunded`}
          </button>
        </>
      }
    >
      <Summary r={r} />
      <label className="block text-sm">
        <span className="font-semibold text-brand-navy">Amount to refund</span>
        <span className="mt-1 flex items-center gap-2">
          <span className="text-brand-taupe">$</span>
          <input
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            max={r.original_amount}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-32 rounded-lg border border-brand-sand/60 px-3 py-2 text-brand-navy"
          />
          <span className="text-xs text-brand-taupe">up to {money(r.original_amount)}</span>
        </span>
      </label>
      <label className="block text-sm">
        <span className="font-semibold text-brand-navy">Note {partial ? "(needed for a partial refund)" : "(optional)"}</span>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={partial ? "e.g. Kept the materials fee" : ""}
          className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-brand-navy"
        />
      </label>
      <p className="text-xs text-brand-taupe">
        {card
          ? "Stripe sends the money back to the card they paid with. It usually shows up in 5–10 days. The family gets a notification."
          : "Pay the family back yourself (cash or check), then mark it here so their records match. The family gets a notification."}
      </p>
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
    </Dialog>
  );
}

function DenyDialog({ r, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await denyRefund(r.id, reason.trim());
      onDone(`Refund denied. ${r.family} was told why.`);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Deny refund"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn-secondary" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-red-800 disabled:opacity-50" disabled={busy || !reason.trim()} onClick={submit}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <XCircle size={16} />}
            Deny refund
          </button>
        </>
      }
    >
      <Summary r={r} />
      <label className="block text-sm">
        <span className="font-semibold text-brand-navy">Reason (the family will see this)</span>
        <textarea
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-brand-navy"
        />
      </label>
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
    </Dialog>
  );
}

// ---------- Families ----------
// Families who owe something, or search by family or person name. Click one to see everything.
const STATUS_TAG = {
  unpaid: ["Unpaid", "bg-brand-gold/20 text-brand-navy"],
  partially_paid: ["Partly paid", "bg-brand-gold/20 text-brand-navy"],
  paid: ["Paid", "bg-emerald-50 text-emerald-700"],
  waived: ["Waived", "bg-stone-100 text-brand-taupe"],
  refunded: ["Refunded", "bg-stone-100 text-brand-taupe"],
};

const dueDate = (v) => (v ? new Date(new Date(v).getTime() - 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }) : "");
const chargeName = (c) => (c.type === "membership_dues" ? "Membership dues" : c.class || c.description || "Charge");

function FamiliesTab({ canManage }) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);

  const load = useCallback(() => {
    setError("");
    return loadFinanceFamilies(search)
      .then((r) => setRows(r ?? []))
      .catch((e) => {
        setError(e.message);
        setRows([]);
      });
  }, [search]);

  useEffect(() => {
    setRows(null);
    load();
  }, [load]);

  // Search as you type, after a short pause.
  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <div className="space-y-4">
      <label className="relative block max-w-md">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-taupe" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search a family or person"
          className="w-full rounded-xl border border-brand-sand/60 bg-white py-2.5 pl-9 pr-3 text-sm text-brand-navy"
        />
      </label>
      <p className="text-xs text-brand-taupe">{search ? `Families matching “${search}”` : "Families who owe something, biggest balance first."}</p>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
      {rows === null && <p className="text-sm text-brand-taupe">Loading…</p>}
      {rows?.length === 0 && !error && (
        <p className="rounded-2xl border border-brand-sand/45 bg-white p-6 text-sm text-brand-taupe shadow-sm">
          {search ? "No families match that." : "Nobody owes anything right now."}
        </p>
      )}
      {rows?.length > 0 && (
        <ul className="divide-y divide-brand-sand/30 overflow-hidden rounded-2xl border border-brand-sand/45 bg-white shadow-sm">
          {rows.map((f) => (
            <li key={f.id}>
              <button type="button" onClick={() => setOpenId(f.id)} className="group flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-brand-sand/10">
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold text-brand-navy">{f.family}</span>
                  <span className="block text-xs text-brand-taupe">
                    {f.last_paid_at ? `Last paid ${shortDate(f.last_paid_at)}` : "No payments yet"}
                    {f.status && f.status !== "active" ? ` · ${f.status}` : ""}
                  </span>
                </span>
                {Number(f.overdue) > 0 && (
                  <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-extrabold uppercase text-red-700">{money(f.overdue)} overdue</span>
                )}
                <span className={`w-24 text-right font-extrabold ${Number(f.balance_due) > 0 ? "text-brand-navy" : "text-brand-taupe"}`}>
                  {Number(f.balance_due) > 0 ? money(f.balance_due) : "Paid up"}
                </span>
                <ChevronRight size={16} className="shrink-0 text-brand-taupe group-hover:text-brand-navy" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {openId && (
        <FamilyDrawer
          householdId={openId}
          canManage={canManage}
          onClose={() => setOpenId(null)}
          onChanged={load}
        />
      )}
    </div>
  );
}

function FamilyDrawer({ householdId, canManage, onClose, onChanged }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [waiving, setWaiving] = useState(null);
  const [recording, setRecording] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(() => {
    setError("");
    return loadHouseholdFinance(householdId).then(setData).catch((e) => setError(e.message));
  }, [householdId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && !waiving && !recording && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, waiving, recording]);

  const charges = data?.charges ?? [];
  const due = charges.filter((c) => c.status === "unpaid" || c.status === "partially_paid");
  const settled = charges.filter((c) => !(c.status === "unpaid" || c.status === "partially_paid"));
  const byId = Object.fromEntries(charges.map((c) => [c.id, c]));

  function changed(msg) {
    setNotice(msg);
    load();
    onChanged();
  }

  return createPortal(
    <div className="fixed inset-0 z-[65] flex justify-end bg-brand-navy/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-labelledby="family-finance-title" className="flex h-full w-full max-w-2xl flex-col bg-brand-cream shadow-2xl sm:rounded-l-2xl" style={{ background: "#faf8f5" }}>
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-brand-sand/40 bg-white p-5">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-brand-sky">Family finances</p>
            <h2 id="family-finance-title" className="mt-0.5 text-2xl font-extrabold text-brand-navy">{data?.household?.family ?? "Loading…"}</h2>
            {data && (
              <p className="mt-1 text-sm text-brand-taupe">
                {Number(data.balance_due) > 0 ? <>Owes <strong className="text-brand-navy">{money(data.balance_due)}</strong></> : "Nothing owed right now"}
              </p>
            )}
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1 text-brand-taupe hover:bg-brand-sand/20">
            <X size={22} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
          {notice && (
            <p role="status" className="flex items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              {notice}
              <button type="button" onClick={() => setNotice("")} aria-label="Dismiss" className="rounded p-0.5 hover:bg-green-100"><X size={16} /></button>
            </p>
          )}

          {data && (
            <>
              <section className="rounded-2xl border border-brand-sand/45 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-sand/30 px-4 py-3">
                  <h3 className="font-extrabold text-brand-navy">What's owed</h3>
                  {canManage && due.length > 0 && (
                    <button type="button" onClick={() => setRecording(true)} className="btn-primary inline-flex items-center gap-1.5 !px-3 !py-1.5 text-sm">
                      <Plus size={15} /> Record a payment
                    </button>
                  )}
                </div>
                {due.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-brand-taupe">Nothing owed.</p>
                ) : (
                  <ul className="divide-y divide-brand-sand/25">
                    {due.map((c) => (
                      <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-brand-navy">{chargeName(c)}</span>
                          <span className="block text-xs text-brand-taupe">
                            {[c.student_name, c.school_year, c.due_at ? `${c.overdue ? "was due" : "due"} ${dueDate(c.due_at)}` : null,
                              Number(c.paid_amount) > 0 ? `${money(c.paid_amount)} of ${money(c.amount)} paid` : null].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        {c.overdue && <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-extrabold uppercase text-red-700">Overdue</span>}
                        <span className="w-20 text-right font-bold text-brand-navy">{money(c.balance_due)}</span>
                        {canManage && (
                          <button type="button" onClick={() => setWaiving(c)} className="text-xs font-semibold text-brand-navy underline">Waive</button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-2xl border border-brand-sand/45 bg-white shadow-sm">
                <h3 className="border-b border-brand-sand/30 px-4 py-3 font-extrabold text-brand-navy">Payments</h3>
                {data.payments.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-brand-taupe">No payments yet.</p>
                ) : (
                  <ul className="divide-y divide-brand-sand/25">
                    {data.payments.map((p) => (
                      <li key={p.id} className="px-4 py-2.5 text-sm">
                        <div className="flex items-center gap-3">
                          <span className="w-24 shrink-0 text-brand-taupe">{shortDate(p.paid_at || p.created_at)}</span>
                          <span className="min-w-0 flex-1 font-semibold text-brand-navy">
                            {METHOD[p.provider] ?? "Other"}
                            {p.reference ? ` #${p.reference}` : ""}
                            {p.status !== "succeeded" ? ` · ${p.status}` : ""}
                          </span>
                          <span className="w-20 text-right font-bold text-brand-navy">{money(p.amount)}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-brand-taupe sm:pl-[6.75rem]">
                          {(p.items ?? []).map((i) => `${byId[i.charge_id] ? chargeName(byId[i.charge_id]) : "Charge"} ${money(i.amount)}`).join(" · ")}
                          {p.paid_by ? ` · paid by ${p.paid_by}` : ""}
                          {p.recorded_by ? ` · recorded by ${p.recorded_by}` : ""}
                          {Number(p.refunded) > 0 ? ` · ${money(p.refunded)} refunded` : ""}
                          {p.notes ? ` · “${p.notes}”` : ""}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {settled.length > 0 && (
                <section className="rounded-2xl border border-brand-sand/45 bg-white shadow-sm">
                  <h3 className="border-b border-brand-sand/30 px-4 py-3 font-extrabold text-brand-navy">Paid, waived and refunded</h3>
                  <ul className="divide-y divide-brand-sand/25">
                    {settled.map((c) => {
                      const [label, tone] = STATUS_TAG[c.status] ?? [c.status, "bg-stone-100 text-brand-taupe"];
                      return (
                        <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold text-brand-navy">{chargeName(c)}</span>
                            <span className="block text-xs text-brand-taupe">
                              {[c.student_name, c.school_year, c.waiver_reason, c.waived_by ? `by ${c.waived_by}` : null].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${tone}`}>{label}</span>
                          <span className="w-20 text-right text-brand-navy">{money(c.amount)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </aside>

      {waiving && (
        <WaiveDialog
          charge={waiving}
          family={data?.household?.family}
          onClose={() => setWaiving(null)}
          onDone={(msg) => {
            setWaiving(null);
            changed(msg);
          }}
        />
      )}
      {recording && (
        <RecordPaymentDialog
          householdId={householdId}
          family={data?.household?.family}
          due={due}
          onClose={() => setRecording(false)}
          onDone={(msg) => {
            setRecording(false);
            changed(msg);
          }}
        />
      )}
    </div>,
    document.body,
  );
}

function WaiveDialog({ charge, family, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await waiveCharge(charge.id, reason.trim());
      onDone(`Waived ${chargeName(charge)} (${money(charge.balance_due)}).`);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Waive charge"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn-secondary" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary inline-flex items-center gap-2" disabled={busy || !reason.trim()} onClick={submit}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
            Waive {money(charge.balance_due)}
          </button>
        </>
      }
    >
      <div className="rounded-xl bg-brand-sand/10 px-4 py-3 text-sm">
        <p className="font-extrabold text-brand-navy">{family}</p>
        <p className="text-brand-navy">{chargeName(charge)}{charge.student_name ? ` · ${charge.student_name}` : ""}</p>
        <p className="text-xs text-brand-taupe">{money(charge.balance_due)} owed</p>
      </div>
      <label className="block text-sm">
        <span className="font-semibold text-brand-navy">Reason (the family will see this)</span>
        <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-brand-navy" />
      </label>
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
    </Dialog>
  );
}

function todayEastern() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

function RecordPaymentDialog({ householdId, family, due, onClose, onDone }) {
  const [method, setMethod] = useState("check");
  const [picked, setPicked] = useState(() => new Set(due.map((c) => c.id)));
  const pickedTotal = due.filter((c) => picked.has(c.id)).reduce((s, c) => s + Number(c.balance_due), 0);
  const [amount, setAmount] = useState(pickedTotal.toFixed(2));
  const [amountTouched, setAmountTouched] = useState(false);
  const [paidOn, setPaidOn] = useState(todayEastern());
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Keep the amount in step with what's picked, until it's typed over.
  useEffect(() => {
    if (!amountTouched) setAmount(pickedTotal.toFixed(2));
  }, [pickedTotal, amountTouched]);

  const value = Number(amount);
  const valid = picked.size > 0 && Number.isFinite(value) && value > 0 && value <= pickedTotal + 0.001;

  function toggle(id, on) {
    setPicked((cur) => {
      const next = new Set(cur);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await recordPayment({
        householdId,
        method,
        amount: Math.round(value * 100) / 100,
        chargeIds: due.filter((c) => picked.has(c.id)).map((c) => c.id),
        paidOn,
        reference: method === "check" ? reference : null,
        note,
      });
      onDone(`Recorded a ${money(value)} ${METHOD[method].toLowerCase()} payment.`);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Record a payment"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn-secondary" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary inline-flex items-center gap-2" disabled={busy || !valid} onClick={submit}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
            Record {valid ? money(value) : ""}
          </button>
        </>
      }
    >
      <p className="text-sm font-extrabold text-brand-navy">{family}</p>

      <fieldset>
        <legend className="text-sm font-semibold text-brand-navy">How did they pay?</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {[["check", "Check"], ["cash", "Cash"], ["bank", "Bank transfer"], ["other", "Other"]].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMethod(key)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${method === key ? "bg-brand-navy text-white" : "bg-white text-brand-navy ring-1 ring-brand-sand hover:bg-brand-sand/20"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold text-brand-navy">What is it for?</legend>
        <ul className="mt-1.5 space-y-1">
          {due.map((c) => (
            <li key={c.id}>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg px-1 py-1 text-sm hover:bg-brand-sand/10">
                <input type="checkbox" className="h-4 w-4 accent-brand-navy" checked={picked.has(c.id)} onChange={(e) => toggle(c.id, e.target.checked)} />
                <span className="min-w-0 flex-1 text-brand-navy">
                  {chargeName(c)}
                  {c.student_name ? <span className="text-brand-taupe"> · {c.student_name}</span> : null}
                </span>
                <span className="text-brand-navy">{money(c.balance_due)}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-semibold text-brand-navy">Amount</span>
          <span className="mt-1 flex items-center gap-2">
            <span className="text-brand-taupe">$</span>
            <input
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => {
                setAmountTouched(true);
                setAmount(e.target.value);
              }}
              className="w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-brand-navy"
            />
          </span>
          <span className="mt-0.5 block text-xs text-brand-taupe">
            {value < pickedTotal - 0.001 && value > 0 ? `Partial: ${money(pickedTotal - value)} will still be owed.` : `Owed on what's picked: ${money(pickedTotal)}`}
          </span>
        </label>
        <label className="block text-sm">
          <span className="font-semibold text-brand-navy">Date received</span>
          <input type="date" value={paidOn} max={todayEastern()} onChange={(e) => setPaidOn(e.target.value)} className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-brand-navy" />
        </label>
      </div>

      {method === "check" && (
        <label className="block text-sm">
          <span className="block font-semibold text-brand-navy">Check number (optional)</span>
          <input type="text" value={reference} onChange={(e) => setReference(e.target.value)} className="mt-1 w-40 rounded-lg border border-brand-sand/60 px-3 py-2 text-brand-navy" />
        </label>
      )}
      <label className="block text-sm">
        <span className="block font-semibold text-brand-navy">Note (optional)</span>
        <input type="text" value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-brand-navy" />
      </label>
      <p className="text-xs text-brand-taupe">The oldest due items are paid first. The family gets a notification.</p>
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
    </Dialog>
  );
}

// ---------- Payments ----------
const RANGES = [
  { key: "30", label: "Last 30 days", days: 30 },
  { key: "90", label: "Last 90 days", days: 90 },
  { key: "365", label: "Last year", days: 365 },
];

function daysAgoEastern(days) {
  const d = new Date(Date.now() - days * 86400000);
  return d.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

function PaymentsTab() {
  const [range, setRange] = useState("30");
  const [method, setMethod] = useState(null);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setRows(null);
    setError("");
    const days = RANGES.find((r) => r.key === range)?.days ?? 30;
    loadFinancePayments(daysAgoEastern(days), todayEastern(), method)
      .then((r) => active && setRows(r ?? []))
      .catch((e) => {
        if (!active) return;
        setError(e.message);
        setRows([]);
      });
    return () => {
      active = false;
    };
  }, [range, method]);

  const total = (rows ?? []).reduce((s, p) => s + Number(p.amount), 0);
  const refunded = (rows ?? []).reduce((s, p) => s + Number(p.refunded || 0), 0);

  function downloadCsv() {
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [
      ["Date", "Family", "Method", "Check #", "Amount", "Refunded", "For", "Paid by", "Recorded by", "Note"].map(esc).join(","),
      ...(rows ?? []).map((p) =>
        [shortDate(p.paid_at), p.family, METHOD[p.provider] ?? p.provider, p.reference, Number(p.amount).toFixed(2),
          Number(p.refunded || 0).toFixed(2), (p.items ?? []).join("; "), p.paid_by, p.recorded_by, p.notes].map(esc).join(","),
      ),
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `Latter UP payments ${todayEastern()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {RANGES.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => setRange(r.key)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${range === r.key ? "bg-brand-navy text-white" : "bg-white text-brand-navy ring-1 ring-brand-sand hover:bg-brand-sand/20"}`}
          >
            {r.label}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-brand-sand/60" />
        {[[null, "All methods"], ["stripe", "Card"], ["check", "Check"], ["cash", "Cash"]].map(([key, label]) => (
          <button
            key={label}
            type="button"
            onClick={() => setMethod(key)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${method === key ? "bg-brand-sky/40 text-brand-navy ring-1 ring-brand-sky" : "bg-white text-brand-navy ring-1 ring-brand-sand hover:bg-brand-sand/20"}`}
          >
            {label}
          </button>
        ))}
        {rows?.length > 0 && (
          <button type="button" onClick={downloadCsv} className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-brand-navy underline">
            <Download size={15} /> Download CSV
          </button>
        )}
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
      {rows === null && <p className="text-sm text-brand-taupe">Loading…</p>}
      {rows?.length === 0 && !error && (
        <p className="rounded-2xl border border-brand-sand/45 bg-white p-6 text-sm text-brand-taupe shadow-sm">No payments in this range.</p>
      )}
      {rows?.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-brand-sand/45 bg-white shadow-sm">
          <ul className="divide-y divide-brand-sand/25">
            {rows.map((p) => (
              <li key={p.id} className="flex flex-wrap items-start gap-x-3 gap-y-0.5 px-5 py-3 text-sm">
                <span className="w-24 shrink-0 text-brand-taupe">{shortDate(p.paid_at)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-brand-navy">
                    {p.family}
                    <span className="ml-2 text-xs font-normal text-brand-taupe">
                      {METHOD[p.provider] ?? p.provider}
                      {p.reference ? ` #${p.reference}` : ""}
                      {p.status !== "succeeded" ? ` · ${p.status}` : ""}
                    </span>
                  </span>
                  <span className="block text-xs text-brand-taupe">
                    {(p.items ?? []).join(" · ")}
                    {p.recorded_by ? ` · recorded by ${p.recorded_by}` : p.paid_by ? ` · ${p.paid_by}` : ""}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block font-bold text-brand-navy">{money(p.amount)}</span>
                  {Number(p.refunded) > 0 && <span className="block text-xs font-semibold text-emerald-700">−{money(p.refunded)} refunded</span>}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 border-t border-brand-sand/30 bg-brand-sand/10 px-5 py-3 text-sm">
            <span className="text-brand-taupe">{rows.length} {rows.length === 1 ? "payment" : "payments"}</span>
            <span className="text-brand-navy">Collected <strong>{money(total)}</strong></span>
            {refunded > 0 && <span className="text-brand-navy">Refunded <strong>{money(refunded)}</strong></span>}
            {refunded > 0 && <span className="text-brand-navy">Net <strong>{money(total - refunded)}</strong></span>}
          </div>
        </section>
      )}
    </div>
  );
}