import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "../i18n";
import { type Key, key, note } from "../theory";
import { CircleOfFifthsView } from "./CircleOfFifthsView";
import { ModeMap } from "./ModeMap";

afterEach(() => {
  window.location.hash = "";
  setLanguage("en");
});

// The circle view has other tables too, so look inside the mode map's own scroll region.
const table = () => within(screen.getByRole("region", { name: /Mode map/ })).getByRole("table");
const cell = (name: RegExp) => within(table()).getByRole("link", { name });
const columnHeaders = () =>
  within(table())
    .getAllByRole("columnheader")
    .map((h) => h.textContent);
const currentColumn = () =>
  within(table())
    .getAllByRole("columnheader")
    .filter((h) => h.getAttribute("aria-current") === "true")
    .map((h) => h.textContent);
/** The cells of the column headed `heading`, top to bottom. */
const column = (heading: string) => {
  const index = columnHeaders().indexOf(heading);
  return within(table())
    .getAllByRole("row")
    .slice(1)
    .map((row) => row.querySelectorAll("td")[index - 1]?.textContent);
};

function Harness() {
  const [selected, setSelected] = useState<Key>(key(note("C"), "major"));
  return <CircleOfFifthsView value={selected} onChange={setSelected} onOpenChord={vi.fn()} />;
}

describe("ModeMap", () => {
  it("has a column per major key, flats to sharps, and a row per step of the scale", () => {
    render(<ModeMap selected={key(note("C"), "major")} />);
    expect(within(table()).getAllByRole("row")).toHaveLength(8);
    expect(
      within(table())
        .getAllByRole("rowheader")
        .map((h) => h.textContent),
    ).toEqual([
      "1 Major (Ionian)",
      "2 Dorian",
      "3 Phrygian",
      "4 Lydian",
      "5 Mixolydian",
      "6 Natural minor (Aeolian)",
      "7 Locrian",
    ]);
    expect(columnHeaders()).toEqual([
      "Mode",
      "D♭ 5♭",
      "A♭ 4♭",
      "E♭ 3♭",
      "B♭ 2♭",
      "F 1♭",
      "C 0",
      "G 1♯",
      "D 2♯",
      "A 3♯",
      "E 4♯",
      "B 5♯",
      "F♯ 6♯",
    ]);
    expect(within(table()).getAllByRole("link")).toHaveLength(84);
  });

  it("lists a major key's modes down its column, its relative minor on step 6", () => {
    render(<ModeMap selected={key(note("C"), "major")} />);
    expect(column("F 1♭")).toEqual(["F", "G", "A", "B♭", "C", "D", "E"]);
    expect(column("C 0")).toEqual(["C", "D", "E", "F", "G", "A", "B"]);
    expect(column("F♯ 6♯")).toEqual(["F♯", "G♯", "A♯", "B", "C♯", "D♯", "E♯"]);
  });

  it("describes each cell in words for a screen reader", () => {
    render(<ModeMap selected={key(note("C"), "major")} />);
    expect(cell(/^D natural minor, step 6 of F major/)).toHaveAccessibleName(
      "D natural minor, step 6 of F major, 1 flat. Open scale",
    );
    expect(cell(/^F lydian,/)).toHaveAccessibleName(
      "F lydian, step 4 of C major, no sharps or flats. Open scale",
    );
    expect(cell(/^B♭ dorian,/)).toHaveAccessibleName(
      "B♭ dorian, step 2 of A♭ major, 4 flats. Open scale",
    );
  });

  it("links every cell to its scale", () => {
    render(<ModeMap selected={key(note("C"), "major")} />);
    expect(cell(/^G dorian, step 2 of F major/)).toHaveAttribute("href", "#/G/scale/dorian");
    expect(cell(/^E♯ locrian,/)).toHaveAttribute("href", "#/Es/scale/locrian");
    expect(cell(/^C natural minor,/)).toHaveAttribute("href", "#/C/scale/naturalMinor");
    const hrefs = within(table())
      .getAllByRole("link")
      .map((a) => a.getAttribute("href"));
    expect(new Set(hrefs).size).toBe(84);
  });

  it("opens the scale in the scale tab when a cell is clicked", async () => {
    const user = userEvent.setup();
    render(<ModeMap selected={key(note("C"), "major")} />);
    await user.click(cell(/^C lydian,/));
    expect(window.location.hash).toBe("#/C/scale/lydian");
  });

  it("marks the selected key's column, with text and not only colour", () => {
    const { rerender } = render(<ModeMap selected={key(note("C"), "major")} />);
    expect(currentColumn()).toEqual(["C 0"]);

    rerender(<ModeMap selected={key(note("D"), "minor")} />);
    expect(currentColumn()).toEqual(["F 1♭"]);

    rerender(<ModeMap selected={key(note("D", -1), "major")} />);
    expect(currentColumn()).toEqual(["D♭ 5♭"]);
  });

  it("spells the selected key's column as that key does", () => {
    const { rerender } = render(<ModeMap selected={key(note("G", -1), "major")} />);
    expect(currentColumn()).toEqual(["G♭ 6♭"]);
    expect(column("G♭ 6♭")).toEqual(["G♭", "A♭", "B♭", "C♭", "D♭", "E♭", "F"]);

    rerender(<ModeMap selected={key(note("A", 1), "minor")} />);
    expect(currentColumn()).toEqual(["C♯ 7♯"]);
    expect(columnHeaders()).not.toContain("D♭ 5♭");
  });

  it("fills the selected key's own cell: step 1 for a major key, step 6 for a minor key", () => {
    const current = () =>
      within(table())
        .getAllByRole("link")
        .filter((a) => a.getAttribute("aria-current") === "true");
    const { rerender } = render(<ModeMap selected={key(note("F"), "major")} />);
    expect(current()).toEqual([cell(/^F major,/)]);
    expect(cell(/^F major,/)).toHaveAccessibleName(
      "F major, step 1 of F major, 1 flat, the selected key. Open scale",
    );

    rerender(<ModeMap selected={key(note("D"), "minor")} />);
    expect(current()).toEqual([cell(/^D natural minor,/)]);
    expect(cell(/^D natural minor,/)).toHaveAccessibleName(
      "D natural minor, step 6 of F major, 1 flat, the selected key. Open scale",
    );
  });

  it("sits under the circle and follows the selected key", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByRole("heading", { name: "Modes on the circle" })).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "E♭ major" }));
    expect(currentColumn()).toEqual(["E♭ 3♭"]);
  });

  it("has a scroll region that the keyboard can reach", () => {
    render(<ModeMap selected={key(note("C"), "major")} />);
    expect(screen.getByRole("region", { name: /Mode map/ })).toHaveAttribute("tabindex", "0");
  });

  it("is in Swedish with lang=sv", () => {
    setLanguage("sv");
    render(<ModeMap selected={key(note("D"), "minor")} />);
    expect(screen.getByRole("heading", { name: "Modus på cirkeln" })).toBeInTheDocument();
    const region = screen.getByRole("region", { name: /Moduskarta/ });
    expect(within(region).getByRole("link", { current: true })).toHaveAccessibleName(
      "D naturlig moll, steg 6 i F-dur, 1 b, den valda tonarten. Öppna skalan",
    );
    expect(
      within(region)
        .getAllByRole("rowheader")
        .map((h) => h.textContent),
    ).toEqual([
      "1 Dur (Jonisk)",
      "2 Dorisk",
      "3 Frygisk",
      "4 Lydisk",
      "5 Mixolydisk",
      "6 Naturlig moll (Eolisk)",
      "7 Lokrisk",
    ]);
  });
});
