import { supabase } from "../lib/supabase";

async function call(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data;
}

// view: "open" (waiting) or "done" (refunded or denied in the last year)
export const loadAdminRefunds = (view = "open") => call("get_admin_finance_refunds", { p_view: view });

export const denyRefund = (refundId, reason) =>
  call("admin_deny_refund", { p_refund_id: refundId, p_reason: reason });

// Card payments are refunded through Stripe by the admin-refund Edge Function;
// cash/check refunds are just marked done.
export async function approveRefund(refundId, amount, note) {
  const { data, error } = await supabase.functions.invoke("admin-refund", {
    body: { refund_id: refundId, amount, note },
  });
  if (error) {
    let message = error.message;
    try {
      const body = await error.context.json();
      if (body?.error) message = body.error;
    } catch {
      /* keep the original message */
    }
    throw new Error(message);
  }
  return data;
}

// ---------- Families ----------
// No search: families who owe something, biggest balance first.
export const loadFinanceFamilies = (search = null) =>
  call("get_admin_finance_families", { p_search: search || null });

export const loadHouseholdFinance = (householdId) =>
  call("get_admin_household_finance", { p_household_id: householdId });

export const waiveCharge = (chargeId, reason) =>
  call("admin_waive_charge", { p_charge_id: chargeId, p_reason: reason });

// method: "cash" | "check" | "bank" | "other"; paidOn: "YYYY-MM-DD"
export const recordPayment = ({ householdId, method, amount, chargeIds, paidOn, reference, note }) =>
  call("admin_record_payment", {
    p_household_id: householdId,
    p_method: method,
    p_amount: amount,
    p_charge_ids: chargeIds,
    p_paid_on: paidOn || null,
    p_reference: reference || null,
    p_note: note || null,
  });

// ---------- Payments ----------
// from/to: "YYYY-MM-DD" (Eastern dates); method: null for all
export const loadFinancePayments = (from, to, method = null) =>
  call("get_admin_finance_payments", { p_from: from, p_to: to, p_method: method });