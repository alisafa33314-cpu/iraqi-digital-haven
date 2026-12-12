import { test } from "node:test";
import { strict as assert } from "node:assert";
import { completedOrderCollapseDelay } from "./order-display";

test("delivered subscription details stay open for ten minutes before collapsing", () => {
  assert.equal(completedOrderCollapseDelay("completed"), 600000);
});

test("unfinished and rejected orders never collapse on the delivery timer", () => {
  for (const status of ["pending", "processing", "cancelled"]) {
    assert.equal(completedOrderCollapseDelay(status), null);
  }
});