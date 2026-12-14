import { supabase } from "../lib/supabase";

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

export const loadAdminForms = () => rpc("get_admin_forms").then((d) => d ?? []);
export const loadAdminForm = (formId) => rpc("get_admin_form", { p_form_id: formId });
export const saveAdminForm = (form) => rpc("save_admin_form", { p_form: form });
export const setAdminFormStatus = (formId, status) =>
  rpc("set_admin_form_status", { p_form_id: formId, p_status: status });
export const deleteAdminForm = (formId) => rpc("delete_admin_form", { p_form_id: formId });
export const duplicateAdminForm = (formId, slug, title) =>
  rpc("duplicate_admin_form", { p_form_id: formId, p_new_slug: slug, p_new_title: title });
export const loadAdminFormResponses = (formId) =>
  rpc("get_admin_form_responses", { p_form_id: formId }).then((d) => d ?? []);

// Member forms: families / people / students in the audience with no response yet.
export const loadAdminFormNonresponders = (formId) =>
  rpc("get_admin_form_nonresponders", { p_form_id: formId }).then((d) => d ?? []);

export async function loadRoleOptions() {
  const { data, error } = await supabase.from("roles").select("id, name").order("name");
  return error ? [] : data ?? [];
}

export function slugify(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}