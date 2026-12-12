import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createClient } from "@supabase/supabase-js";
import { normalizeWalletCode, parseValidDays, walletCovers, walletError } from "./wallet";

test("the balance pays only when it covers the whole order total", () => {
  assert.equal(walletCovers(10000, 10000), true);
  assert.equal(walletCovers(9999, 10000), false);
  assert.equal(walletCovers(undefined, 0), false);
});

test("balance duration: empty never expires, otherwise whole days from 1 to 3650", () => {
  assert.equal(parseValidDays(""), null);
  assert.equal(parseValidDays("30"), 30);
  assert.equal(parseValidDays("0"), undefined);
  assert.equal(parseValidDays("1.5"), undefined);
  assert.equal(parseValidDays("4000"), undefined);
});

test("typed top-up codes ignore spaces and letter case", () => {
  assert.equal(normalizeWalletCode(" ab12-cd34 ef56-0789 "), "AB12-CD34EF56-0789");
});

test("a used code and a short balance get their own messages", () => {
  assert.equal(walletError("wallet_code_used"), "هذا الكود مستخدم من قبل");
  assert.equal(walletError("wallet_insufficient"), "رصيدك لا يكفي لهذا الطلب");
});

const url = process.env["VITE_SUPABASE_URL"];
const key = process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? process.env["VITE_SUPABASE_ANON_KEY"];
test("visitors cannot read balances, redeem or create codes, or withdraw", { skip: !url || !key }, async () => {
  if (!url || !key) return;
  const visitor = createClient(url, key, { auth: { persistSession: false } });
  for (const call of [
    visitor.rpc("my_wallet"),
    visitor.rpc("redeem_wallet_code", { _code: "AAAA-AAAA-AAAA-AAAA" }),
    visitor.rpc("admin_create_wallet_codes", { _amount: 1000, _valid_days: 1, _count: 1 }),
    visitor.rpc("admin_wallet_holders"),
    visitor.rpc("admin_withdraw_wallet", { _user_id: "00000000-0000-0000-0000-000000000000" }),
  ]) {
    const { data, error } = await call;
    assert.ok(error);
    assert.equal(data, null);
  }
  for (const table of ["wallet_codes", "wallet_lots", "wallet_transactions"] as const) {
    const { data } = await visitor.from(table).select("*");
    assert.deepEqual(data ?? [], []);
  }
});
