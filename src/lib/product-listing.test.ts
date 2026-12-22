import { test } from "node:test";
import { strict as assert } from "node:assert";
import { filterProducts, productDuration, durationOptions, listingSearch } from "./product-listing";
import { productSlug, resolveProduct, productIdFromPath, productCanonical, productDescription } from "./product-urls";
import type { Product } from "./data";

const make = (over: Partial<Product>): Product => ({ id: "11111111-1111-4111-8111-111111111111", name: "شاهد شهر", price: 5000, categorySlug: "streaming", inStock: true, description: "", image: "", ...over });
const categories = [{ slug: "streaming", name: "اشتراكات", icon: "", count: 0 }, { slug: "games", name: "ألعاب", icon: "", count: 0 }];

test("duration parsing uses existing Arabic and Latin wording, not device counts", () => {
  for (const [name, expected] of [
    ["شاهد شهر", 30], ["شاهد 30 يوم", 30], ["شاهد ٣ أشهر", 90], ["max tv ثلاث أشهر", 90],
    ["max tv ست اشهر", 180], ["سنة كاملة", 365], ["12 months", 365], ["3-month subscription", 90],
    ["Prime video 30 days", 30], ["Shahid one month", 30], ["annual", 365], ["شهرين", 60],
    ["نتفلكس 4k جهازين", null], ["بطاقة 100$", null], ["اشتراك عدة أشهر", null],
  ] as const) assert.equal(productDuration(make({ name })), expected, name);
});

test("duration fallback requires explicit subscription duration and excludes ambiguity", () => {
  assert.equal(productDuration(make({ name: "Stream", description: "المدة: 6 أشهر" })), 180);
  assert.equal(productDuration(make({ name: "Stream", description: "duration: 30 days" })), 30);
  assert.equal(productDuration(make({ name: "Stream", description: "الحلقات الجديدة بعد يوم وضمان شهر" })), null);
  assert.equal(productDuration(make({ name: "Stream شهر أو سنة" })), null);
  assert.equal(productDuration(make({ name: "Stream", variantLabel: "ثلاث أشهر" })), 90);
});

test("duration options group equivalent text and never create unknown-duration choices", () => {
  assert.deepEqual(durationOptions([make({}), make({ name: "30 يوم" }), make({ name: "6 أشهر" }), make({ name: "بطاقة" })]), [30, 180]);
});

test("availability, category, duration, search and price sorting compose without mutation", () => {
  const products = [make({ id: "out", inStock: false, price: 1 }), make({ id: "high", price: 9000 }), make({ id: "low", price: 3000 }), make({ id: "other", categorySlug: "games" }), make({ id: "year", name: "شاهد سنة" }), make({ id: "empty", stock: 0 })];
  const before = JSON.stringify(products);
  const filter = { q: "شاهد", cat: "streaming", duration: "30", available: true };
  assert.deepEqual(filterProducts(products, categories, { ...filter, sort: "price-asc" }).map((p) => p.id), ["low", "high"]);
  assert.deepEqual(filterProducts(products, categories, { ...filter, sort: "price-desc" }).map((p) => p.id), ["high", "low"]);
  assert.equal(JSON.stringify(products), before);
});

test("default retains current available-first order; unknowns excluded only by duration", () => {
  const products = [make({ id: "out", inStock: false }), make({ id: "unknown", name: "بطاقة" }), make({ id: "known" })];
  assert.deepEqual(filterProducts(products, categories, {}).map((p) => p.id), ["unknown", "known", "out"]);
  assert.deepEqual(filterProducts(products, categories, { duration: "30" }).map((p) => p.id), ["known", "out"]);
  assert.equal(filterProducts(products, categories, { q: "لا يوجد" }).length, 0);
  assert.deepEqual(listingSearch({ cat: "streaming", available: "true", sort: "price-asc", q: "شاهد", duration: "30" }), { cat: "streaming", available: true, sort: "price-asc", q: "شاهد", duration: "30" });
  assert.deepEqual(listingSearch({ available: "false", sort: "invalid" }), {});
});

test("a selected duration exposes matching secondary variants with their real price", () => {
  const variants = [make({ id: "one", variantGroup: "vip", variantPrimary: true }), make({ id: "three", name: "شاهد ثلاث أشهر", variantGroup: "vip", variantPrimary: false, price: 14000 })];
  assert.deepEqual(filterProducts(variants, categories, {}).map((p) => p.id), ["one"]);
  assert.deepEqual(filterProducts(variants, categories, { duration: "90" }).map((p) => [p.id, p.price]), [["three", 14000]]);
});

test("slugs are descriptive, unique for duplicate names and deterministic across reload/reorder", () => {
  const a = make({ name: "برايم فيديو سنة" });
  const b = make({ ...a, id: "22222222-2222-4222-8222-222222222222" });
  assert.equal(productSlug(a), `prime-video-1-year--${a.id}`);
  assert.notEqual(productSlug(a), productSlug(b));
  assert.deepEqual([b, a].map(productSlug), [productSlug(b), productSlug(a)]);
  assert.match(productSlug(make({ name: "شاهد شهر" })), /^shahid-1-month--/);
});

test("UUID, descriptive and old renamed-product slugs resolve the same product", () => {
  const product = make({});
  const path = productSlug(product);
  assert.equal(resolveProduct([product], product.id), product);
  assert.equal(resolveProduct([product], path), product);
  assert.equal(resolveProduct([product], `old-name--${product.id}`), product);
  assert.equal(productIdFromPath(path), product.id);
  assert.equal(productIdFromPath("invalid"), null);
  assert.equal(productCanonical(product), `https://fpistor.com/product/${path}`);
  assert.equal(productDescription(make({ description: "<b>شاهد</b>\nاشتراك" })), "شاهد اشتراك");
});