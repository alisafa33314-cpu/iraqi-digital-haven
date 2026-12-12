import { test } from "node:test";
import { strict as assert } from "node:assert";
import { discountPercent, withSales, type Product } from "./data";

const product = (over: Partial<Product>): Product => ({ id: "a", name: "A", categorySlug: "c", price: 6000, image: "", description: "", inStock: true, ...over });

test("card shows the saving against the old price as a whole percent", () => {
  assert.equal(discountPercent({ price: 6000, oldPrice: 10000 }), 40);
  assert.equal(discountPercent({ price: 75000, oldPrice: 75000 }), 0);
  assert.equal(discountPercent({ price: 7000 }), 0);
});

test("card counts completed sales per product and sums a duration group", () => {
    const out = withSales(
      [product({ id: "n" }), product({ id: "m1", variantGroup: "vip" }), product({ id: "m3", variantGroup: "vip" }), product({ id: "z" })],
      { n: 99, m1: 6, m3: 2 },
    );
  assert.deepEqual(out.map((p) => p.sold), [99, 8, 8, undefined]);
});
