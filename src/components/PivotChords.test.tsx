import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { key, note } from "../theory";
import { PivotChords } from "./PivotChords";

const cMajor = key(note("C"), "major");

describe("PivotChords", () => {
  it("starts on the dominant key and lists C, Em, G and Am as pivots in C major → G major", () => {
    render(<PivotChords value={cMajor} onOpenChord={() => {}} />);
    expect(screen.getByRole("combobox", { name: /modulate to/i })).toHaveValue("G major");
    const list = screen.getByRole("list", { name: "Pivot chords, C major to G major" });
    const names = within(list)
      .getAllByRole("button")
      .map((b) => b.textContent);
    expect(names).toEqual(["I → IV C", "iii → vi Em", "V → I G", "vi → ii Am"]);
  });

  it("shows a route with keys in between when the target is far away", async () => {
    render(<PivotChords value={cMajor} onOpenChord={() => {}} />);
    await userEvent.selectOptions(screen.getByRole("combobox"), "A major");
    expect(screen.getByText(/3 steps apart/)).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Route between the keys" })).toBeInTheDocument();
    expect(screen.getAllByRole("list", { name: /^Pivot chords/ })).toHaveLength(3);
  });

  it("says when the keys have no chord in common", async () => {
    render(<PivotChords value={cMajor} onOpenChord={() => {}} />);
    await userEvent.selectOptions(screen.getByRole("combobox"), "C major");
    expect(screen.getByText(/Pick a different key/)).toBeInTheDocument();
  });

  it("lists the seventh chords in common beside the triads, and opens one", async () => {
    const onOpenChord = vi.fn();
    render(<PivotChords value={cMajor} onOpenChord={onOpenChord} />);
    const list = screen.getByRole("list", { name: "Pivot seventh chords, C major to G major" });
    expect(
      within(list)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Imaj7 → IVmaj7 Cmaj7", "iii7 → vi7 Em7", "vi7 → ii7 Am7"]);
    await userEvent.click(within(list).getByRole("button", { name: /open Em7 in Chords/ }));
    expect(onOpenChord).toHaveBeenCalledWith(note("E"), "minor7");
  });

  it("sends a triad or a seventh chord to the builder, in the key the step leaves", async () => {
    const onBuild = vi.fn();
    render(<PivotChords value={cMajor} onOpenChord={() => {}} onBuild={onBuild} />);
    const add = (name: string) =>
      userEvent.click(
        screen.getByRole("button", {
          name: `+ Builder: add ${name} to the progression in C major`,
        }),
      );
    await add("Am");
    expect(onBuild).toHaveBeenLastCalledWith(cMajor, { degree: 6, size: "triad" });
    await add("Am7");
    expect(onBuild).toHaveBeenLastCalledWith(cMajor, { degree: 6, size: "seventh" });
  });

  it("opens a pivot chord in the chord view", async () => {
    const onOpenChord = vi.fn();
    render(<PivotChords value={cMajor} onOpenChord={onOpenChord} />);
    await userEvent.click(screen.getByRole("button", { name: /open Am in Chords/ }));
    expect(onOpenChord).toHaveBeenCalledWith(note("A"), "minor");
  });
});
