import { supabase } from "../lib/supabase";

export async function submitInterestForm(answers) {
  const { error } = await supabase.rpc("submit_interest_form", { p_answers: answers });
  if (error) throw error;
}

export async function getApplicationPrefill(token) {
  if (!token) return null;
  const { data, error } = await supabase.rpc("get_application_prefill", { p_token: token });
  if (error) return null;
  return data;
}

export async function submitNewFamilyApplication(answers, token) {
  const { error } = await supabase.rpc("submit_new_family_application", {
    p_answers: answers,
    p_token: token || null,
  });
  if (error) throw error;
}

export async function getPublicAdmissionsLinks() {
  const { data, error } = await supabase.rpc("get_public_admissions_links");
  if (error) return {};
  return data ?? {};
}

export async function getAdmissionsForm(key) {
  const { data, error } = await supabase.rpc("get_admissions_form", { p_system_key: key });
  if (error) return null;
  return data;
}