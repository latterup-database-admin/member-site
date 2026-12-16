import { supabase } from "../lib/supabase";

// Bring-a-friend students: a family sponsors up to 2 Youth friends a school year (each friend once).

export async function loadMyBringAFriends(householdId) {
  const { data, error } = await supabase.rpc("get_my_bring_a_friends", { p_household_id: householdId });
  if (error) throw error;
  return data;
}

export async function addMyBringAFriend(householdId, f) {
  const { data, error } = await supabase.rpc("add_my_bring_a_friend", {
    p_household_id: householdId,
    p_school_year_id: f.schoolYearId,
    p_first_name: f.firstName,
    p_last_name: f.lastName,
    p_preferred_name: f.preferredName || null,
    p_birth_date: f.birthDate,
    p_parent_name: f.parentName,
    p_parent_email: f.parentEmail,
    p_parent_phone: f.parentPhone || null,
    p_parent_permission: f.permission === true,
  });
  if (error) throw error;
  return data;
}