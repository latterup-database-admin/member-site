import { supabase } from "../lib/supabase";

async function call(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data;
}

export const loadClassPlans = (
  schoolYearId = null,
  { currentYear = false } = {},
) =>
  call("get_my_class_plans", {
    p_school_year_id: schoolYearId,
    p_current_year: currentYear,
  });

export const addToPlan = (studentId, offeringId) =>
  call("add_class_plan_item", {
    p_student_person_id: studentId,
    p_class_offering_id: offeringId,
  });

export const removeFromPlan = (planItemId) =>
  call("remove_class_plan_item", { p_plan_item_id: planItemId });

export const setPlanItemWaitlist = (planItemId, joinWaitlist) =>
  call("set_class_plan_item_waitlist", {
    p_plan_item_id: planItemId,
    p_join_waitlist_if_full: joinWaitlist,
  });

export const reorderPlan = (studentId, planItemIds) =>
  call("reorder_class_plan", {
    p_student_person_id: studentId,
    p_plan_item_ids: planItemIds,
  });

export const registerPlan = (studentIds = null, schoolYearId = null) =>
  call("register_my_class_plan", {
    p_student_person_ids: studentIds,
    p_school_year_id: schoolYearId,
  });

export const withdrawEnrollment = (enrollmentId) =>
  call("withdraw_my_enrollment", { p_enrollment_id: enrollmentId });

export const leaveWaitlist = (waitlistEntryId) =>
  call("leave_my_waitlist", { p_waitlist_entry_id: waitlistEntryId });

export const acceptWaitlistOffer = (waitlistEntryId) =>
  call("accept_my_waitlist_offer", { p_waitlist_entry_id: waitlistEntryId });

export const requestClassException = (studentId, classOfferingId, reason) =>
  call("request_class_eligibility_exception", {
    p_student_person_id: studentId,
    p_class_offering_id: classOfferingId,
    p_reason: reason,
  });

export const withdrawClassException = (requestId) =>
  call("withdraw_class_eligibility_exception", {
    p_exception_request_id: requestId,
  });
