import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearSounding, trackSounding } from "../audio/sounding";
import { buildChord, note, voiceProgression } from "../theory";
import { VoiceLeadingPiano } from "./VoiceLeadingPiano";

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

/** G7 → C, smoothly voiced. */
function setup() {
  const voiced = voiceProgression([
    buildChord(note("G"), "dominant7"),
    buildChord(note("C"), "major"),
  ]);
  const leading = voiced.transitions[0];
  if (!leading) throw new Error("no transition");
  const { container } = render(<VoiceLeadingPiano leading={leading} names={["G7", "C"]} />);
  const lit = (row: "from" | "to") =>
    [...container.querySelectorAll(`[data-row="${row}"] .key[data-sounding="true"]`)]
      .map((k) => Number(k.getAttribute("data-midi")))
      .sort((a, b) => a - b);
  return { leading, container, lit };
}

const advance = (seconds: number) =>
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });

describe("VoiceLeadingPiano", () => {
  it("plays the two chords one after the other, lighting each keyboard in turn", () => {
    const { leading, container, lit } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Play G7 then C" }));

    expect(audio.play).toHaveBeenCalledTimes(1);
    const plan = audio.play.mock.calls[0]?.[0] ?? [];
    expect(plan.filter((n) => n.start === 0).map((n) => n.midi)).toEqual(
      leading.from.map((t) => t.midi),
    );
    expect(plan.filter((n) => n.start > 0).map((n) => n.midi)).toEqual(
      leading.to.map((t) => t.midi),
    );

    advance(0.1);
    expect(lit("from")).toEqual(leading.from.map((t) => t.midi).sort((a, b) => a - b));
    expect(lit("to")).toEqual([]);
    expect(screen.getByText("Playing G7")).toBeInTheDocument();
    expect(container.querySelector(".voice-piano--playing")).not.toBeNull();

    advance(1.3);
    expect(lit("from")).toEqual([]);
    expect(lit("to")).toEqual(leading.to.map((t) => t.midi).sort((a, b) => a - b));
    expect(screen.getByText("Playing C")).toBeInTheDocument();

    advance(3);
    expect(lit("from")).toEqual([]);
    expect(lit("to")).toEqual([]);
    expect(container.querySelector(".voice-piano--playing")).toBeNull();
  });

  it("goes dark when the sound is stopped elsewhere", () => {
    const { container, lit } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Play G7 then C" }));
    advance(0.1);
    expect(lit("from").length).toBeGreaterThan(0);
    act(() => clearSounding());
    expect(lit("from")).toEqual([]);
    expect(container.querySelector(".voice-piano--playing")).toBeNull();
  });

  it("gives each figure its own arrowhead", () => {
    setup();
    setup();
    const ids = [...document.querySelectorAll("marker")].map((m) => m.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });
});
