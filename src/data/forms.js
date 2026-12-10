import { supabase } from "../lib/supabase";

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

export const loadMyForms = () => rpc("get_my_forms").then((d) => d ?? []);
export const loadMyForm = (slug) => rpc("get_my_form", { p_slug: slug });
export const submitMyForm = (slug, answers, studentId = null) =>
  rpc("submit_my_form_response", { p_slug: slug, p_answers: answers, p_student_id: studentId });
export const loadPublicForm = (slug) => rpc("get_public_form", { p_slug: slug });
export const submitPublicForm = (slug, name, email, answers) =>
  rpc("submit_public_form_response", { p_slug: slug, p_name: name, p_email: email, p_answers: answers });

// Mirrors the server's show-if rules.
export function conditionMet(condition, answers, facts = {}, subjectType = null) {
  const rules = condition?.all;
  if (!Array.isArray(rules)) return true;
  return rules.every((rule) => {
    if (rule.type === "answer") {
      const v = answers[rule.question_key];
      const hit = Array.isArray(v) ? v.includes(rule.value) : v === rule.value;
      return rule.op === "not_equals" ? !hit : hit;
    }
    switch (rule.check) {
      case "has_youth": return !!facts.has_youth;
      case "has_juniors": return !!facts.has_juniors;
      case "student_is_youth": return subjectType === "youth";
      case "student_is_junior": return subjectType === "junior";
      case "has_role": return (facts.role_ids ?? []).includes(rule.role_id);
      default: return false;
    }
  });
}

// Sections and questions visible given the answers so far, in order.
export function visibleStructure(sections, answers, facts, subjectType) {
  const shown = {};
  const result = [];
  for (const s of sections) {
    if (!conditionMet(s.condition, shown, facts, subjectType)) continue;
    const questions = [];
    for (const q of s.questions) {
      if (!conditionMet(q.condition, shown, facts, subjectType)) continue;
      questions.push(q);
      const v = answers[q.question_key];
      if (v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0)) shown[q.question_key] = v;
    }
    result.push({ ...s, questions });
  }
  return result;
}

export function isEmpty(v) {
  return v == null || v === "" || (Array.isArray(v) && v.length === 0);
}