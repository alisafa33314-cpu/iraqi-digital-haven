import { test } from "node:test";
import { strict as assert } from "node:assert";
import { signOutOtherDevices } from "./account-devices";
import { createClient } from "@supabase/supabase-js";

test("remote sign-out ends only other sessions, preserving the current device", async () => {
  let received: unknown;
  await signOutOtherDevices(async (options) => {
    received = options;
    return { error: null };
  });
  assert.deepEqual(received, { scope: "others" });
});

test("failed remote sign-out is never reported as successful", async () => {
  await assert.rejects(signOutOtherDevices(async () => ({ error: new Error("offline") })), /offline/);
});

const url = process.env["VITE_SUPABASE_URL"];
const key = process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? process.env["VITE_SUPABASE_ANON_KEY"];
test("visitors cannot read account device sessions", { skip: !url || !key }, async () => {
  if (!url || !key) return;
  const visitor = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await visitor.rpc("my_account_devices");
  assert.ok(error);
  assert.equal(data, null);
});