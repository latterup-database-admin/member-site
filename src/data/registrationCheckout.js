import { supabase } from "../lib/supabase";

// Read the real message out of an Edge Function error.
async function invoke(body) {
  const { data, error } = await supabase.functions.invoke("create-checkout-session", { body });
  if (error) {
    let message = error.message;
    let extra = null;
    try {
      extra = await error.context.json();
      if (extra?.error) message = extra.error;
    } catch {
      /* keep the original message */
    }
    const e = new Error(message);
    e.results = extra?.results ?? null;
    throw e;
  }
  return data;
}

// items: [{ student_id, offering_id, join_waitlist }], in priority order.
// Free classes and waitlists are done right away; paid classes come back held
// for 10 minutes with a Stripe client_secret to pay with.
export const startRegistrationCheckout = (items) =>
  invoke({ registration: items, return_origin: window.location.origin });

// Accept a waitlist seat offer. Free classes are registered right away; paid ones are
// held for 10 minutes with a Stripe client_secret to pay with.
export const startWaitlistCheckout = (waitlistEntryId) =>
  invoke({ waitlist_entry_id: waitlistEntryId, return_origin: window.location.origin });

// Lets go of held seats (the parent backed out, or the time ran out).
// Returns { released } or { paid: true } if Stripe already took the payment.
export const releaseRegistrationHold = (paymentId) =>
  invoke({ release_payment_id: paymentId });