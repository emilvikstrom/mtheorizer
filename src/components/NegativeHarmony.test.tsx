import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { key, note } from "../theory";
import { NegativeHarmony } from "./NegativeHarmony";

const cMajor = key(note("C"), "major");

describe("NegativeHarmony", () => {
  it("is marked as experimental and one convention among several", () => {
    render(<NegativeHarmony value={cMajor} onOpenChord={() => {}} />);
    expect(screen.getByText("Experimental")).toBeInTheDocument();
    expect(screen.getByText(/conventions among several/)).toBeInTheDocument();
  });

  it("lists each diatonic triad of C major with its negative", () => {
    render(<NegativeHarmony value={cMajor} onOpenChord={() => {}} />);
    const items = within(screen.getByRole("list", { name: "Negative chords" })).getAllByRole(
      "listitem",
    );
    expect(items).toHaveLength(7);
    expect(items[0]).toHaveTextContent("C → Cm");
    expect(items[0]).toHaveTextContent("C–E–G → G–E♭–C");
    expect(items[4]).toHaveTextContent("G → Fm");
  });

  it("shows G7 becoming Fm6 with its other name when seventh chords are chosen", async () => {
    render(<NegativeHarmony value={cMajor} onOpenChord={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Seventh chords" }));
    const g7 = screen.getByText("G7").closest("li") as HTMLElement;
    expect(g7).toHaveTextContent("Fm6");
    expect(g7).toHaveTextContent("Also reads as Dm7♭5");
  });

  it("opens the negative chord in the chord view", async () => {
    const onOpenChord = vi.fn();
    render(<NegativeHarmony value={cMajor} onOpenChord={onOpenChord} />);
    await userEvent.click(screen.getByRole("button", { name: "Open Cm in Chords" }));
    expect(onOpenChord).toHaveBeenLastCalledWith(note("C"), "minor");
  });

  it("mirrors around the tonic and around each chord's root when that axis is chosen", async () => {
    render(<NegativeHarmony value={cMajor} onOpenChord={() => {}} />);
    const axes = within(screen.getByRole("group", { name: "Mirror axis" }));
    await userEvent.click(axes.getByRole("button", { name: "At the tonic" }));
    const list = () =>
      within(screen.getByRole("list", { name: "Negative chords" })).getAllByRole("listitem");
    expect(list()[0]).toHaveTextContent("C → Fm");
    expect(list()[4]).toHaveTextContent("G → B♭m");
    expect(screen.getByText(/fifth below \(F\)/)).toBeInTheDocument();
    await userEvent.click(axes.getByRole("button", { name: "Around each chord's root" }));
    expect(list()[4]).toHaveTextContent("G → Cm");
    expect(axes.getByRole("button", { name: "Around each chord's root" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("reports the axis when the link holds it", async () => {
    const onAxis = vi.fn();
    render(<NegativeHarmony value={cMajor} onOpenChord={() => {}} axis="root" onAxis={onAxis} />);
    expect(screen.getByRole("button", { name: "Around each chord's root" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(screen.getByRole("button", { name: "At the tonic" }));
    expect(onAxis).toHaveBeenLastCalledWith("tonic");
  });
});
