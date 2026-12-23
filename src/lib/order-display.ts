export const COMPLETED_ORDER_OPEN_MS = 10 * 60 * 1000;

export function completedOrderCollapseDelay(status: string): number | null {
  return status === "completed" ? COMPLETED_ORDER_OPEN_MS : null;
}

export type SubscriptionFields = {
  email?: string;
  password?: string;
  profile?: string;
};

const FIELD_LABELS: { key: keyof SubscriptionFields; labels: string[] }[] = [
  { key: "email", labels: ["الإيميل", "الايميل", "إيميل", "ايميل", "email", "e-mail"] },
  {
    key: "password",
    labels: ["الباسورد", "باسورد", "كلمة المرور", "كلمة السر", "password", "pass"],
  },
  { key: "profile", labels: ["البروفايل", "بروفايل", "profile", "pin", "الرمز"] },
];

/**
 * Legacy deliveries are free text. Only pull out fields that are explicitly
 * labelled (e.g. «الإيميل: …» / «Password: …») so email/password get tap-to-copy
 * rows and profile a plain display row, without guessing at unlabelled text;
 * the full text stays visible too.
 */
export function parseSubscriptionFields(info: string | null | undefined): SubscriptionFields {
  const fields: SubscriptionFields = {};
  if (!info) return fields;
  for (const rawLine of info.split(/\r?\n/)) {
    const line = rawLine.trim().replace(/^[-•*]\s*/, "");
    if (!line) continue;
    for (const { key, labels } of FIELD_LABELS) {
      if (fields[key]) continue;
      for (const label of labels) {
        const match = line.match(new RegExp(`^${label}\\s*[:：=\\-]\\s*(\\S.*)$`, "i"));
        if (match) {
          fields[key] = match[1].trim();
          break;
        }
      }
    }
  }
  return fields;
}
