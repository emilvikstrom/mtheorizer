import { expect, test } from "@playwright/test";

// A browser allows service workers only on https and localhost; the e2e container shares the app
// container's network, so the app is at http://localhost (see docker-compose.yml).
const TABS = [
  "Chords",
  "Scales",
  "Circle of fifths",
  "Progressions",
  "What chord is this?",
  "Tonnetz",
  "Practice",
  "Settings",
];

test("after one visit, every tab works without a network (X-20b)", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Going offline is checked in one engine");
  await page.goto("/");
  // Installed and active: the shell and the built files are in the cache.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "mtheorizer" })).toBeVisible();
  for (const name of TABS) {
    await page.getByRole("tab", { name }).click();
    const panel = page.getByRole("tabpanel", { name, exact: true });
    await expect(panel).toBeVisible();
    await expect(panel).not.toBeEmpty();
  }
  // A link straight to a view also opens offline.
  await page.goto("/#/Eb/minor7");
  await expect(
    page.getByRole("img", { name: /^Piano keyboard showing E♭ minor seventh/ }),
  ).toBeVisible();
});
