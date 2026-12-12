/** Pull-to-refresh rule: the finger must travel this far down, from the top of the page, to reload. */
export const PULL_THRESHOLD = 80;
const MAX_OFFSET = 96;

/** How far the indicator sits and whether releasing now reloads the page. */
export function pullState(distance: number): { offset: number; ready: boolean } {
  const d = Math.max(0, distance);
  return { offset: Math.min(MAX_OFFSET, d * 0.6), ready: d >= PULL_THRESHOLD };
}
