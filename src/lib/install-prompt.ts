/**
 * When the small bottom install card may appear.
 * Pure rules, kept apart from the component so they can be tested:
 * never inside the installed app, never before the visitor has browsed a
 * little, and a dismissal snoozes the card for days instead of forever
 * (the old full-screen sheet never came back once dismissed).
 */
export const INSTALL_DISMISS_KEY = "fpi-install-dismissed-at";
/** Days a dismissal («مو هسه» or ✕) snoozes the card before it may return. */
export const INSTALL_SNOOZE_DAYS = 7;
/** Earliest the card may show after the page opens, even if already scrolled. */
export const INSTALL_MIN_DELAY_MS = 10_000;
/** Scroll depth that counts as having browsed a little. */
export const INSTALL_SCROLL_PX = 300;
/** Without any scroll, the card may still show after this long on the page. */
export const INSTALL_FALLBACK_MS = 30_000;

export type InstallCardState = {
  /** Running inside the installed app (standalone display mode). */
  standalone: boolean;
  /** The browser told us the app was installed on this device. */
  installed: boolean;
  /** Epoch ms of the last dismissal, or null if never dismissed. */
  dismissedAt: number | null;
  /** Epoch ms now. */
  now: number;
  /** Ms since this page view started. */
  elapsedMs: number;
  /** Deepest scroll position reached in this page view, px. */
  scrolledPx: number;
};

export function parseDismissedAt(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function installSnoozed(dismissedAt: number | null, now: number): boolean {
  if (dismissedAt === null) return false;
  return now - dismissedAt < INSTALL_SNOOZE_DAYS * 24 * 60 * 60 * 1000;
}

export function shouldShowInstallCard(state: InstallCardState): boolean {
  if (state.standalone || state.installed) return false;
  if (installSnoozed(state.dismissedAt, state.now)) return false;
  if (state.elapsedMs < INSTALL_MIN_DELAY_MS) return false;
  return state.scrolledPx >= INSTALL_SCROLL_PX || state.elapsedMs >= INSTALL_FALLBACK_MS;
}
