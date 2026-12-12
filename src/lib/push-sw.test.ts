import { readFileSync } from "node:fs";
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { runInNewContext } from "node:vm";

test("push notifications request a three-second vibration on supporting devices", async () => {
  const listeners = new Map<string, (event: unknown) => void>();
  let shown: { title: string; options: { vibrate?: number[] } } | undefined;
  const self = {
    addEventListener: (name: string, listener: (event: unknown) => void) => listeners.set(name, listener),
    registration: {
      showNotification: (title: string, options: { vibrate?: number[] }) => {
        shown = { title, options };
        return Promise.resolve();
      },
    },
  };
  const source = readFileSync(new URL("../../public/push-sw.js", import.meta.url), "utf8");
  runInNewContext(source, { self });

  let displayed: Promise<unknown> | undefined;
  const push = listeners.get("push");
  assert.ok(push);
  push({
    data: { json: () => ({ title: "طلب جديد", body: "وصل طلب", url: "/admin" }) },
    waitUntil: (promise: Promise<unknown>) => { displayed = promise; },
  });
  await displayed;

  assert.equal(shown?.title, "طلب جديد");
  assert.equal(shown?.options.vibrate?.length, 1);
  assert.equal(shown?.options.vibrate?.[0], 3000);
});
