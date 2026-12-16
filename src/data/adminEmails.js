import { supabase } from "../lib/supabase";

// Admin → Emails: wording of the site's automatic emails, previews, samples and the sent log.

export async function loadEmailTemplates() {
  const { data, error } = await supabase.rpc("get_email_templates");
  if (error) throw error;
  return data ?? {};
}

export async function saveEmailTemplate(template, fields) {
  const { error } = await supabase.rpc("admin_save_email_template", { p_template: template, p_fields: fields });
  if (error) throw error;
}

// Draws the email with sample details (and the unsaved wording, if given). Nothing is sent.
export async function previewEmail(template, draft) {
  const { data, error } = await supabase.functions.invoke("send-email", { body: { action: "preview", template, draft } });
  if (error) {
    let message = error.message;
    try {
      const extra = await error.context.json();
      if (extra?.error) message = extra.error;
    } catch {
      /* keep */
    }
    throw new Error(message);
  }
  return data; // { subject, html, defaults }
}

export async function sendSampleEmail(template) {
  const { data, error } = await supabase.rpc("admin_send_sample_email", { p_template: template });
  if (error) throw error;
  return data; // address
}

export async function loadEmailLog({ search = "", status = null } = {}) {
  const { data, error } = await supabase.rpc("get_admin_email_log", { p_search: search || null, p_status: status, p_limit: 200 });
  if (error) throw error;
  return data ?? [];
}

export async function retryEmail(id) {
  const { error } = await supabase.rpc("admin_retry_email", { p_id: id });
  if (error) throw error;
}

// Notification messages (bell + email): title and message for each kind of notification.
export async function loadNotificationMessages() {
  const { data, error } = await supabase.rpc("get_admin_notification_messages");
  if (error) throw error;
  return data ?? [];
}

export async function saveNotificationMessage(key, title, body) {
  const { error } = await supabase.rpc("admin_save_notification_message", { p_key: key, p_title: title || null, p_body: body || null });
  if (error) throw error;
}