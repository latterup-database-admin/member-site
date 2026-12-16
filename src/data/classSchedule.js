import { supabase } from "../lib/supabase";

async function call(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data;
}

// Blocked hours, classes and pending proposals for a school year (default: the current year).
export const loadScheduleLoad = (schoolYearId = null) =>
  call("get_class_schedule_load", { p_school_year_id: schoolYearId });

export const setProposalAgeGroup = (proposalId, ageGroup) =>
  call("set_class_proposal_age_group", { p_class_proposal_id: proposalId, p_age_group: ageGroup || null });

// times: [{ day_of_week, start_time: "14:00", end_time: "15:00", label }]
export const saveBlockedTimes = (schoolYearId, times) =>
  call("admin_set_class_blocked_times", { p_school_year_id: schoolYearId, p_times: times });