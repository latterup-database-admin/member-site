import { supabase } from "../lib/supabase";

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

// Roles, permissions, who has what (from contributions and given by hand), for the current school year.
export const loadAdminAccess = () => rpc("get_admin_access");

export const searchAdminAccessPeople = (query) => rpc("search_admin_access_people", { p_query: query }).then((d) => d ?? []);

// Roles given to a person by hand (their contribution roles aren't changed here).
export const setPersonRoles = (personId, roleKeys) => rpc("admin_set_person_roles", { p_person_id: personId, p_role_keys: roleKeys });

// One person's permissions for this school year; anything different from their roles is saved as an adjustment.
export const setPersonPermissions = (personId, permissionKeys) =>
  rpc("admin_set_person_permissions", { p_person_id: personId, p_permission_keys: permissionKeys });

// Super Admin only.
export const setRolePermissions = (roleKey, permissionKeys) =>
  rpc("admin_set_role_permissions", { p_role_key: roleKey, p_permission_keys: permissionKeys });

export const setRoleContributionRules = (roleKey, titles, types, prefixes = []) =>
  rpc("admin_set_role_contribution_rules", { p_role_key: roleKey, p_titles: titles, p_types: types, p_prefixes: prefixes });

// "admin.contributions.approve" → area "contributions"
const AREA_LABELS = {
  overview: "Admin home",
  admissions: "Admissions",
  members: "Members & families",
  classes: "Classes",
  registration: "Registration",
  contributions: "Contributions",
  forms: "Forms",
  announcements: "Announcements",
  settings: "Settings",
  finance: "Finance",
  google: "Google & provisioning",
  audit: "Audit",
  access: "Admin access",
};

export function groupPermissions(permissions) {
  const groups = new Map();
  permissions.forEach((p) => {
    const area = p.key.split(".")[1] ?? "other";
    if (!groups.has(area)) groups.set(area, { area, label: AREA_LABELS[area] ?? area, items: [] });
    groups.get(area).items.push(p);
  });
  const order = Object.keys(AREA_LABELS);
  const rank = (area) => (order.includes(area) ? order.indexOf(area) : order.length);
  return [...groups.values()].sort((a, b) => rank(a.area) - rank(b.area));
}