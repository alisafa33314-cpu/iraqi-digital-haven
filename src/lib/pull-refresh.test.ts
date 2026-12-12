import { test } from "node:test";
import { strict as assert } from "node:assert";
import { PULL_THRESHOLD, pullState } from "./pull-refresh";

test("pull to refresh reloads only once the pull passes the threshold", () => {
  assert.equal(pullState(PULL_THRESHOLD - 1).ready, false);
  assert.equal(pullState(PULL_THRESHOLD).ready, true);
});

test("pull to refresh ignores upward movement and caps the indicator travel", () => {
  assert.deepEqual(pullState(-40), { offset: 0, ready: false });
  assert.equal(pullState(5000).offset, 96);
});
