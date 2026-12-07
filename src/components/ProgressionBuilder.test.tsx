import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type BuilderChord, type Tonality, note, tonality } from "../theory";
import { ProgressionBuilder } from "./ProgressionBuilder";

const audio = vi.hoisted(() => ({ play: vi.fn(() => 4), stop: vi.fn() }));
vi.mock("../audio/playback", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../audio/playback")>()),
  audioSupported: () => true,
  playNotes: audio.play,
  stopPlayback: audio.stop,
}));

beforeEach(() => {
  audio.play.mockClear();
  audio.stop.mockClear();
});

const c = tonality(note("C"), "major");
const triad = (degree: number): BuilderChord => ({ degree, size: "triad" });

function setup(steps: readonly BuilderChord[], onChange = vi.fn(), value: Tonality = c) {
  render(
    <ProgressionBuilder
      value={value}
      steps={steps}
      onChange={onChange}
      onOpenChord={() => {}}
      onBack={() => {}}
    />,
  );
  return onChange;
}

describe("ProgressionBuilder", () => {
  it("starts empty and says so", () => {
    setup([]);
    expect(screen.getByText(/No chords yet/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Play progression: yours/ })).toBeNull();
  });

  it("adds the key's chords from the palette", async () => {
    const onChange = setup([triad(1)]);
    await userEvent.click(screen.getByRole("button", { name: "V G: add G" }));
    expect(onChange).toHaveBeenLastCalledWith(c, [triad(1), triad(5)]);
    await userEvent.click(screen.getByRole("radio", { name: "Sevenths" }));
    await userEvent.click(screen.getByRole("button", { name: "V7 G7: add G7" }));
    expect(onChange).toHaveBeenLastCalledWith(c, [triad(1), { degree: 5, size: "seventh" }]);
  });

  it("shows step numbers and tones for each chord", () => {
    setup([triad(1), triad(5), triad(6), triad(4)]);
    const list = screen.getByRole("list", { name: "Chords of your progression" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(4);
    expect(items[2]).toHaveTextContent("vi");
    expect(items[2]).toHaveTextContent("Am");
    expect(items[2]).toHaveTextContent("A C E");
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("I–V–vi–IV");
  });

  it("moves chords with buttons, not only by dragging", async () => {
    const onChange = setup([triad(1), triad(5), triad(6)]);
    await userEvent.click(screen.getByRole("button", { name: "Move Am, chord 3 of 3 earlier" }));
    expect(onChange).toHaveBeenLastCalledWith(c, [triad(1), triad(6), triad(5)]);
    await userEvent.click(screen.getByRole("button", { name: "Move C, chord 1 of 3 later" }));
    expect(onChange).toHaveBeenLastCalledWith(c, [triad(5), triad(1), triad(6)]);
    expect(screen.getByRole("button", { name: "Move C, chord 1 of 3 earlier" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move Am, chord 3 of 3 later" })).toBeDisabled();
  });

  it("removes a chord and clears them all", async () => {
    const onChange = setup([triad(1), triad(5), triad(6)]);
    await userEvent.click(screen.getByRole("button", { name: "Remove G, chord 2 of 3" }));
    expect(onChange).toHaveBeenLastCalledWith(c, [triad(1), triad(6)]);
    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(onChange).toHaveBeenLastCalledWith(c, []);
  });

  it("changes the tonality and keeps the chords", async () => {
    const onChange = setup([triad(1), triad(5)]);
    await userEvent.click(screen.getByRole("radio", { name: "Minor" }));
    expect(onChange).toHaveBeenLastCalledWith(tonality(note("C"), "naturalMinor"), [
      triad(1),
      triad(5),
    ]);
    await userEvent.click(screen.getByRole("radio", { name: "Dorian" }));
    expect(onChange).toHaveBeenLastCalledWith(tonality(note("C"), "dorian"), [triad(1), triad(5)]);
  });

  it("offers a mode's chords and marks the ones with its colour", () => {
    setup([], vi.fn(), tonality(note("D"), "dorian"));
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "Build a progression in D dorian",
    );
    expect(screen.getByText(/D dorian scale: D E F G A B C/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "IV G colour: add G, holds the dorian colour" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "♭VII C: add C" })).toBeInTheDocument();
    expect(screen.getByText(/natural minor: ♮6/)).toBeInTheDocument();
  });

  it("suggests where to start, then what could follow the last chord", async () => {
    const onChange = setup([]);
    expect(screen.getByRole("heading", { name: "Where to start" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "I C: add C next" }));
    expect(onChange).toHaveBeenLastCalledWith(c, [triad(1)]);
  });

  it("suggests the strong moves after V", async () => {
    const onChange = setup([triad(1), triad(5)]);
    expect(screen.getByRole("heading", { name: "What could come after G?" })).toBeInTheDocument();
    const ideas = screen.getAllByRole("button", { name: / next$/ }).map((b) => b.textContent);
    expect(ideas[0]).toBe("I C");
    expect(ideas).toContain("vi Am");
    await userEvent.click(screen.getByRole("button", { name: "vi Am: add Am next" }));
    expect(onChange).toHaveBeenLastCalledWith(c, [triad(1), triad(5), triad(6)]);
  });

  it("plays the progression once, and again while Loop is on", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      setup([triad(1), triad(5)]);
      await userEvent.click(screen.getByRole("button", { name: "Loop" }));
      await userEvent.click(screen.getByRole("button", { name: /Play progression: yours/ }));
      expect(audio.play).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(4100);
      expect(audio.play).toHaveBeenCalledTimes(2);
      await userEvent.click(screen.getByRole("button", { name: "Stop: your progression" }));
      expect(audio.stop).toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(10000);
      expect(audio.play).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("plays once without Loop", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      setup([triad(1), triad(5)]);
      await userEvent.click(screen.getByRole("button", { name: /Play progression: yours/ }));
      await vi.advanceTimersByTimeAsync(10000);
      expect(audio.play).toHaveBeenCalledTimes(1);
      expect(
        await screen.findByRole("button", { name: /Play progression: yours/ }),
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("adds chords borrowed from the parallel key and secondary dominants", async () => {
    const onChange = setup([triad(1)]);
    const borrowedList = screen.getByRole("list", { name: "Borrowed from C minor" });
    expect(
      within(borrowedList)
        .getAllByRole("button")
        .map((b) => b.querySelector(".triad__symbol")?.textContent),
    ).toEqual(["D°", "E♭", "Fm", "A♭", "B♭"]);
    await userEvent.click(
      screen.getByRole("button", { name: "♭VI A♭ borrowed: add A♭, borrowed from C minor" }),
    );
    expect(onChange).toHaveBeenLastCalledWith(c, [
      triad(1),
      { degree: 6, size: "triad", from: "borrowed" },
    ]);
    await userEvent.click(
      screen.getByRole("button", { name: "V7/ii A7 → Dm: add A7, resolves to Dm" }),
    );
    expect(onChange).toHaveBeenLastCalledWith(c, [
      triad(1),
      { degree: 2, size: "seventh", from: "secondary" },
    ]);
    // With sevenths chosen, the borrowed chords are sevenths too.
    await userEvent.click(screen.getByRole("radio", { name: "Sevenths" }));
    await userEvent.click(
      screen.getByRole("button", { name: "♭VII7 B♭7 borrowed: add B♭7, borrowed from C minor" }),
    );
    expect(onChange).toHaveBeenLastCalledWith(c, [
      triad(1),
      { degree: 7, size: "seventh", from: "borrowed" },
    ]);
  });

  it("shows Nashville numbers when chosen, with ♭ for borrowed chords and / for secondary dominants", async () => {
    setup([
      triad(1),
      { degree: 6, size: "triad", from: "borrowed" },
      { degree: 5, size: "seventh", from: "secondary" },
      triad(5),
    ]);
    await userEvent.click(screen.getByRole("radio", { name: "Nashville numbers" }));
    const list = screen.getByRole("list", { name: "Chords of your progression" });
    expect(
      within(list)
        .getAllByRole("button", { name: /in Chords$/ })
        .map((b) => b.textContent),
    ).toEqual(["I 1", "♭VI ♭6", "V7/V 5⁷/5", "V 5"]);
    expect(screen.getByRole("button", { name: "vi 6m: add Am" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "V7/ii 5⁷/2 → Dm: add A7, resolves to Dm" }),
    ).toBeInTheDocument();
  });

  it("marks borrowed chords and secondary dominants in the list in words", () => {
    setup([
      triad(1),
      { degree: 6, size: "triad", from: "borrowed" },
      { degree: 5, size: "seventh", from: "secondary" },
      triad(5),
    ]);
    const items = within(
      screen.getByRole("list", { name: "Chords of your progression" }),
    ).getAllByRole("listitem");
    expect(items[1]).toHaveTextContent("♭VI");
    expect(items[1]).toHaveTextContent("A♭ C E♭ · borrowed from C minor");
    expect(items[2]).toHaveTextContent("V7/V");
    expect(items[2]).toHaveTextContent("D F♯ A C · secondary dominant of G");
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("I–♭VI–V7/V–V");
  });

  it("adds secondary leading-tone chords, °7 or ø7 before a major chord", async () => {
    const onChange = setup([triad(1)]);
    const list = () => screen.getByRole("list", { name: "Secondary leading-tone chords" });
    const symbols = () =>
      within(list())
        .getAllByRole("button")
        .map((b) => b.querySelector(".triad__symbol")?.textContent);
    expect(symbols()).toEqual(["C♯°7", "D♯°7", "E°7", "F♯°7", "G♯°7"]);
    await userEvent.click(
      screen.getByRole("button", { name: "vii°7/V F♯°7 → G: add F♯°7, leads up a half step to G" }),
    );
    expect(onChange).toHaveBeenLastCalledWith(c, [
      triad(1),
      { degree: 5, size: "seventh", from: "leading" },
    ]);
    await userEvent.click(screen.getByRole("radio", { name: "Half-diminished ø7" }));
    // Only the chords before F and G change: Dm, Em and Am keep their °7.
    expect(symbols()).toEqual(["C♯°7", "D♯°7", "Em7♭5", "F♯m7♭5", "G♯°7"]);
    await userEvent.click(
      screen.getByRole("button", {
        name: "viiø7/V F♯m7♭5 → G: add F♯m7♭5, leads up a half step to G",
      }),
    );
    expect(onChange).toHaveBeenLastCalledWith(c, [
      triad(1),
      { degree: 5, size: "seventh", from: "leading", half: true },
    ]);
  });

  it("names a leading-tone chord in the list and suggests where it goes", () => {
    setup([triad(1), { degree: 2, size: "seventh", from: "leading" }]);
    const items = within(
      screen.getByRole("list", { name: "Chords of your progression" }),
    ).getAllByRole("listitem");
    expect(items[1]).toHaveTextContent("vii°7/ii");
    expect(items[1]).toHaveTextContent("C♯ E G B♭ · leading-tone chord of Dm");
    expect(screen.getByRole("button", { name: "ii Dm: add Dm next" })).toBeInTheDocument();
  });

  it("offers the chords shared with another key, as triads or sevenths", async () => {
    const onChange = setup([triad(1)]);
    const list = () => screen.getByRole("list", { name: /^Pivot chords shared with/ });
    const names = () =>
      within(list())
        .getAllByRole("button")
        .map((b) => b.querySelector(".triad__symbol")?.textContent);
    expect(names()).toEqual(["C", "Em", "G", "Am"]);
    await userEvent.click(
      screen.getByRole("button", { name: "vi → ii Am: add Am, also ii in G major" }),
    );
    expect(onChange).toHaveBeenLastCalledWith(c, [triad(1), triad(6)]);
    await userEvent.click(screen.getByRole("radio", { name: "Sevenths" }));
    expect(names()).toEqual(["Cmaj7", "Em7", "Am7"]);
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Shared with" }),
      "F♯ major",
    );
    expect(
      screen.getByText("C major and F♯ major have no seventh chords in common."),
    ).toBeInTheDocument();
  });

  it("has no pivot chords in a mode", () => {
    setup([triad(1)], vi.fn(), tonality(note("D"), "dorian"));
    expect(screen.queryByRole("heading", { name: "Pivot chords" })).toBeNull();
  });

  it("suggests the target after a secondary dominant", () => {
    setup([triad(1), { degree: 6, size: "seventh", from: "secondary" }]);
    expect(screen.getByRole("heading", { name: "What could come after E7?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "vi Am: add Am next" })).toBeInTheDocument();
  });

  it("offers no borrowed chords in a mode, and drops them when the tonality changes", async () => {
    const steps: BuilderChord[] = [triad(1), { degree: 7, size: "triad", from: "borrowed" }];
    const onChange = setup(steps);
    await userEvent.click(screen.getByRole("radio", { name: "Dorian" }));
    expect(onChange).toHaveBeenLastCalledWith(tonality(note("C"), "dorian"), [triad(1)]);
  });

  it("plays with smooth voicing and explains each move", async () => {
    setup([triad(1), triad(4), triad(5), triad(1)]);
    await userEvent.click(screen.getByRole("button", { name: "Smooth voicing" }));
    expect(
      screen.getByRole("list", { name: "Voice leading between the chords" }),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", {
        name: "Play progression: yours, in C major with smooth voicing",
      }),
    );
    expect(audio.play).toHaveBeenCalledOnce();
  });

  it("writes the progression on a staff, one chord to a bar, following the smooth voicing", async () => {
    setup([triad(1), { degree: 6, size: "triad", from: "borrowed" }, triad(4), triad(5)]);
    const staff = screen.getByRole("img", { name: /^Staff notation of I–♭VI–IV–V in C major/ });
    expect(staff.querySelectorAll(".staff__bar")).toHaveLength(4);
    expect([...staff.querySelectorAll(".staff__chord-name")].map((n) => n.textContent)).toEqual([
      "C",
      "A♭",
      "F",
      "G",
    ]);
    // Only the borrowed chord's flats are written beside the notes.
    const signed = [...staff.querySelectorAll(".staff__note[data-sign]")].map(
      (n) => `${n.getAttribute("data-note")}${n.getAttribute("data-octave")}`,
    );
    expect(signed).toEqual(["A♭4", "E♭5"]);
    const rootPosition = staff.getAttribute("aria-label");
    expect(rootPosition).toContain("bar 3, F: F4 A4 C5");

    await userEvent.click(screen.getByRole("button", { name: "Smooth voicing" }));
    const smooth = screen
      .getByRole("img", { name: /^Staff notation of/ })
      .getAttribute("aria-label");
    // F follows C and A♭ in the inversion that moves least: C stays.
    expect(smooth).not.toBe(rootPosition);
    expect(smooth).toContain("bar 1, C: C4 E4 G4");
  });
});

describe("ProgressionBuilder in a pentatonic tonality", () => {
  it("builds from the parent key's chords and marks those inside the scale", async () => {
    const onChange = vi.fn();
    setup([], onChange, tonality(note("A"), "minorBlues"));
    expect(screen.getByText(/A blues scale: A C D E♭ E G/)).toBeInTheDocument();
    expect(screen.getByText(/the chords come from A minor/)).toHaveTextContent("add B and F");
    // Am and C use only the scale's notes; the others are not marked.
    expect(
      screen.getByRole("button", { name: "i Am in scale: add Am, in scale" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "♭III C in scale: add C, in scale" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "iv Dm: add Dm" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "iv Dm: add Dm" }));
    expect(onChange).toHaveBeenLastCalledWith(tonality(note("A"), "minorBlues"), [
      { degree: 4, size: "triad" },
    ]);
  });

  it("offers the pentatonic and blues tonalities", async () => {
    const onChange = vi.fn();
    setup([{ degree: 1, size: "triad" }], onChange);
    await userEvent.click(screen.getByRole("radio", { name: "Major pentatonic" }));
    expect(onChange).toHaveBeenLastCalledWith(tonality(note("C"), "majorPentatonic"), [
      { degree: 1, size: "triad" },
    ]);
  });
});
