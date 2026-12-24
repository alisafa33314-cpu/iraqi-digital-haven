import { test } from "node:test";
import assert from "node:assert/strict";
import {
  INSTALL_FALLBACK_MS,
  INSTALL_MIN_DELAY_MS,
  INSTALL_SCROLL_PX,
  INSTALL_SNOOZE_DAYS,
  installSnoozed,
  parseDismissedAt,
  shouldShowInstallCard,
  type InstallCardState,
} from "./install-prompt.ts";

const NOW = 1_800_000_000_000;
const browsed: InstallCardState = {
  standalone: false,
  installed: false,
  dismissedAt: null,
  now: NOW,
  elapsedMs: INSTALL_MIN_DELAY_MS,
  scrolledPx: INSTALL_SCROLL_PX,
};

test("card shows after a little browsing: delay plus scroll", () => {
  assert.equal(shouldShowInstallCard(browsed), true);
});

test("card never covers the screen on arrival", () => {
  assert.equal(shouldShowInstallCard({ ...browsed, elapsedMs: 1_500, scrolledPx: 10_000 }), false);
  assert.equal(
    shouldShowInstallCard({ ...browsed, elapsedMs: INSTALL_MIN_DELAY_MS, scrolledPx: 0 }),
    false,
  );
});

test("without scroll the card still shows after the fallback wait", () => {
  assert.equal(
    shouldShowInstallCard({ ...browsed, elapsedMs: INSTALL_FALLBACK_MS, scrolledPx: 0 }),
    true,
  );
});

test("dismissal snoozes for days, not forever", () => {
  const day = 24 * 60 * 60 * 1000;
  assert.equal(shouldShowInstallCard({ ...browsed, dismissedAt: NOW - day }), false);
  assert.equal(
    shouldShowInstallCard({ ...browsed, dismissedAt: NOW - INSTALL_SNOOZE_DAYS * day }),
    true,
  );
  assert.equal(installSnoozed(NOW - (INSTALL_SNOOZE_DAYS * day - 1), NOW), true);
  assert.equal(installSnoozed(null, NOW), false);
});

test("never inside the installed app", () => {
  assert.equal(shouldShowInstallCard({ ...browsed, standalone: true }), false);
  assert.equal(shouldShowInstallCard({ ...browsed, installed: true }), false);
});

test("stored dismissal parses defensively", () => {
  assert.equal(parseDismissedAt(String(NOW)), NOW);
  assert.equal(parseDismissedAt(null), null);
  assert.equal(parseDismissedAt(""), null);
  assert.equal(parseDismissedAt("1"), 1); // old permanent flag reads as long expired
  assert.equal(parseDismissedAt("junk"), null);
  assert.equal(parseDismissedAt("-5"), null);
});
