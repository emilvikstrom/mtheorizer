import { expect, test } from "@playwright/test";

// A picture of the top of every tab, in light and dark and on a phone (X-21b). Only Chromium, which
// the baselines are rendered with; the other browsers run the smoke tests.
const TABS = [
  { name: "chords", hash: "#/C/major" },
  { name: "chords-guitar", hash: "#/G/major?on=guitar" },
  { name: "scales", hash: "#/D/scale/dorian" },
  { name: "circle", hash: "#/circle/C/major" },
  { name: "progressions", hash: "#/progression/C/pop" },
  { name: "identify", hash: "#/identify" },
  { name: "tonnetz", hash: "#/tonnetz/C/major" },
  // A fixed seed, so the question is the same every time.
  { name: "practice", hash: "#/quiz?seed=5" },
  { name: "settings", hash: "#/settings" },
];

const LOOKS = [
  { look: "light", colorScheme: "light", viewport: { width: 1280, height: 900 } },
  { look: "dark", colorScheme: "dark", viewport: { width: 1280, height: 900 } },
  { look: "phone", colorScheme: "light", viewport: { width: 375, height: 812 } },
] as const;

for (const { look, colorScheme, viewport } of LOOKS) {
  test.describe(look, () => {
    test.use({ colorScheme, viewport });

    for (const { name, hash } of TABS) {
      test(`${name} looks as before`, async ({ page, browserName }) => {
        test.skip(browserName !== "chromium", "Baselines are rendered with Chromium");
        await page.goto(`/${hash}`);
        await expect(page.getByRole("tablist", { name: "Views" })).toBeVisible();
        // Fonts and the first drawing settle before the picture.
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await expect(page).toHaveScreenshot(`${name}-${look}.png`);
      });
    }
  });
}

// The neck and the staff further down the page, as pictures of their own.
const PARTS = [
  { name: "neck", hash: "#/G/major?on=guitar", part: "figure.fretboard" },
  { name: "neck-banjo", hash: "#/C/major?on=banjo", part: "figure.fretboard" },
  { name: "staff", hash: "#/Eb/minor7", part: "section.notation" },
  { name: "grand-staff", hash: "#/C/scale/major?oct=3", part: "section.notation" },
];

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`parts, ${colorScheme}`, () => {
    test.use({ colorScheme });

    for (const { name, hash, part } of PARTS) {
      test(`${name} looks as before`, async ({ page, browserName }) => {
        test.skip(browserName !== "chromium", "Baselines are rendered with Chromium");
        await page.goto(`/${hash}`);
        const element = page.locator(part).first();
        await element.scrollIntoViewIfNeeded();
        await expect(element).toHaveScreenshot(`${name}-${colorScheme}.png`);
      });
    }
  });
}
