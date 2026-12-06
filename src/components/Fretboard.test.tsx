import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TUNINGS, chordFromSpec, chordHighlights, chordShapes, note, specOf } from "../theory";
import { Fretboard } from "./Fretboard";

const legend = { root: "Root", tone: "Chord tone" };

function renderEmpty(kind: "shape" | "position") {
  render(
    <Fretboard
      views={[]}
      kind={kind}
      tones={[]}
      name="C7♭5♭9"
      legend={legend}
      tuning={TUNINGS.standard}
      left={false}
    />,
  );
}

describe("Fretboard without views", () => {
  it("explains that no chord shape was found instead of an empty neck", () => {
    renderEmpty("shape");
    expect(screen.getByRole("status")).toHaveTextContent("No playable shape in this position");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("explains that no scale position was found", () => {
    renderEmpty("position");
    expect(screen.getByRole("status")).toHaveTextContent("No playable position found");
  });
});

describe("Fretboard swipes", () => {
  const shapes = chordShapes(chordHighlights(chordFromSpec(note("C"), specOf("major"))));
  const status = () => document.querySelector(".fretboard__status-count")?.textContent;
  const swipe = (dx: number, dy = 0, pointerType = "touch") => {
    const area = document.querySelector(".fretboard__swipe")!;
    fireEvent.pointerDown(area, { clientX: 200, clientY: 100, pointerType });
    fireEvent.pointerUp(area, { clientX: 200 + dx, clientY: 100 + dy, pointerType });
  };
  const renderNeck = (left: boolean) =>
    render(
      <Fretboard
        views={shapes}
        kind="shape"
        tones={chordHighlights(chordFromSpec(note("C"), specOf("major")))}
        name="C major"
        legend={legend}
        tuning={TUNINGS.standard}
        left={left}
      />,
    );

  it("steps along the neck with a sideways swipe, like the arrows", () => {
    expect(shapes.length).toBeGreaterThan(2);
    renderNeck(false);
    expect(status()).toBe(`Shape 1 of ${shapes.length}`);
    swipe(-80);
    expect(status()).toBe(`Shape 2 of ${shapes.length}`);
    swipe(80);
    expect(status()).toBe(`Shape 1 of ${shapes.length}`);
    // Past the first shape there is nowhere to go.
    swipe(80);
    expect(status()).toBe(`Shape 1 of ${shapes.length}`);
  });

  it("ignores scrolling, short movements and the mouse", () => {
    renderNeck(false);
    swipe(-60, 120);
    swipe(-20);
    swipe(-80, 0, "mouse");
    expect(status()).toBe(`Shape 1 of ${shapes.length}`);
  });

  it("goes on with a swipe to the right on a left-handed neck", () => {
    renderNeck(true);
    swipe(80);
    expect(status()).toBe(`Shape 2 of ${shapes.length}`);
    expect(screen.getByRole("button", { name: "Previous shape" })).toBeEnabled();
  });
});
