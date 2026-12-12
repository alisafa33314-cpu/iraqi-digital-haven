import { test } from "node:test";
import { strict as assert } from "node:assert";
import { canProceedToPayment } from "./checkout-access";

test("a blocked customer cannot proceed to payment", () => {
  assert.equal(canProceedToPayment("blocked"), false);
});
test("payment stays unavailable until the check succeeds", () => {
  assert.equal(canProceedToPayment("checking"), false);
  assert.equal(canProceedToPayment("error"), false);
  assert.equal(canProceedToPayment("allowed", true), false);
  assert.equal(canProceedToPayment("allowed"), true);
});