import { supabase } from "../lib/supabase";

// Numbers and charts for admins: the Admin home's key numbers and the Class fill page.

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

export const loadKeyNumbers = () => rpc("get_admin_key_numbers");
export const loadClassFill = (schoolYearId = null) => rpc("get_admin_class_fill", { p_school_year_id: schoolYearId });