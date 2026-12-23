import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  normalizeNotifyEmail,
  normalizeNotifyPhone,
  validateNotifyRequest,
  whatsappProductLink,
  renewalDue,
  subscriptionExpiry,
} from "./stock-notify";

test("notify-me email validation normalizes and rejects junk", () => {
  assert.equal(normalizeNotifyEmail("  Ali@Example.COM "), "ali@example.com");
  assert.equal(normalizeNotifyEmail("not-an-email"), null);
  assert.equal(normalizeNotifyEmail("a@b"), null);
  assert.equal(normalizeNotifyEmail(""), null);
});

test("notify-me phone is optional but validated when given", () => {
  assert.equal(normalizeNotifyPhone("0770 123 4567"), "07701234567");
  assert.equal(normalizeNotifyPhone(""), null);
  assert.equal(normalizeNotifyPhone("123"), null);
  assert.deepEqual(validateNotifyRequest("a@b.co", ""), {
    ok: true,
    value: { email: "a@b.co", phone: null },
  });
  assert.equal(validateNotifyRequest("bad", "").ok, false);
  assert.equal(validateNotifyRequest("a@b.co", "12").ok, false);
});

test("whatsapp link carries product name, price and link, encoded", () => {
  const url = whatsappProductLink({
    name: "نتفلكس شهر",
    price: 8000,
    url: "https://fpistor.com/product/netflix-month--x",
  });
  assert.ok(url.startsWith("https://wa.me/9647770586502?text="));
  const text = decodeURIComponent(url.split("text=")[1]);
  assert.ok(text.includes("نتفلكس شهر"));
  assert.ok(text.includes("8,000"));
  assert.ok(text.includes("https://fpistor.com/product/netflix-month--x"));
});

test("renewal is due only inside the lead window and only once", () => {
  const delivered = "2026-12-01T10:00:00Z"; // 30-day sub -> expiry 2026-12-31
  assert.equal(subscriptionExpiry(delivered, 30)?.toISOString(), "2026-12-31T10:00:00.000Z");
  const at = (iso: string) => Date.parse(iso);
  // 10 days before expiry: too early
  assert.equal(
    renewalDue({
      deliveredAt: delivered,
      durationDays: 30,
      alreadyReminded: false,
      now: at("2026-12-21T10:00:00Z"),
    }),
    false,
  );
  // 2 days before expiry: due
  assert.equal(
    renewalDue({
      deliveredAt: delivered,
      durationDays: 30,
      alreadyReminded: false,
      now: at("2026-12-29T10:00:00Z"),
    }),
    true,
  );
  // already reminded: never again for the same subscription
  assert.equal(
    renewalDue({
      deliveredAt: delivered,
      durationDays: 30,
      alreadyReminded: true,
      now: at("2026-12-29T10:00:00Z"),
    }),
    false,
  );
  // after expiry: no late reminder
  assert.equal(
    renewalDue({
      deliveredAt: delivered,
      durationDays: 30,
      alreadyReminded: false,
      now: at("2027-01-02T10:00:00Z"),
    }),
    false,
  );
  // unknown duration: never guess
  assert.equal(
    renewalDue({
      deliveredAt: delivered,
      durationDays: null,
      alreadyReminded: false,
      now: at("2026-12-29T10:00:00Z"),
    }),
    false,
  );
});
