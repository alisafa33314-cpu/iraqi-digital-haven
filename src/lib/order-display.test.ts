import { test } from "node:test";
import { strict as assert } from "node:assert";
import { completedOrderCollapseDelay, parseSubscriptionFields } from "./order-display";

test("delivered subscription details stay open for ten minutes before collapsing", () => {
  assert.equal(completedOrderCollapseDelay("completed"), 600000);
});

test("unfinished and rejected orders never collapse on the delivery timer", () => {
  for (const status of ["pending", "processing", "cancelled"]) {
    assert.equal(completedOrderCollapseDelay(status), null);
  }
});
test("labelled legacy subscription text yields email/password/profile fields", () => {
  assert.deepEqual(
    parseSubscriptionFields("الإيميل: sample@example.com\nالباسورد: Sample-1234\nالبروفايل: 3"),
    { email: "sample@example.com", password: "Sample-1234", profile: "3" },
  );
  assert.deepEqual(parseSubscriptionFields("Email: a@b.com\nPassword: secret"), {
    email: "a@b.com",
    password: "secret",
  });
});

test("unlabelled legacy text is not guessed at", () => {
  assert.deepEqual(parseSubscriptionFields("sample@example.com\nSample-1234"), {});
  assert.deepEqual(parseSubscriptionFields(null), {});
});
