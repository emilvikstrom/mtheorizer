import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { type Key, type Transformation, note } from "../theory";
import { Tonnetz } from "./Tonnetz";

const audio = vi.hoisted(() => ({ play: vi.fn(() => 0), stop: vi.fn() }));
vi.mock("../audio/playback", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../audio/playback")>()),
  audioSupported: () => true,
  playNotes: audio.play,
  stopPlayback: audio.stop,
}));

beforeEach(() => {
  audio.play.mockClear();
});

const cMajor = { root: note("C"), mode: "major" } as const;

describe("Tonnetz", () => {
  it("shows the selected triad and its notes", () => {
    render(<Tonnetz triad={cMajor} onChange={() => {}} onOpenChord={() => {}} />);
    expect(screen.getByText("C major")).toBeInTheDocument();
    expect(screen.getByText(/C E G/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Tonnetz around C major" })).toBeInTheDocument();
  });

  it("offers P, L and R as buttons that name the neighbouring triads", () => {
    render(<Tonnetz triad={cMajor} onChange={() => {}} onOpenChord={() => {}} />);
    expect(screen.getByRole("button", { name: /P, parallel: C minor$/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /L, leading tone: E minor$/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /R, relative: A minor$/ })).toBeInTheDocument();
  });

  it("moves to a neighbour on a click and on the keyboard", async () => {
    const onChange = vi.fn();
    render(<Tonnetz triad={cMajor} onChange={onChange} onOpenChord={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: / L, leading tone/ }));
    expect(onChange).toHaveBeenLastCalledWith({ root: note("E"), mode: "minor" });
    screen.getByRole("button", { name: / R, relative/ }).focus();
    await userEvent.keyboard("{Enter}");
    expect(onChange).toHaveBeenLastCalledWith({ root: note("A"), mode: "minor" });
  });

  it("names the neighbours of a minor triad, spelled the simple way", () => {
    render(
      <Tonnetz
        triad={{ root: note("A", -1), mode: "minor" }}
        onChange={() => {}}
        onOpenChord={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: /L, leading tone: E major$/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /R, relative: B major$/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /P, parallel: A♭ major$/ })).toBeInTheDocument();
  });

  it("opens the triad as a chord", async () => {
    const onOpenChord = vi.fn();
    render(
      <Tonnetz
        triad={{ root: note("E"), mode: "minor" }}
        onChange={() => {}}
        onOpenChord={onOpenChord}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open Em as a chord" }));
    expect(onOpenChord).toHaveBeenCalledWith(note("E"), "minor");
  });

  it("plays the chord you move to when asked, and stays quiet otherwise", async () => {
    render(<Tonnetz triad={cMajor} onChange={() => {}} onOpenChord={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: / P, parallel/ }));
    expect(audio.play).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("checkbox", { name: /play each chord/i }));
    await userEvent.click(screen.getByRole("button", { name: / P, parallel/ }));
    expect(audio.play).toHaveBeenCalledTimes(1);
    const plan = audio.play.mock.calls[0] as unknown as [{ midi: number }[]];
    // C minor: C, E♭, G.
    expect(plan[0].map((n) => n.midi % 12).sort((a, b) => a - b)).toEqual([0, 3, 7]);
  });

  it("labels the corners of the grid with spelled notes", () => {
    const { container } = render(
      <Tonnetz
        triad={{ root: note("E", -1), mode: "major" }}
        onChange={() => {}}
        onOpenChord={() => {}}
      />,
    );
    const labels = Array.from(container.querySelectorAll(".tonnetz__note text")).map(
      (el) => el.textContent,
    );
    // E♭ at the middle, B♭ a fifth to its right, G a major third up and to the right.
    expect(labels).toContain("E♭");
    expect(labels).toContain("B♭");
    expect(labels).toContain("G");
    expect(labels).not.toContain("D♯");
  });

  it("shows the triad on the piano", () => {
    render(<Tonnetz triad={cMajor} onChange={() => {}} onOpenChord={() => {}} />);
    expect(
      screen.getByRole("img", { name: "Piano keyboard showing C major: C, E, G" }),
    ).toBeInTheDocument();
  });

  function WithChain({ onOpenChord = () => {} }: { onOpenChord?: () => void }) {
    const [chain, setChain] = useState<readonly Transformation[]>([]);
    const [area, setArea] = useState<Key | undefined>(undefined);
    return (
      <Tonnetz
        triad={cMajor}
        chain={chain}
        area={area}
        onChange={() => {}}
        onChain={setChain}
        onArea={setArea}
        onOpenChord={onOpenChord}
      />
    );
  }
  const chords = () =>
    within(screen.getByRole("list", { name: "Chords of the chain" }))
      .getAllByRole("button")
      .map((b) => b.textContent);

  it("shows the PL cycle as chords with voice leading, and plays it", async () => {
    const { container } = render(<WithChain />);
    expect(screen.queryByRole("list", { name: "Chords of the chain" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "PL cycle (6 moves)" }));
    expect(chords()).toEqual(["C", "Cm", "A♭", "G♯m", "E", "Em", "C"]);
    expect(screen.getByText(/After 6 moves the chain is back/)).toBeInTheDocument();
    // Every move changes one tone by one semitone.
    const leading = screen.getByRole("list", { name: "Voice leading between the chords" });
    expect(
      within(leading).getAllByText(/· 1 semitone in total$/, { selector: "span" }),
    ).toHaveLength(6);
    // The triangles that are drawn say which step they are; the first is C.
    expect(
      container.querySelector(".tonnetz__triangle--selected .tonnetz__step"),
    ).toHaveTextContent(/^1/);
    await userEvent.click(screen.getByRole("button", { name: "Play chain: from C major" }));
    expect(audio.play).toHaveBeenCalledTimes(1);
    const plan = audio.play.mock.calls[0] as unknown as [{ midi: number }[]];
    expect(plan[0]).toHaveLength(7 * 3);
  });

  it("plays a long cycle as loud as a short one", async () => {
    render(<WithChain />);
    const voices = async (cycle: string) => {
      audio.play.mockClear();
      await userEvent.click(screen.getByRole("button", { name: cycle }));
      await userEvent.click(screen.getByRole("button", { name: "Play chain: from C major" }));
      const [plan, , count] = audio.play.mock.calls[0] as unknown as [unknown[], unknown, number];
      return { tones: plan.length, count };
    };
    expect(await voices("PL cycle (6 moves)")).toEqual({ tones: 7 * 3, count: 3 });
    // Three tones sound at a time, however many chords the chain has.
    expect(await voices("LR cycle (24 moves)")).toEqual({ tones: 25 * 3, count: 3 });
  });

  it("builds a chain move by move, undoes and clears it", async () => {
    render(<WithChain />);
    expect(screen.getByRole("button", { name: "Undo last move" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Add L to the chain" }));
    await userEvent.click(screen.getByRole("button", { name: "Add R to the chain" }));
    expect(chords()).toEqual(["C", "Em", "G"]);
    await userEvent.click(screen.getByRole("button", { name: "Undo last move" }));
    expect(chords()).toEqual(["C", "Em"]);
    await userEvent.click(screen.getByRole("button", { name: "Clear chain" }));
    expect(screen.queryByRole("list", { name: "Chords of the chain" })).not.toBeInTheDocument();
  });

  it("marks the chords of a key, and its diminished triad as a line", async () => {
    const { container } = render(<WithChain />);
    const marked = () =>
      new Set(
        [...container.querySelectorAll<SVGElement>(".tonnetz__area-edge")].map(
          (el) => el.dataset.chord,
        ),
      );
    expect(marked().size).toBe(0);
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Mark the chords of a key" }),
      "G major",
    );
    // The grid repeats: E𝄫 in the corner is D on the same keys.
    expect(marked()).toEqual(new Set(["G", "Am", "Bm", "C", "D", "Em", "E𝄫"]));
    expect(screen.getByText(/The seventh, F♯°, is not a triangle/)).toBeInTheDocument();
    expect(container.querySelectorAll(".tonnetz__line").length).toBeGreaterThan(0);
  });
});
