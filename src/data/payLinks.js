import { supabase } from "../lib/supabase";

// Bring-a-friend pay links: the friend's classes are held 24 hours and their own parent pays
// from a private link (no sign-in needed).

async function invoke(body) {
  const { data, error } = await supabase.functions.invoke("pay-link", { body });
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
    e.details = extra;
    throw e;
  }
  return data;
}

export const payLinkUrl = (token) => `${window.location.origin}/pay/${token}`;

// items: [{ student_id, offering_id, join_waitlist }] for one bring-a-friend student.
export async function startFriendPayLink(items) {
  const { data, error } = await supabase.rpc("start_friend_pay_link", { p_items: items });
  if (error) throw error;
  return data; // { results, link: { token, payment_id, hold_until, total, items, student_name, parent_name, parent_email } | null }
}

export async function loadMyPayLinks() {
  const { data, error } = await supabase.rpc("get_my_pay_links");
  if (error) throw error;
  return data ?? [];
}

// The site emails the link to the friend's parent (to the email given, or the one on file).
export async function emailPayLink(paymentId, email = null) {
  const { data, error } = await supabase.rpc("email_my_pay_link", { p_payment_id: paymentId, p_email: email });
  if (error) throw error;
  return data; // the address it was sent to
}

export const cancelPayLink = (paymentId) => invoke({ action: "cancel", payment_id: paymentId });

// Public pay page
export const viewPayLink = (token) => invoke({ action: "view", token });
export const startPayLinkCheckout = (token) => invoke({ action: "start", token, return_origin: window.location.origin });

export function payLinkEmail(link) {
  const url = payLinkUrl(link.token);
  const total = Number(link.total || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });
  const until = new Date(link.hold_until).toLocaleString("en-US", { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const subject = `Latter UP classes for ${link.student_name}`;
  const body =
    `Hi${link.parent_name ? ` ${link.parent_name.split(" ")[0]}` : ""},\n\n` +
    `Here's the link to pay for ${link.student_name}'s Latter UP classes (${total}):\n${url}\n\n` +
    `The seats are held until ${until}. You don't need an account; the link opens a secure Stripe payment page.\n\nThank you!`;
  const gmail = `https://mail.google.com/mail/?${new URLSearchParams({ view: "cm", fs: "1", to: link.parent_email ?? "", su: subject, body }).toString()}`;
  return { url, subject, body, gmail, mailto: `mailto:${encodeURIComponent(link.parent_email ?? "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
}