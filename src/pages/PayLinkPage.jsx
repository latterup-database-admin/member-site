import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock3, Loader2, LockKeyhole, TimerOff } from "lucide-react";
import { loadStripe } from "@stripe/stripe-js";
import { PublicShell, Section } from "../components/public/FormFields";
import { startPayLinkCheckout, viewPayLink } from "../data/payLinks";

// /pay/:token: a bring-a-friend's parent pays for their child's Latter UP classes. No sign-in;
// the link itself is the key. Stripe's form is shown on this page.

const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
let stripePromise = null;
const getStripe = () => (publishableKey ? (stripePromise ??= loadStripe(publishableKey)) : null);
const money = (n) => Number(n || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });
const when = (d) =>
  new Date(d).toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });

export default function PayLinkPage() {
  const { token } = useParams();
  const [params] = useSearchParams();
  const [link, setLink] = useState(undefined);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(null); // { client_secret }
  const [starting, setStarting] = useState(false);
  const [done, setDone] = useState(params.get("paid") === "1");
  const mountRef = useRef(null);

  async function load() {
    try {
      setLink(await viewPayLink(token));
    } catch (e) {
      setLink(e.details?.status ? e.details : null);
      if (!e.details?.status) setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  // After paying, Stripe's confirmation takes a few seconds to reach us.
  useEffect(() => {
    if (!done) return undefined;
    const timers = [2500, 6000, 12000].map((ms) => setTimeout(load, ms));
    return () => timers.forEach(clearTimeout);
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mount Stripe's form.
  useEffect(() => {
    if (!paying?.client_secret) return undefined;
    let cancelled = false;
    let embed = null;
    (async () => {
      try {
        const s = await getStripe();
        if (!s || cancelled) return;
        const create = s.createEmbeddedCheckoutPage ?? s.initEmbeddedCheckout;
        embed = await create.call(s, { clientSecret: paying.client_secret, onComplete: () => setDone(true) });
        if (cancelled) return embed.destroy();
        const host = document.createElement("div");
        mountRef.current?.replaceChildren(host);
        embed.mount(host);
      } catch (e) {
        if (!cancelled) setError(e.message || "The payment form didn't load.");
      }
    })();
    return () => {
      cancelled = true;
      embed?.destroy();
    };
  }, [paying?.client_secret]);

  async function pay() {
    setStarting(true);
    setError("");
    try {
      if (!getStripe()) throw new Error("Online payments aren't set up on this site yet.");
      const res = await startPayLinkCheckout(token);
      if (res.client_secret) setPaying(res);
      else setLink(res);
    } catch (e) {
      setError(e.message);
      if (e.details?.status) setLink(e.details);
    } finally {
      setStarting(false);
    }
  }

  if (link === undefined) return <PublicShell eyebrow="Latter UP" title="Loading…" />;
  if (!link) {
    return (
      <PublicShell eyebrow="Latter UP" title="Pay link not found">
        <Section>
          <p className="text-sm text-brand-navy">{error || "This link isn't valid."} Please check with the family who sent it.</p>
        </Section>
      </PublicShell>
    );
  }

  const paid = link.status === "paid" || link.status === "processing" || done;
  const items = link.items ?? [];

  return (
    <PublicShell
      eyebrow="Latter UP class fees"
      title={paid ? "Thank you!" : `Classes for ${link.student_name}`}
      intro={!paid && link.family_name && <p>{link.student_name} is joining Latter UP classes as a guest of the {link.family_name}.</p>}
    >
      <Section>
        <ul className="divide-y divide-brand-sand/30">
          {items.map((i, n) => (
            <li key={n} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="font-semibold text-brand-navy">{i.name.split(" · ")[0]}</span>
              <span className="font-semibold text-brand-navy">{money(i.amount)}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between border-t border-brand-sand/50 pt-3">
          <span className="font-extrabold text-brand-navy">Total</span>
          <span className="text-lg font-extrabold text-brand-navy">{money(link.total)}</span>
        </div>

        {paid ? (
          <p className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            {link.status === "paid"
              ? `Paid. ${link.student_name}'s seats are confirmed. Stripe emailed you a receipt.`
              : `Thank you! Your payment is being confirmed. ${link.student_name}'s seats are kept while it goes through.`}
          </p>
        ) : link.status === "open" ? (
          <>
            <p className="flex items-center gap-2 text-sm text-brand-taupe">
              <Clock3 size={15} /> Seats are held until {when(link.hold_until)}.
            </p>
            {!paying && (
              <button type="button" onClick={pay} disabled={starting} className="btn-primary inline-flex items-center gap-2 !px-5 !py-2.5">
                {starting ? <Loader2 size={16} className="animate-spin" /> : <LockKeyhole size={16} />} Pay {money(link.total)}
              </button>
            )}
          </>
        ) : (
          <p className="flex items-start gap-2 rounded-xl border border-brand-sand/60 bg-stone-50 p-3 text-sm text-brand-navy">
            <TimerOff size={18} className="mt-0.5 shrink-0 text-brand-taupe" />
            {link.status === "cancelled"
              ? "This pay link was cancelled, so there's nothing to pay. Please check with the family who sent it."
              : "Time ran out on this link, so the seats were let go and nothing was charged. The family can send a new link."}
          </p>
        )}
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      </Section>

      {paying && !paid && (
        <Section>
          <p className="flex items-center gap-1.5 text-xs text-brand-taupe"><LockKeyhole size={13} /> Secure payment by Stripe. Latter UP never sees your card number.</p>
          <div ref={mountRef} className="min-h-[300px]" />
        </Section>
      )}
    </PublicShell>
  );
}