import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it } from "vitest";
import { App } from "./App";

/**
 * Every view, with axe's WCAG 2.x A and AA rules. jsdom does not lay out or paint, so colour
 * contrast is measured in Playwright (e2e) instead.
 */
const VIEWS = [
  "#/C/major",
  "#/Eb/minor7?on=guitar",
  "#/C/major?on=banjo&show=intervals",
  "#/C/major/compare/G/major",
  "#/C/scale/major",
  "#/D/scale/dorian?on=guitar",
  "#/circle/C/major",
  "#/circle/A/minor?topic=borrowed",
  "#/circle/C/major?topic=dominants",
  "#/circle/G/major?topic=nearby",
  "#/circle/C/major?topic=mirror",
  "#/progression/C/pop",
  "#/build/C/major?c=1,5,6,4",
  "#/identify",
  "#/tonnetz/C/major",
  "#/quiz?seed=5",
  "#/quiz/spelling?seed=7",
  "#/quiz/listening?seed=7",
  "#/settings",
];

async function violations() {
  const result = await axe.run(document.body, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] },
    rules: { "color-contrast": { enabled: false } },
  });
  return result.violations.map(
    (v) =>
      `${v.id}: ${v.help}\n${v.nodes
        .slice(0, 3)
        .map((n) => `  ${n.target.join(" ")}`)
        .join("\n")}`,
  );
}

describe("accessibility of every view", () => {
  it.each(VIEWS)("%s has no axe violations", async (hash) => {
    window.history.replaceState(null, "", `/${hash}`);
    render(<App />);
    await screen.findByRole("tablist", { name: "Views" });
    // Open every disclosure, so that what it hides is checked too.
    for (const details of document.querySelectorAll("details")) details.open = true;
    expect(await violations()).toEqual([]);
  });
});

describe("the circle of modes", () => {
  it("has no axe violations, with a key and with a mode picked", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/#/circle/C/major");
    render(<App />);
    await user.click(await screen.findByRole("button", { name: "Modes" }));
    expect(await violations()).toEqual([]);
    await user.click(screen.getByRole("radio", { name: "D dorian" }));
    expect(await violations()).toEqual([]);
  });
});

describe("the accessibility check itself", () => {
  it("finds a problem when there is one", async () => {
    render(
      <main>
        <h1>Test</h1>
        <img src="x.png" />
        <button type="button" />
      </main>,
    );
    const found = await violations();
    expect(found.map((v) => v.split(":")[0])).toEqual(
      expect.arrayContaining(["image-alt", "button-name"]),
    );
  });
});
