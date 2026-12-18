import { test } from "node:test";
import { strict as assert } from "node:assert";
import { fetchCatalogProducts } from "./catalog";

test("unavailable products remain in the shared storefront and admin catalog", async () => {
  const rows = [
    { id: "available", is_active: true },
    { id: "unavailable-one", is_active: false },
    { id: "unavailable-two", is_active: false },
  ];
  let selected = rows;
  const query = {
    select: () => query,
    order: () => query,
    eq: (key: string, value: unknown) => {
      selected = selected.filter((row) => row[key as keyof typeof row] === value);
      return query;
    },
    then: (resolve: (result: { data: typeof rows; error: null }) => unknown) =>
      Promise.resolve(resolve({ data: selected, error: null })),
  };
  const client = {
    from: (table: string) => {
      assert.equal(table, "products");
      return query;
    },
  } as unknown as Parameters<typeof fetchCatalogProducts>[0];
  const result = await fetchCatalogProducts(client);
  assert.deepEqual(result.data?.map((row) => [row.id, row.is_active]), [
    ["available", true], ["unavailable-one", false], ["unavailable-two", false],
  ]);
});