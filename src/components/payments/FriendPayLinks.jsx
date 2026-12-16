import { useEffect, useState } from "react";
import { Clock3, Loader2, Send } from "lucide-react";
import { cancelPayLink, loadMyPayLinks } from "../../data/payLinks";
import PayLinkShare from "./PayLinkShare";

// Registration page: bring-a-friend classes waiting for the friend's parent to pay.
const money = (n) => Number(n || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });

function timeLeft(until) {
  const ms = new Date(until).getTime() - Date.now();
  if (ms <= 0) return "time's up";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h} hr ${m} min left` : `${m} min left`;
}

export default function FriendPayLinks({ reloadKey = 0, onChanged }) {
  const [links, setLinks] = useState([]);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");

  async function refresh() {
    try {
      setLinks(await loadMyPayLinks());
    } catch {
      setLinks([]);
    }
  }
  useEffect(() => {
    refresh();
  }, [reloadKey]);

  async function cancel(link) {
    if (!window.confirm(`Cancel this pay link? ${link.student_name}'s seats will be let go.`)) return;
    setBusy(link.payment_id);
    setError("");
    try {
      const res = await cancelPayLink(link.payment_id);
      if (res?.paid) setError(`${link.parent_name || "Their parent"} already paid. It will show up in a moment.`);
      await refresh();
      onChanged?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  if (links.length === 0) return null;

  return (
    <section className="rounded-2xl border border-brand-gold/50 bg-brand-gold/10 p-5 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-extrabold text-brand-navy">
        <Send size={17} /> Waiting for a parent to pay
      </h2>
      <p className="mt-0.5 text-sm text-brand-taupe">Seats are held for 24 hours. If the link isn't paid in time, the seats are let go.</p>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
      <ul className="mt-3 space-y-2">
        {links.map((l) => (
          <li key={l.payment_id} className="rounded-xl border border-brand-sand/50 bg-white p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-bold text-brand-navy">
                  {l.student_name} · {money(l.total)}
                  {l.parent_name && <span className="font-normal text-brand-taupe"> · {l.parent_name} pays</span>}
                </p>
                <p className="text-xs text-brand-taupe">{(l.items ?? []).map((i) => i.name.split(" · ")[0]).join(", ")}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#a77412]">
                <Clock3 size={13} /> {l.status === "processing" ? "Payment processing" : timeLeft(l.hold_until)}
              </span>
            </div>
            {l.status !== "processing" && (
              <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                <button type="button" onClick={() => setOpen(open === l.payment_id ? null : l.payment_id)} className="font-bold text-brand-navy underline">
                  {open === l.payment_id ? "Hide link" : "Share the link again"}
                </button>
                <button type="button" disabled={busy === l.payment_id} onClick={() => cancel(l)} className="font-semibold text-red-700 underline disabled:opacity-50">
                  {busy === l.payment_id ? <Loader2 size={14} className="inline animate-spin" /> : "Cancel"}
                </button>
              </div>
            )}
            {open === l.payment_id && <div className="mt-2"><PayLinkShare link={l} /></div>}
          </li>
        ))}
      </ul>
    </section>
  );
}