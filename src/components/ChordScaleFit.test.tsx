import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChordsThatFit, ScalesThatFit } from "./ChordScaleFit";
import { buildChord, chordFromSpec, formatNote, note, scaleOnPitchClass } from "../theory";
import { setLanguage } from "../i18n";

describe("ScalesThatFit", () => {
  it("lists the scales over C7, each starting on the root", () => {
    render(<ScalesThatFit chord={buildChord(note("C"), "dominant7")} onOpen={() => {}} />);
    expect(screen.getByRole("heading", { name: "Scales that fit" })).toBeInTheDocument();
    const buttons = screen.getAllByRole("button").map((b) => b.textContent);
    expect(buttons).toEqual(["C Mixolydian", "C Lydian dominant", "C Altered"]);
  });

  it("starts on the chord's own spelling of the root", () => {
    render(<ScalesThatFit chord={buildChord(note("B", -1), "minor7")} onOpen={() => {}} />);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "B♭ Dorian",
      "B♭ Natural minor (Aeolian)",
    ]);
  });

  it("opens the chosen scale", async () => {
    const onOpen = vi.fn();
    render(<ScalesThatFit chord={buildChord(note("G"), "dominant7")} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole("button", { name: "G Altered" }));
    expect(onOpen).toHaveBeenCalledWith("altered");
  });

  it("lists half–whole first over C7♭9 and says when each scale fits", () => {
    render(<ScalesThatFit chord={buildChord(note("C"), "dominant7Flat9")} onOpen={() => {}} />);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "C Diminished (half–whole)",
      "C Phrygian dominant",
      "C Altered",
    ]);
    expect(screen.getByText(/Phrygian dominant has the ♭13/)).toBeInTheDocument();
  });

  it("offers half–whole as well as altered over C7♯9", () => {
    render(<ScalesThatFit chord={buildChord(note("C"), "dominant7Sharp9")} onOpen={() => {}} />);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "C Altered",
      "C Diminished (half–whole)",
    ]);
    expect(screen.getByText(/natural 13/)).toBeInTheDocument();
  });

  it("gives the line on the scales over 7♭9 in Swedish", () => {
    setLanguage("sv");
    try {
      render(<ScalesThatFit chord={buildChord(note("C"), "dominant7Flat9")} onOpen={() => {}} />);
      expect(screen.getByText(/Frygisk dominant har ♭13/)).toBeInTheDocument();
    } finally {
      setLanguage("en");
    }
  });

  it("offers the whole–half diminished scale over C°7", () => {
    render(<ScalesThatFit chord={buildChord(note("C"), "diminished7")} onOpen={() => {}} />);
    const buttons = screen.getAllByRole("button").map((b) => b.textContent);
    expect(buttons).toEqual(["C Diminished (whole–half)"]);
  });

  it("renders nothing when no scale covers the chord", () => {
    // C E G♭ B♭ D F: the eleventh against the major third and flat fifth is in no scale.
    const chord = chordFromSpec(note("C"), { base: "major", qualities: ["7", "11", "flat5"] });
    const { container } = render(<ScalesThatFit chord={chord} onOpen={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("ChordsThatFit", () => {
  it("shows the triad and the seventh chord on every degree of C major", () => {
    render(<ChordsThatFit scale={scaleOnPitchClass(0, "major")} onOpen={() => {}} />);
    expect(screen.getByRole("heading", { name: "Chords that fit" })).toBeInTheDocument();
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(7);
    const cells = (row: HTMLElement) =>
      within(row)
        .getAllByRole("button")
        .map((b) => b.textContent);
    expect(cells(rows[0] as HTMLElement)).toEqual(["C", "Cmaj7"]);
    expect(cells(rows[4] as HTMLElement)).toEqual(["G", "G7"]);
    expect(cells(rows[6] as HTMLElement)).toEqual(["B°", "Bm7♭5"]);
  });

  it("opens a chord with the root spelled as the scale spells it", async () => {
    const onOpen = vi.fn();
    render(<ChordsThatFit scale={scaleOnPitchClass(3, "major")} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole("button", { name: "Fm7" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(formatNote(onOpen.mock.calls[0]?.[0])).toBe("F");
    expect(onOpen.mock.calls[0]?.[1]).toBe("minor7");
  });

  it("lists the chords on each note of a pentatonic scale, and says when none fits", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<ChordsThatFit scale={scaleOnPitchClass(0, "majorPentatonic")} onOpen={onOpen} />);
    const onC = screen.getByRole("list", { name: "Chords on C" });
    expect(
      within(onC)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["C", "Csus2", "C5", "C6", "Cadd9", "C6/9"]);
    expect(screen.getByText("No chord fits on E")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "A7sus4" }));
    expect(onOpen).toHaveBeenCalledWith(note("A"), "dominant7Sus4");
  });

  it("lists the chords of a blues scale on its blue note too", () => {
    render(<ChordsThatFit scale={scaleOnPitchClass(9, "minorBlues")} onOpen={() => {}} />);
    expect(screen.getAllByRole("row")).toHaveLength(7);
    expect(screen.getByRole("list", { name: "Chords on A" })).toBeInTheDocument();
  });
});
