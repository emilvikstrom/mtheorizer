/** How far a finger must travel sideways, in CSS pixels, before a movement counts as a swipe. */
export const SWIPE_DISTANCE = 40;

/**
 * The step a swipe on the neck takes: +1 to the next shape or position (higher up the neck), -1 to
 * the previous one, or 0 when the movement was not a sideways swipe (too short, or mostly up and
 * down, which is the page scrolling). Swiping towards the nut brings the higher frets into view, so
 * on a right-handed neck a swipe to the left goes on; a left-handed neck is drawn mirrored, so
 * there a swipe to the right does.
 */
export function swipeStep(dx: number, dy: number, left = false): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < 2 * Math.abs(dy)) return 0;
  const onward = dx < 0 !== left;
  return onward ? 1 : -1;
}
