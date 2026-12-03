import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { identifyChords, key, note } from "../theory";
import { SameKeys } from "./SameKeys";
import { SymmetryCircle } from "./SymmetryCircle";

const cMajor = key(note("C"), "major");

describe("SymmetryCircle", () => {
  it("groups the diminished sevenths in three squares and opens one", async () => {
    const onOpenChord = vi.fn();
    const { container } = render(<SymmetryCircle selected={cMajor} onOpenChord={onOpenChord} />);
    const groups = within(
      screen.getByRole("list", { name: "Diminished sevenths in groups" }),
    ).getAllByRole("listitem");
    expect(groups).toHaveLength(3);
    expect(groups[0]).toHaveTextContent("Group 1 (has C)");
    expect(groups[0]).toHaveTextContent("C°7D♯°7F♯°7A°7");
    const shapes = [...container.querySelectorAll("polygon")];
    expect(shapes.map((s) => s.getAttribute("points")?.split(" ").length)).toEqual([4, 4, 4]);
    expect(shapes.map((s) => s.dataset.selected)).toEqual(["true", undefined, undefined]);

    await userEvent.click(screen.getByRole("button", { name: "Open A°7 in Chords" }));
    expect(onOpenChord).toHaveBeenCalledWith(note("A"), "diminished7");
  });

  it("groups the augmented triads in four triangles", async () => {
    const { container } = render(<SymmetryCircle selected={cMajor} onOpenChord={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Augmented triads" }));
    const shapes = [...container.querySelectorAll("polygon")];
    expect(shapes.map((s) => s.getAttribute("points")?.split(" ").length)).toEqual([3, 3, 3, 3]);
    expect(screen.getByRole("img", { name: /group 1: C\+, E\+, A♭\+; group 2/ })).toBeVisible();
  });
});

describe("SameKeys", () => {
  it("names the keys of C°7 after all four roots", async () => {
    const onOpen = vi.fn();
    render(<SameKeys matches={identifyChords([0, 3, 6, 9], { bass: 0 })} onOpen={onOpen} />);
    expect(
      screen.getByText(/^C°7 = D♯°7 = F♯°7 = A°7: the same 4 keys have 4 names/),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "A°7 (A–C–E♭–G♭)" }));
    expect(onOpen.mock.calls[0]?.[0].chord.symbol).toBe("A°7");
  });

  it("gives C7♭5 two names, not one for each key", () => {
    render(<SameKeys matches={identifyChords([0, 4, 6, 10], { bass: 0 })} onOpen={() => {}} />);
    expect(screen.getByText(/C7♭5 = .*: the same 4 keys have 2 names/)).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(2);
  });

  it("says nothing about a major triad", () => {
    const { container } = render(
      <SameKeys matches={identifyChords([0, 4, 7], { bass: 0 })} onOpen={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
