import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Clock3, Loader2, LockKeyhole, TimerOff } from "lucide-react";
import { loadStripe } from "@stripe/stripe-js";
import { releaseRegistrationHold } from "../../data/registrationCheckout";

// Stripe's own form, shown on our page under a countdown, like buying tickets.
// checkout: { payment_id, client_secret, hold_until, total, items: [{ name, amount }] }
// onFinish("paid" | "released")

const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
let stripePromise = null;
function getStripe() {
  if (!publishableKey) return null;
  stripePromise ??= loadStripe(publishableKey);
  return stripePromise;
}

const money = (n) => Number(n || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });

function secondsLeft(until) {
  return Math.max(0, Math.floor((new Date(until).getTime() - Date.now()) / 1000));
}

export default function SeatHoldCheckout({ checkout, onFinish, fromPlan = true }) {
  const afterwards = fromPlan ? "the seats go back and the classes stay on your plan" : "the seats go back";
  const [left, setLeft] = useState(() => secondsLeft(checkout.hold_until));
  const [stage, setStage] = useState("paying"); // paying | paid | expired | released
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [releasing, setReleasing] = useState(false);
  const mountRef = useRef(null);
  const embedRef = useRef(null);
  const stageRef = useRef(stage);
  stageRef.current = stage;

  // Mount Stripe's form.
  useEffect(() => {
    let cancelled = false;
    const stripe = getStripe();
    if (!stripe) {
      setError("Online payments aren't set up on this site yet.");
      setLoading(false);
      return undefined;
    }
    (async () => {
      try {
        const s = await stripe;
        if (cancelled || !s) return;
        const create = s.createEmbeddedCheckoutPage ?? s.initEmbeddedCheckout; // newer name first
        const embed = await create.call(s, {
          clientSecret: checkout.client_secret,
          onComplete: () => setStage("paid"),
        });
        if (cancelled) {
          embed.destroy();
          return;
        }
        embedRef.current = embed;
        const host = document.createElement("div"); // fresh box each time
        mountRef.current?.replaceChildren(host);
        embed.mount(host);
      } catch (e) {
        if (!cancelled) setError(e.message || "The payment form didn't load.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      embedRef.current?.destroy();
      embedRef.current = null;
    };
  }, [checkout.client_secret]);

  // Keep the page behind still while this is open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Countdown.
  useEffect(() => {
    if (stage !== "paying") return undefined;
    const t = setInterval(() => {
      const s = secondsLeft(checkout.hold_until);
      setLeft(s);
      if (s === 0) release("expired");
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, checkout.hold_until]);

  // Warn before leaving the page while seats are held.
  useEffect(() => {
    if (stage !== "paying") return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [stage]);

  async function release(reason) {
    if (stageRef.current !== "paying") return;
    stageRef.current = reason;
    setReleasing(true);
    embedRef.current?.destroy();
    embedRef.current = null;
    try {
      const r = await releaseRegistrationHold(checkout.payment_id);
      setStage(r?.paid ? "paid" : reason);
    } catch {
      setStage(reason); // the server lets go on its own a couple of minutes later
    } finally {
      setReleasing(false);
    }
  }

  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  const urgent = left <= 120;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center overscroll-contain bg-brand-navy/60 p-3 sm:p-6">
      <div role="dialog" aria-modal="true" aria-labelledby="seat-hold-title" className="flex max-h-full w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-brand-sand/40 bg-white shadow-2xl">
        {stage === "paying" && (
          <>
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-brand-sand/30 p-4 sm:p-5">
              <div className="min-w-0">
                <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-brand-sky">Pay to finish registering</p>
                <h2 id="seat-hold-title" className="mt-0.5 text-xl font-extrabold text-brand-navy">
                  {checkout.items.length === 1 ? "Your seat is held" : "Your seats are held"}
                </h2>
              </div>
              <div
                aria-live="polite"
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 font-extrabold tabular-nums ${
                  urgent ? "bg-red-50 text-red-700 ring-1 ring-red-200" : "bg-brand-sky/25 text-brand-navy"
                }`}
              >
                <Clock3 size={18} />
                <span className="text-lg">{mm}:{ss}</span>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
              <ul className="divide-y divide-brand-sand/40 rounded-xl border border-brand-sand/40 text-sm">
                {checkout.items.map((it) => (
                  <li key={it.charge_id ?? it.name} className="flex justify-between gap-3 px-3 py-2">
                    <span className="text-brand-navy">{it.name}</span>
                    <span className="font-semibold text-brand-navy">{money(it.amount)}</span>
                  </li>
                ))}
                <li className="flex justify-between gap-3 bg-brand-sand/10 px-3 py-2 font-extrabold text-brand-navy">
                  <span>Total</span>
                  <span>{money(checkout.total)}</span>
                </li>
              </ul>
              <p className="text-sm text-brand-taupe">
                {urgent
                  ? `Almost out of time. If the timer runs out, ${afterwards}.`
                  : `We're holding ${checkout.items.length === 1 ? "this seat" : "these seats"} while you pay. If the timer runs out, ${afterwards}.`}
              </p>

              {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
              {loading && !error && (
                <p className="flex items-center gap-2 text-sm text-brand-taupe">
                  <Loader2 size={16} className="animate-spin" /> Loading the payment form…
                </p>
              )}
              <div ref={mountRef} className="min-h-[1px]" />
              <p className="flex items-center gap-1.5 text-xs text-brand-taupe">
                <LockKeyhole size={13} /> Card details go straight to Stripe. Latter UP never sees them.
              </p>
            </div>

            <div className="flex shrink-0 justify-end border-t border-brand-sand/30 p-3 sm:p-4">
              <button
                type="button"
                disabled={releasing}
                onClick={() => release("released")}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-brand-navy underline hover:bg-brand-sand/15 disabled:opacity-50"
              >
                {releasing ? "Letting the seats go…" : "Cancel and let the seats go"}
              </button>
            </div>
          </>
        )}

        {stage === "paid" && (
          <Done
            icon={<CheckCircle2 size={40} className="text-green-600" />}
            title="Paid and registered!"
            text="Thank you! Stripe is emailing you a receipt, and the classes now show as registered."
            onClose={() => onFinish("paid")}
          />
        )}

        {(stage === "expired" || stage === "released") && (
          <Done
            icon={<TimerOff size={40} className="text-brand-taupe" />}
            title={stage === "expired" ? "Time ran out" : "Seats let go"}
            text={
              releasing
                ? "Letting the seats go…"
                : `Nothing was charged.${fromPlan ? " The classes are still on your plan, so you" : " You"} can try again while there's room.`
            }
            onClose={() => onFinish("released")}
            busy={releasing}
          />
        )}
      </div>
    </div>,
    document.body,
  );
}

function Done({ icon, title, text, onClose, busy }) {
  return (
    <div className="flex flex-col items-center gap-3 p-8 text-center">
      {icon}
      <h2 id="seat-hold-title" className="text-xl font-extrabold text-brand-navy">{title}</h2>
      <p className="max-w-sm text-sm text-brand-taupe">{text}</p>
      <button type="button" onClick={onClose} disabled={busy} className="btn-primary mt-2 disabled:opacity-50">
        Done
      </button>
    </div>
  );
}