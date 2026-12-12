import { test } from "node:test";
import { strict as assert } from "node:assert";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { CHECKOUT_ACCESS_STALE_MS, canProceedToPayment } from "./checkout-access";

test("a blocked customer cannot proceed to payment", () => {
  assert.equal(canProceedToPayment("blocked"), false);
});
test("payment stays unavailable until the check succeeds", () => {
  assert.equal(canProceedToPayment("checking"), false);
  assert.equal(canProceedToPayment("error"), false);
  assert.equal(canProceedToPayment("allowed", true), false);
  assert.equal(canProceedToPayment("allowed"), true);
});

test("immediate cart-to-checkout navigation reuses the successful check", async () => {
  const client = new QueryClient();
  let checks = 0;
  const options = { queryKey: ["checkout-access", "customer"], staleTime: CHECKOUT_ACCESS_STALE_MS,
    queryFn: async () => { checks++; return { blocked: false }; } };
  await client.fetchQuery(options);
  assert.equal((await client.fetchQuery(options)).blocked, false);
  assert.equal(checks, 1);
  client.clear();
});

test("expired eligibility is checked again and a newly blocked customer is stopped", async () => {
  const client = new QueryClient();
  const queryKey = ["checkout-access", "customer"];
  client.setQueryData(queryKey, { blocked: false }, { updatedAt: Date.now() - CHECKOUT_ACCESS_STALE_MS - 1 });
  let checks = 0;
  const result = await client.fetchQuery({ queryKey, staleTime: CHECKOUT_ACCESS_STALE_MS,
    queryFn: async () => { checks++; return { blocked: true }; } });
  assert.equal(checks, 1);
  assert.equal(canProceedToPayment(result.blocked ? "blocked" : "allowed"), false);
  client.clear();
});

test("rechecking eligibility keeps the existing successful result until the new result arrives", async () => {
  const client = new QueryClient();
  const queryKey = ["checkout-access", "scroll-stability"];
  client.setQueryData(queryKey, { blocked: false });
  let finish!: (value: { blocked: boolean }) => void;
  const observer = new QueryObserver(client, { queryKey, staleTime: CHECKOUT_ACCESS_STALE_MS,
    queryFn: () => new Promise<{ blocked: boolean }>((resolve) => { finish = resolve; }) });
  const unsubscribe = observer.subscribe(() => {});
  const refresh = observer.refetch();
  const during = observer.getCurrentResult();
  assert.equal(during.isFetching, true);
  assert.equal(during.isPending, false);
  assert.equal(during.data?.blocked, false);
  finish({ blocked: true });
  assert.equal((await refresh).data?.blocked, true);
  unsubscribe();
  client.clear();
});