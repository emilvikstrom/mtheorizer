import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearSounding, trackSounding } from "../audio/sounding";
import { type BuilderChord, note, tonality } from "../theory";
import { ProgressionBuilder } from "./ProgressionBuilder";
import { ProgressionView } from "./ProgressionView";
import { pairPhase } from "./usePlayChain";

// The sound is faked, but the tones are tracked as the real playback tracks them (50 ms ahead).
const audio = vi.hoisted(() => ({
  play: vi.fn<(plan: readonly { midi: number; start: number; duration: number }[]) => number>(),
  stop: vi.fn(),
}));
vi.mock("../audio/playback", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../audio/playback")>()),
  audioSupported: () => true,
  playNotes: audio.play,
  stopPlayback: audio.stop,
}));

beforeEach(() => {
  vi.useFakeTimers();
  audio.play.mockImplementation((plan) => {
    trackSounding(plan, 0.05);
    return Math.max(...plan.map((n) => n.start + n.duration));
  });
  audio.stop.mockImplementation(() => clearSounding());
});

afterEach(() => {
  clearSounding();
  vi.useRealTimers();
  audio.play.mockReset();
  audio.stop.mockReset();
});

const advance = (seconds: number) =>
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });

/** Which pairs and keyboards are lit inside `root`: "0 from", "1 to" … */
const lit = (root: Element) =>
  [...root.querySelectorAll(".voice-piano")].flatMap((figure, i) =>
    ["from", "to"].flatMap((row) =>
      figure.querySelector(`[data-row="${row}"] [data-sounding="true"]`) ? [`${i} ${row}`] : [],
    ),
  );

const c = tonality(note("C"), "major");
const triad = (degree: number): BuilderChord => ({ degree, size: "triad" });

const builder = (steps: readonly BuilderChord[]) => (
  <ProgressionBuilder
    value={c}
    steps={steps}
    onChange={() => {}}
    onOpenChord={() => {}}
    onBack={() => {}}
  />
);

describe("pairPhase", () => {
  it("lights exactly one pair for every chord of a progression", () => {
    for (let chords = 2; chords <= 16; chords++) {
      for (let index = 0; index < chords; index++) {
        const pairs = Array.from({ length: chords - 1 }, (_, i) => pairPhase(index, i));
        expect(pairs.filter(Boolean)).toHaveLength(1);
      }
    }
    expect(pairPhase(undefined, 0)).toBeUndefined();
  });
});

describe("a progression through the voice-leading pianos", () => {
  const list = () => screen.getByRole("list", { name: "Voice leading between the chords" });

  it("lights one pair at a time, in order, and then goes dark", () => {
    render(builder([triad(1), triad(4), triad(5)]));
    fireEvent.click(screen.getByRole("button", { name: "Smooth voicing" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "Play progression: yours, in C major with smooth voicing",
      }),
    );
    advance(0.1);
    expect(lit(list())).toEqual(["0 from"]);
    advance(1.4);
    expect(lit(list())).toEqual(["0 to"]);
    advance(1.2);
    expect(lit(list())).toEqual(["1 to"]);
    expect(list().querySelectorAll('[data-playing="true"]')).toHaveLength(1);
    advance(4);
    expect(lit(list())).toEqual([]);
    expect(list().querySelectorAll('[data-playing="true"]')).toHaveLength(0);
  });

  it("goes dark when another pair is played, which lights up instead", () => {
    render(builder([triad(1), triad(4), triad(5)]));
    fireEvent.click(screen.getByRole("button", { name: "Smooth voicing" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "Play progression: yours, in C major with smooth voicing",
      }),
    );
    advance(0.1);
    fireEvent.click(within(list()).getByRole("button", { name: "Play F then G" }));
    advance(0.1);
    expect(lit(list())).toEqual(["1 from"]);
  });

  it("goes dark when the progression changes while it plays", () => {
    const onlyView = (id: "pop" | "fifties") => (
      <ProgressionView tonic={note("C")} id={id} onChange={() => {}} onOpenChord={() => {}} />
    );
    const { rerender } = render(onlyView("pop"));
    fireEvent.click(screen.getByRole("button", { name: "Smooth voicing" }));
    fireEvent.click(
      screen.getByRole("button", { name: /^Play progression: I–V–vi–IV in C major with smooth/ }),
    );
    advance(0.1);
    expect(lit(list())).toEqual(["0 from"]);
    rerender(onlyView("fifties"));
    expect(lit(list())).toEqual([]);
  });

  it("opens and closes all the pianos at once", () => {
    render(builder([triad(1), triad(4), triad(5)]));
    fireEvent.click(screen.getByRole("button", { name: "Smooth voicing" }));
    const all = screen.getByRole("button", { name: "Show all on the piano" });
    expect(list().querySelectorAll("details[open]")).toHaveLength(0);
    fireEvent.click(all);
    expect(list().querySelectorAll("details[open]")).toHaveLength(2);
    fireEvent.click(all);
    expect(list().querySelectorAll("details[open]")).toHaveLength(0);
  });

  it("plays a cadence of three chords through its two pairs", () => {
    render(
      <ProgressionView tonic={note("C")} id="aeolian" onChange={() => {}} onOpenChord={() => {}} />,
    );
    const button = screen.getByRole("button", {
      name: "Play all 3 chords: A♭, then B♭, then Cm, on the pianos",
    });
    const cadence = button.closest(".cadence");
    if (!cadence) throw new Error("no cadence");
    fireEvent.click(button);
    advance(0.1);
    expect(lit(cadence)).toEqual(["0 from"]);
    advance(1.4);
    expect(lit(cadence)).toEqual(["0 to"]);
    advance(1.2);
    expect(lit(cadence)).toEqual(["1 to"]);
  });
});

describe("two chords of the builder", () => {
  it("shows the voice leading between any two, and follows when the progression shrinks", () => {
    const { rerender } = render(builder([triad(1), triad(4), triad(5)]));
    const from = screen.getByRole("combobox", { name: "From" });
    const to = screen.getByRole("combobox", { name: "To" });
    expect(screen.getByRole("img", { name: /^Voice leading from C to F: / })).toBeInTheDocument();
    fireEvent.change(to, { target: { value: "2" } });
    expect(screen.getByRole("img", { name: /^Voice leading from C to G: / })).toBeInTheDocument();
    fireEvent.change(from, { target: { value: "1" } });
    expect(screen.getByRole("img", { name: /^Voice leading from F to G: / })).toBeInTheDocument();
    rerender(builder([triad(1), triad(4)]));
    expect(screen.getByRole("img", { name: /^Voice leading from F to F: / })).toBeInTheDocument();
    rerender(builder([triad(1)]));
    expect(screen.queryByRole("combobox", { name: "From" })).toBeNull();
  });
});
