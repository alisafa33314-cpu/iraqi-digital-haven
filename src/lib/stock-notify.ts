// Pure helpers for the three storefront additions approved 2026-12-23:
// back-in-stock notify-me, renewal reminders, WhatsApp/share buttons.
// Kept dependency-free so the validation/dedupe rules are unit-testable
// without touching live data; the DB migration enforces the same rules.

export const STORE_WHATSAPP = "9647770586502";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeNotifyEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && EMAIL_RE.test(email) ? email : null;
}

/** Optional phone: digits only, Iraqi local (07…) or international. */
export function normalizeNotifyPhone(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return null;
  if (digits.length < 7 || digits.length > 15) return null;
  return digits;
}

export type NotifyRequestInput = { email: string; phone: string | null };

export function validateNotifyRequest(
  emailRaw: string,
  phoneRaw: string,
):
  | { ok: true; value: NotifyRequestInput }
  | { ok: false; error: "invalid_email" | "invalid_phone" } {
  const email = normalizeNotifyEmail(emailRaw);
  if (!email) return { ok: false, error: "invalid_email" };
  if (phoneRaw.trim() && !normalizeNotifyPhone(phoneRaw))
    return { ok: false, error: "invalid_phone" };
  return { ok: true, value: { email, phone: normalizeNotifyPhone(phoneRaw) } };
}

/** Prefilled WhatsApp chat link for a product (name + price + link). */
export function whatsappProductLink(opts: {
  name: string;
  price: number;
  url: string;
  phone?: string;
}): string {
  const price = new Intl.NumberFormat("en-US").format(Math.round(opts.price));
  const text = `مرحباً FPI STORE، أريد أستفسر عن: ${opts.name} — ${price} د.ع\n${opts.url}`;
  return `https://wa.me/${opts.phone ?? STORE_WHATSAPP}?text=${encodeURIComponent(text)}`;
}

export function shareProductText(opts: { name: string; price: number; url: string }): string {
  const price = new Intl.NumberFormat("en-US").format(Math.round(opts.price));
  return `${opts.name} — ${price} د.ع من FPI STORE\n${opts.url}`;
}

// --- Renewal reminders -----------------------------------------------------
// The orders table has no delivered_at / expiry / duration columns, so
// expiry is derived: completed order's updated_at (approx. delivery time)
// + duration parsed from the product name/variant label (productDuration).
// One reminder per order item, sent when expiry is within the next
// `leadDays` days and has not passed yet.

export const RENEWAL_LEAD_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export function subscriptionExpiry(deliveredAt: string, durationDays: number): Date | null {
  const start = Date.parse(deliveredAt);
  if (!Number.isFinite(start) || !Number.isFinite(durationDays) || durationDays <= 0) return null;
  return new Date(start + durationDays * DAY_MS);
}

export function renewalDue(opts: {
  deliveredAt: string;
  durationDays: number | null;
  alreadyReminded: boolean;
  now?: number;
  leadDays?: number;
}): boolean {
  if (opts.alreadyReminded || !opts.durationDays) return false;
  const expiry = subscriptionExpiry(opts.deliveredAt, opts.durationDays);
  if (!expiry) return false;
  const now = opts.now ?? Date.now();
  const lead = (opts.leadDays ?? RENEWAL_LEAD_DAYS) * DAY_MS;
  return expiry.getTime() - now <= lead && expiry.getTime() > now;
}
