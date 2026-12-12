import { test } from "node:test";
import { strict as assert } from "node:assert";
import { useCart } from "./cart";
import type { Product } from "./data";

const product: Product = {
  id: "buy-now-product", name: "Test subscription", categorySlug: "test",
  price: 6000, image: "", description: "", inStock: true, stock: 1,
  variantGroup: "test-durations",
};

test("direct purchase adds the displayed product and keeps other cart items", () => {
  useCart.getState().clear();
  useCart.getState().add({ ...product, id: "other-product" });
  assert.equal(useCart.getState().add(product), true);
  assert.deepEqual(useCart.getState().items.map((item) => [item.product.id, item.qty]), [
    ["other-product", 1], ["buy-now-product", 1],
  ]);
  assert.equal(useCart.getState().subtotal(), 12000);
  useCart.getState().clear();
});

test("direct purchase cannot add more than the available stock", () => {
  useCart.getState().clear();
  assert.equal(useCart.getState().add(product), true);
  assert.equal(useCart.getState().add(product), false);
  assert.equal(useCart.getState().items[0]?.qty, 1);
  useCart.getState().clear();
});