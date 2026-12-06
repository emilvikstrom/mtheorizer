import { describe, expect, it } from "vitest";
import { SWIPE_DISTANCE, swipeStep } from "./swipe";

describe("swipeStep", () => {
  it.each([
    // dx, dy, left-handed, step
    [-60, 0, false, 1],
    [60, 0, false, -1],
    [-60, 0, true, -1],
    [60, 0, true, 1],
    [-SWIPE_DISTANCE, 0, false, 1],
    [-(SWIPE_DISTANCE - 1), 0, false, 0],
    [0, 0, false, 0],
    // Mostly up and down is the page scrolling, not a swipe.
    [-60, 40, false, 0],
    [-80, 40, false, 1],
    [60, -200, true, 0],
  ] as const)("dx %d, dy %d, left-handed %s gives %d", (dx, dy, left, step) => {
    expect(swipeStep(dx, dy, left)).toBe(step);
  });
});
