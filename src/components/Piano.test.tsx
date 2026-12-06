import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { buildChord, chordOnKeyboard, note } from "../theory";
import { Piano } from "./Piano";

describe("Piano root mark", () => {
  it.each([
    ["C", note("C")],
    ["F♯", note("F", 1)],
    ["B♭", note("B", -1)],
  ] as const)("marks the root key of %s major with a diamond, not only in colour", (name, root) => {
    const tones = chordOnKeyboard(buildChord(root, "major"));
    const { container } = render(
      <Piano tones={tones} name={`${name} major`} legend={{ root: "Root", tone: "Tone" }} />,
    );
    const marked = [...container.querySelectorAll(".key__root-mark")].map((mark) =>
      Number(mark.closest("[data-midi]")?.getAttribute("data-midi")),
    );
    expect(marked).toEqual(tones.filter((t) => t.isRoot).map((t) => t.midi));
    expect(marked).toHaveLength(1);
  });
});
