import { create } from "zustand";
import { cloud } from "@/lib/cloud-client";
import type { Database } from "@/integrations/supabase/types";

export type StoreNotification = Database["public"]["Tables"]["notifications"]["Row"];
const SEEN_KEY = "fpi-notifications-seen";

/** Notifications sent after the visitor last opened the bell. */
export function countUnread(items: Pick<StoreNotification, "sent_at">[], seenAt: string | null): number {
  if (!seenAt) return items.length;
  const seen = Date.parse(seenAt);
  return items.filter((n) => n.sent_at && Date.parse(n.sent_at) > seen).length;
}

export const useNotifications = create<{
  items: StoreNotification[];
  seenAt: string | null;
  load: () => Promise<void>;
  markSeen: () => void;
}>((set) => ({
  items: [],
  seenAt: null,
  load: async () => {
    let seenAt: string | null = null;
    try { seenAt = localStorage.getItem(SEEN_KEY); } catch { /* Storage is optional. */ }
    const { data } = await cloud.from("notifications").select("*").eq("status", "sent").order("sent_at", { ascending: false }).limit(30);
    set({ items: data ?? [], seenAt });
  },
  markSeen: () => {
    const seenAt = new Date().toISOString();
    try { localStorage.setItem(SEEN_KEY, seenAt); } catch { /* Storage is optional. */ }
    set({ seenAt });
  },
}));
