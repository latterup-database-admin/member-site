import { supabase } from "../lib/supabase";

// Help page (FAQ search + "Ask a person") and Admin → Support.

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

// The order categories appear in on the Help page and in the admin FAQ editor.
export const HELP_CATEGORIES = [
  "Getting started",
  "Classes & registration",
  "Payments & fees",
  "Contributions & teaching",
  "Family & account",
  "Forms & notifications",
  "Juniors",
  "Policies",
  "For admins",
];

// Topics members can pick when asking a person.
export const SUPPORT_TOPICS = [
  "Signing in or my account",
  "Classes & registration",
  "Payments & fees",
  "Contributions & teaching",
  "Family, Bring a Friend",
  "Forms",
  "Something isn't working",
  "Something else",
];

// ---------- members ----------
export const loadHelpFaqs = () => rpc("get_help_faqs").then((d) => d ?? []);
export const searchHelp = (query) => rpc("search_help", { p_query: query }).then((d) => d ?? []);
export const loadMySupportRequests = () => rpc("get_my_support_requests").then((d) => d ?? []);
export const submitSupportRequest = ({ topic, subject, message, pagePath }) =>
  rpc("submit_support_request", { p_topic: topic, p_subject: subject, p_message: message, p_page_path: pagePath ?? null });
export const replyMySupportRequest = (requestId, message) =>
  rpc("reply_my_support_request", { p_request_id: requestId, p_message: message });

// ---------- admins ----------
export const loadAdminSupportRequests = (view = "open") => rpc("get_admin_support_requests", { p_view: view }).then((d) => d ?? []);
export const loadSupportOpenCount = () => rpc("get_admin_support_open_count");
export const replySupportRequest = (requestId, message, close = false) =>
  rpc("admin_reply_support_request", { p_request_id: requestId, p_message: message, p_close: close });
export const setSupportRequestStatus = (requestId, status) =>
  rpc("admin_set_support_request_status", { p_request_id: requestId, p_status: status });
export const loadAdminFaqs = () => rpc("get_admin_faqs").then((d) => d ?? []);
export const saveFaq = (faq) => rpc("admin_save_faq", { p_faq: faq });
export const moveFaq = (id, direction) => rpc("admin_move_faq", { p_id: id, p_direction: direction });
export const deleteFaq = (id) => rpc("admin_delete_faq", { p_id: id });