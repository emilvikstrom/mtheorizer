import { type Page, expect, test } from "@playwright/test";

// A phone held both ways (X-15). `hasTouch` makes `(pointer: coarse)` match, as on a real phone.
const ORIENTATIONS = [
  { name: "portrait", viewport: { width: 375, height: 812 } },
  { name: "landscape", viewport: { width: 812, height: 375 } },
];

const VIEWS = [
  "/#/C/major?on=guitar",
  "/#/C/scale/major?on=guitar",
  "/#/C/major/compare/G/major",
  "/#/circle/C/major",
  "/#/progression/C/pop",
  "/#/identify",
  "/#/tonnetz",
  "/#/quiz",
  "/#/settings",
];

/** Targets smaller than 44 × 44 px, leaving out the keys and fret cells, which are a grid. */
function smallTargets(page: Page) {
  return page.evaluate(() => {
    for (const details of document.querySelectorAll("details")) details.open = true;
    const targets = document.querySelectorAll(
      "button, a, select, input:not([type=radio]):not([type=checkbox]), label:has(input), summary",
    );
    return [...targets].flatMap((el) => {
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return [];
      if (el.closest(".piano, .fret-picker, .staff, .spelling__hint, .quiz__score")) return [];
      if (box.width >= 43.5 && box.height >= 43.5) return [];
      const what = `${el.tagName.toLowerCase()} "${el.textContent?.trim().slice(0, 20)}"`;
      return [`${what} ${Math.round(box.width)}×${Math.round(box.height)}`];
    });
  });
}

for (const { name, viewport } of ORIENTATIONS) {
  test.describe(`a phone in ${name}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test("no view scrolls sideways and every target is at least 44 px", async ({ page }) => {
      for (const view of VIEWS) {
        await page.goto(view);
        await expect(page.getByRole("tabpanel").first()).not.toBeEmpty();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${view} is wider than the screen`).toBeLessThanOrEqual(0);
        expect(await smallTargets(page), view).toEqual([]);
      }
    });

    test("the play buttons stay at the bottom of the screen", async ({ page }) => {
      await page.goto("/#/C/major?on=guitar");
      const play = page.getByRole("button", { name: "Play chord: C major, together" });
      await expect(play).toBeInViewport();
      const bar = await page.locator(".play--dock").boundingBox();
      expect(bar && Math.round(bar.y + bar.height)).toBe(viewport.height);
    });
  });
}

test.describe("swiping the neck", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test("a sideways swipe steps to the next shape", async ({ page }) => {
    await page.goto("/#/C/major?on=guitar");
    const neck = page.locator(".fretboard__swipe");
    await neck.scrollIntoViewIfNeeded();
    await expect(page.locator(".fretboard__status-count")).toHaveText(/^Shape 1 of/);
    const box = (await neck.boundingBox())!;
    const y = box.y + box.height / 2;
    // A touch swipe from right to left, sent as the pointer events a finger gives.
    await neck.dispatchEvent("pointerdown", {
      pointerType: "touch",
      clientX: box.x + 250,
      clientY: y,
    });
    await neck.dispatchEvent("pointerup", {
      pointerType: "touch",
      clientX: box.x + 120,
      clientY: y,
    });
    await expect(page.locator(".fretboard__status-count")).toHaveText(/^Shape 2 of/);
  });
});
