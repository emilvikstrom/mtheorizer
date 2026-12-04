import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PROGRESSIONS, note, progressionChords, progressionTonalityOn } from "../theory";
import { NegativeProgression } from "./NegativeProgression";

const t = progressionTonalityOn(PROGRESSIONS.twoFiveOne, note("C"));
const chords = progressionChords(PROGRESSIONS.twoFiveOne, t);

describe("NegativeProgression", () => {
  it("is off until the progression is mirrored", async () => {
    const onChange = vi.fn();
    render(
      <NegativeProgression
        tonic={t.tonic}
        name="C major"
        chords={chords}
        value={undefined}
        onChange={onChange}
        onOpenChord={() => {}}
      />,
    );
    expect(screen.queryByRole("list", { name: "Mirrored chords" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Mirror the progression" }));
    expect(onChange).toHaveBeenLastCalledWith("fifth");
  });

  it("mirrors each chord, with the voice leading of the mirror", () => {
    render(
      <NegativeProgression
        tonic={t.tonic}
        name="C major"
        chords={chords}
        value="fifth"
        onChange={() => {}}
        onOpenChord={() => {}}
      />,
    );
    const items = within(screen.getByRole("list", { name: "Mirrored chords" })).getAllByRole(
      "listitem",
    );
    expect(items.map((li) => li.querySelector("strong")?.textContent)).toEqual([
      "B♭6",
      "Fm6",
      "A♭maj7",
    ]);
    expect(items[1]).toHaveTextContent("G7 → Fm6");
    const steps = within(
      screen.getByRole("list", { name: "Voice leading between the chords" }),
    ).getAllByRole("listitem");
    expect(steps).toHaveLength(2);
    expect(steps[0]).toHaveTextContent("B♭6 → Fm6");
  });

  it("changes the axis and opens a mirrored chord", async () => {
    const onChange = vi.fn();
    const onOpenChord = vi.fn();
    render(
      <NegativeProgression
        tonic={t.tonic}
        name="C major"
        chords={chords}
        value="root"
        onChange={onChange}
        onOpenChord={onOpenChord}
      />,
    );
    // G7 mirrored around G: G–E♭–C–A = Cm6.
    expect(screen.getByText("Cm6")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "At the tonic" }));
    expect(onChange).toHaveBeenLastCalledWith("tonic");
    await userEvent.click(screen.getByRole("button", { name: "Open Cm6 in Chords" }));
    expect(onOpenChord).toHaveBeenLastCalledWith(note("C"), "minor6");
  });
});
