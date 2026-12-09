import { test } from "node:test";
import { strict as assert } from "node:assert";
import { countUnread } from "./notifications";
import { isPushServiceEndpoint } from "./push.server";

test("every sent notification is unread until the bell is first opened", () => {
  assert.equal(countUnread([{ sent_at: "2026-12-01T10:00:00Z" }, { sent_at: "2026-12-02T10:00:00Z" }], null), 2);
});

test("only notifications sent after the bell was opened count as unread", () => {
  const items = [{ sent_at: "2026-12-01T10:00:00Z" }, { sent_at: "2026-12-03T10:00:00Z" }];
  assert.equal(countUnread(items, "2026-12-02T00:00:00Z"), 1);
  assert.equal(countUnread(items, "2026-12-04T00:00:00Z"), 0);
});

test("device addresses are accepted only from real browser push services", () => {
  assert.equal(isPushServiceEndpoint("https://fcm.googleapis.com/fcm/send/abc"), true);
  assert.equal(isPushServiceEndpoint("https://web.push.apple.com/abc"), true);
  assert.equal(isPushServiceEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc"), true);
  assert.equal(isPushServiceEndpoint("https://wns2-par02p.notify.windows.com/w/?token=abc"), true);
  assert.equal(isPushServiceEndpoint("http://fcm.googleapis.com/fcm/send/abc"), false);
  assert.equal(isPushServiceEndpoint("https://evil.example.com/fcm.googleapis.com"), false);
  assert.equal(isPushServiceEndpoint("https://fcm.googleapis.com.evil.com/x"), false);
  assert.equal(isPushServiceEndpoint("https://localhost:8080/x"), false);
});
