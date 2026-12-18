import { test } from "node:test";
import { strict as assert } from "node:assert";
import { availableFirst, discountPercent, isAvailable, listableProducts, withSales, type Product } from "./data";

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

test("listings put available products first and keep unavailable ones last", () => {
  const out = listableProducts([
    product({ id: "out-1", inStock: false }),
    product({ id: "in-1" }),
    product({ id: "out-2", inStock: false }),
    product({ id: "in-2" }),
    product({ id: "secondary", variantGroup: "vip", variantPrimary: false }),
  ]);
  assert.deepEqual(out.map((p) => p.id), ["in-1", "in-2", "out-1", "out-2"]);
});

test("a product with no stock left counts as unavailable", () => {
  assert.equal(isAvailable(product({ id: "a" })), true);
  assert.equal(isAvailable(product({ id: "b", inStock: false })), false);
  assert.equal(isAvailable(product({ id: "c", stock: 0 })), false);
  assert.equal(isAvailable(product({ id: "d", stock: 3 })), true);
  const out = listableProducts([
    product({ id: "empty", stock: 0 }),
    product({ id: "listed" }),
    product({ id: "hidden", inStock: false }),
  ]);
  assert.deepEqual(out.map((p) => p.id), ["listed", "empty", "hidden"]);
});

test("shelves put available products first, then their own ranking", () => {
  const shelf = [
    product({ id: "sold-out-best", inStock: false, sold: 90 }),
    product({ id: "available-low", sold: 3 }),
    product({ id: "available-high", sold: 7 }),
  ].sort((a, b) => availableFirst(a, b) || (b.sold ?? 0) - (a.sold ?? 0));
  assert.deepEqual(shelf.map((p) => p.id), ["available-high", "available-low", "sold-out-best"]);
});
