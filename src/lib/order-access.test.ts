import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createClient } from "@supabase/supabase-js";

// Read-only checks of what a visitor (not signed in) may do with orders.
const url = process.env["VITE_SUPABASE_URL"];
const key = process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? process.env["VITE_SUPABASE_ANON_KEY"];

test("visitor access rules for orders and reviews", { skip: !url || !key }, async (suite) => {
  if (!url || !key) return;
  const guest = createClient(url, key, { auth: { persistSession: false } });
  const unknownOrder = crypto.randomUUID();

  await suite.test("a visitor cannot trigger delivery from stock", async () => {
    const { data, error } = await guest.rpc("auto_deliver_order" as never, { _order_id: unknownOrder } as never);
    assert.ok(error, "delivery must be refused");
    assert.equal(data, null);
  });

  await suite.test("a visitor cannot test the block list", async () => {
    const { error } = await guest.rpc("is_blocked" as never, { _ip: "1.1.1.1", _phone: "", _email: "" } as never);
    assert.ok(error);
  });

  await suite.test("checkout eligibility never trusts an order id without its guest key", async () => {
    const { data, error } = await guest.rpc("my_checkout_blocked", {
      _ids: [unknownOrder], _tokens: ["wrong-key"], _ip: "",
    });
    assert.equal(error, null);
    assert.equal(data, false);
  });

  await suite.test("a wrong key reads no order", async () => {
    const { data, error } = await guest.rpc("get_orders_by_ids", { _ids: [unknownOrder], _tokens: ["x".repeat(40)] });
    assert.equal(error, null);
    assert.deepEqual(data, []);
  });

  await suite.test("the order behind a review is not public", async () => {
    const hidden = await guest.from("reviews").select("source_order_id").limit(1);
    assert.ok(hidden.error, "private column must not be readable");
    const open = await guest.from("reviews").select("id,order_id,rating").limit(50);
    assert.equal(open.error, null);
    assert.ok((open.data ?? []).every((r) => r.order_id === null));
  });

  await suite.test("a visitor cannot review an order they do not hold", async () => {
    const direct = await guest.from("reviews").insert({ customer_name: "x", rating: 5, comment: "x" } as never);
    assert.ok(direct.error);
    const viaRpc = await guest.rpc("submit_review", { _order_id: unknownOrder, _product_id: null as never, _rating: 5, _comment: "x" });
    assert.match(String(viaRpc.error?.message), /review_not_allowed/);
  });

  await suite.test("a visitor cannot claim orders", async () => {
    const { error } = await guest.rpc("claim_my_orders", { _ids: [unknownOrder] });
    assert.ok(error);
  });
});
