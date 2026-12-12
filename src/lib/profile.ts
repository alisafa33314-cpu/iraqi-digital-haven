import { z } from "zod";
import { create } from "zustand";
import { cloud as supabase } from "./cloud-client";

/** Contact details a customer keeps on their account and reuses at checkout. */
export type Contact = { name: string; phone: string };

export const contactSchema = z.object({
  name: z.string().trim().min(2, "اكتب اسمك الكامل").max(100, "الاسم طويل جداً"),
  phone: z.string().trim().regex(/^\+?[0-9]{7,15}$/, "رقم الهاتف غير صحيح"),
});

/** Validated contact, or the message to show the customer. */
export function parseContact(input: Contact): { ok: true; value: Contact } | { ok: false; error: string } {
  const r = contactSchema.safeParse(input);
  return r.success ? { ok: true, value: r.data } : { ok: false, error: r.error.issues[0]?.message ?? "بيانات غير صحيحة" };
}

/** Checkout skips the contact form only when both the name and the phone are saved. */
export function hasSavedContact(c: Contact | null | undefined): c is Contact {
  return !!c && c.name.trim().length > 0 && c.phone.trim().length > 0;
}

type ProfileState = {
  uid: string | null;
  contact: Contact | null;
  load: (uid: string) => Promise<Contact | null>;
  save: (uid: string, input: Contact) => Promise<Contact>;
};

export const useProfile = create<ProfileState>((set) => ({
  uid: null,
  contact: null,
  load: async (uid) => {
    const { data, error } = await supabase.from("profiles").select("full_name,phone").eq("id", uid).maybeSingle();
    if (error) throw error;
    const contact = { name: data?.full_name ?? "", phone: data?.phone ?? "" };
    set({ uid, contact });
    return contact;
  },
  save: async (uid, input) => {
    const parsed = parseContact(input);
    if (!parsed.ok) throw new Error(parsed.error);
    const { error } = await supabase.from("profiles").upsert({ id: uid, full_name: parsed.value.name, phone: parsed.value.phone }, { onConflict: "id" });
    if (error) throw error;
    set({ uid, contact: parsed.value });
    return parsed.value;
  },
}));
