import { test } from "node:test";
import { strict as assert } from "node:assert";
import { canRejectOrder, rejectionReason } from "./order-rejection";

test("rejecting without a reason sends null", () => {
  assert.equal(rejectionReason(""), null);
  assert.equal(rejectionReason("   "), null);
});

test("rejecting with a reason retains the admin's reason", () => {
  assert.equal(rejectionReason("  لم يصل التحويل  "), "لم يصل التحويل");
});

test("pending and processing orders can be rejected, not completed or already rejected orders", () => {
  assert.equal(canRejectOrder("pending"), true);
  assert.equal(canRejectOrder("processing"), true);
  assert.equal(canRejectOrder("completed"), false);
  assert.equal(canRejectOrder("cancelled"), false);
});