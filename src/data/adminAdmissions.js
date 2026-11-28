import { supabase } from "../lib/supabase";

export async function loadAdmissionCases() {
  const { data, error } = await supabase.rpc("get_admin_admission_cases");
  if (error) throw error;
  return data ?? [];
}

export async function loadAdmissionCase(caseId) {
  const { data, error } = await supabase.rpc("get_admin_admission_case", { p_case_id: caseId });
  if (error) throw error;
  return data;
}

export async function updateAdmissionCase({ caseId, action, notes = null, scheduledAt = null }) {
  const { error } = await supabase.rpc("admin_update_admission_case", {
    p_case_id: caseId,
    p_action: action,
    p_notes: notes,
    p_scheduled_at: scheduledAt,
  });
  if (error) throw error;
}

export async function loadAdmissionsLinks() {
  const { data, error } = await supabase.rpc("get_public_admissions_links");
  if (error) throw error;
  return data ?? {};
}

export async function saveAdmissionsLinks(links) {
  const { error } = await supabase.rpc("set_admin_admissions_links", {
    p_orientation_url: links.orientation_url || null,
    p_infographic_url: links.infographic_url || null,
    p_contributions_url: links.contributions_url || null,
    p_onboarding_calendar_url: links.onboarding_calendar_url || null,
  });
  if (error) throw error;
}

export async function convertAdmissionCase(caseId, googleEmail) {
  const { data, error } = await supabase.rpc("admin_convert_admission_case", {
    p_case_id: caseId,
    p_google_email: googleEmail || null,
  });
  if (error) throw error;
  return data;
}

export async function markGoogleAccountCreated(personId) {
  const { error } = await supabase.rpc("admin_mark_google_account_created", { p_person_id: personId });
  if (error) throw error;
}

export async function loadConversionPreview(caseId) {
  const { data, error } = await supabase.rpc("get_admin_conversion_preview", { p_case_id: caseId });
  if (error) throw error;
  return data;
}