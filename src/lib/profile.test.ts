import { test } from "node:test";
import { strict as assert } from "node:assert";
import { hasSavedContact, parseContact } from "./profile";

test("account details need a real name and a numeric phone", () => {
  assert.deepEqual(parseContact({ name: "  علي حسن ", phone: " 07701234567 " }), { ok: true, value: { name: "علي حسن", phone: "07701234567" } });
  assert.equal(parseContact({ name: "ع", phone: "07701234567" }).ok, false);
  assert.equal(parseContact({ name: "علي حسن", phone: "0770-abc" }).ok, false);
  assert.equal(parseContact({ name: "ع".repeat(101), phone: "07701234567" }).ok, false);
});

test("checkout skips the contact form only when name and phone are both saved", () => {
  assert.equal(hasSavedContact({ name: "علي", phone: "07701234567" }), true);
  assert.equal(hasSavedContact({ name: "علي", phone: "" }), false);
  assert.equal(hasSavedContact({ name: " ", phone: "07701234567" }), false);
  assert.equal(hasSavedContact(null), false);
});
