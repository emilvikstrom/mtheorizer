import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";

// Every view, checked in a real browser, where axe can measure colour contrast (X-14).
const VIEWS = [
  "/#/C/major",
  "/#/Eb/minor7?on=guitar",
  "/#/C/major/compare/G/major",
  "/#/C/scale/major",
  "/#/D/scale/dorian?on=guitar",
  "/#/circle/C/major",
  "/#/circle/A/minor?topic=borrowed",
  "/#/circle/C/major?topic=dominants",
  "/#/circle/G/major?topic=nearby",
  "/#/circle/C/major?topic=mirror",
  "/#/progression/C/pop",
  "/#/build/C/major?c=1,5,6,4",
  "/#/identify",
  "/#/tonnetz/C/major",
  "/#/quiz?seed=5",
  "/#/quiz/spelling?seed=7",
  "/#/quiz/listening?seed=7",
  "/#/settings",
];

async function axeViolations(page: Page) {
  await page.evaluate(() => {
    for (const details of document.querySelectorAll("details")) details.open = true;
  });
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return violations.map(
    (v) =>
      `${v.id}: ${v.help}\n${v.nodes
        .map((n) => `  ${n.target.join(" ")}: ${n.html.slice(0, 160)}`)
        .join("\n")}`,
  );
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    for (const view of VIEWS) {
      test(`${view} has no WCAG AA violations`, async ({ page }) => {
        await page.goto(view);
        await expect(page.getByRole("tablist", { name: "Views" })).toBeVisible();
        expect(await axeViolations(page)).toEqual([]);
      });
    }
  });
}

/**
 * Tabs through a view and lists the controls that show no mark when focused: no outline, no
 * box shadow, and no change to their own or their children's look.
 */
async function unmarkedFocus(page: Page, stops: number) {
  const unmarked: string[] = [];
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  for (let i = 0; i < stops; i++) {
    await page.keyboard.press("Tab");
    const result = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const look = (node: Element) => {
        const s = getComputedStyle(node);
        return [
          s.outlineStyle,
          s.outlineWidth,
          s.boxShadow,
          s.backgroundColor,
          s.stroke,
          s.strokeWidth,
          s.fill,
          s.borderColor,
        ].join("|");
      };
      const looks = (root: Element) => [root, ...root.querySelectorAll("*")].map(look).join(";");
      const focused = looks(el);
      const s = getComputedStyle(el);
      const outline = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0;
      // Compare with how it looks unfocused.
      (el as HTMLElement).blur();
      const plain = looks(el);
      (el as HTMLElement).focus({ preventScroll: true });
      const name =
        el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 30) ?? el.tagName;
      return { ok: outline || focused !== plain, what: `${el.tagName.toLowerCase()} "${name}"` };
    });
    if (result === null) break;
    if (!result.ok) unmarked.push(result.what);
  }
  return [...new Set(unmarked)];
}

test.describe("keyboard focus", () => {
  for (const view of VIEWS) {
    test(`${view}: every control shows where the focus is`, async ({ page }) => {
      // Eighty key presses, each followed by a look at the styles, take a while in Firefox.
      test.setTimeout(120_000);
      await page.goto(view);
      await expect(page.getByRole("tablist", { name: "Views" })).toBeVisible();
      expect(await unmarkedFocus(page, 80)).toEqual([]);
    });
  }
});
