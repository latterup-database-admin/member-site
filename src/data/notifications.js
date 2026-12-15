import { supabase } from "../lib/supabase";

// The bell: my latest notifications and the unread count.
export async function loadMyNotifications(limit = 20) {
  const { data, error } = await supabase.rpc("get_my_notifications", { p_limit: limit });
  if (error) throw error;
  return { unread: Number(data?.unread ?? 0), items: data?.items ?? [] };
}

// Mark some (by id) or all of my notifications as read.
export async function markNotificationsRead(ids = null) {
  const { error } = await supabase.rpc("mark_my_notifications_read", { p_ids: ids });
  if (error) throw error;
}

// Remove one of my notifications (the × in the bell).
export async function dismissNotification(id) {
  const { error } = await supabase.rpc("dismiss_my_notification", { p_id: id });
  if (error) throw error;
}