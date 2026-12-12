import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createClient } from "@supabase/supabase-js";
import { normalizeWalletCode, parseValidDays, walletCovers, walletPayment, walletError, walletCodeExpired } from "./wallet";

test("a full balance payment needs no external payment", () => {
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

test("a code expires at its deadline, not before; no duration never expires", () => {
  const deadline = "2026-12-20T00:00:00Z";
  assert.equal(walletCodeExpired(deadline, Date.parse(deadline) - 1), false);
  assert.equal(walletCodeExpired(deadline, Date.parse(deadline)), true);
  assert.equal(walletCodeExpired(deadline, Date.parse(deadline) + 1), true);
  assert.equal(walletCodeExpired(null, Date.parse(deadline)), false);
  assert.equal(walletError("wallet_code_expired"), "انتهت صلاحية كود التعبئة");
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
    visitor.rpc("submit_checkout_wallet_split", {
      _order_id: "33333333-3333-4333-8333-333333333333", _items: [],
      _payment_method_id: "22222222-2222-4222-8222-222222222222",
      _customer_name: "Test", _customer_phone: "07700000000", _customer_email: "",
      _payment_proof_url: "", _customer_ip: "", _discount_code: "",
      _expected_total: 10000, _guest_token: "a".repeat(64), _expected_wallet_amount: 4000,
    }),
    visitor.rpc("redeem_wallet_code", { _code: "AAAA-AAAA-AAAA-AAAA" }),
    visitor.rpc("admin_create_wallet_codes", { _amount: 1000, _valid_days: 1, _count: 1 }),
    visitor.rpc("admin_create_wallet_codes_v2", { _amount: 1000, _valid_days: 1, _count: 1, _duration_start: "creation" }),
    visitor.rpc("admin_wallet_codes_v2"),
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

 test("partial balance deducts from the total and the rest is paid externally", () => {
  assert.deepEqual(walletPayment(4000, 10000), { applied: 4000, remaining: 6000 });
 });
 test("full or excess balance pays only the total", () => {
  assert.deepEqual(walletPayment(15000, 10000), { applied: 10000, remaining: 0 });
 });
 test("zero or unavailable balance leaves the full amount to pay", () => {
  assert.deepEqual(walletPayment(0, 10000), { applied: 0, remaining: 10000 });
  assert.deepEqual(walletPayment(undefined, 10000), { applied: 0, remaining: 10000 });
 });

 test("changed balance asks the customer to review the remainder before retrying", () => {
  assert.equal(walletError("wallet_balance_changed"), "تغيّر رصيدك، راجع المبلغ المتبقي وحاول مجدداً");
 });
