import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChordCompare, ChordScaleCompare } from "./ChordCompare";
import { Lookup } from "./Lookup";
import { type ChordRoute, type ChordVs, type ChordVsScale, defaultChordRoute } from "../route";
import {
  type Chord,
  chordFromSpec,
  chordShapes,
  chordHighlights,
  formatShape,
  note,
  specOf,
  tuningFor,
} from "../theory";

const vsAm = { root: note("A"), spec: specOf("minor") };

function renderCompare(
  props: Partial<React.ComponentProps<typeof ChordCompare>> & { onChange?: () => void } = {},
) {
  return render(
    <ChordCompare
      root={note("C")}
      spec={specOf("major")}
      inversion={0}
      vs={vsAm}
      onChange={() => {}}
      display="names"
      {...props}
    />,
  );
}

describe("ChordCompare", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("offers to start a comparison, with the chord a fifth up", async () => {
    const onChange = vi.fn();
    renderCompare({ vs: undefined, onChange });
    await userEvent.click(screen.getByRole("button", { name: "Compare with another chord" }));
    expect(onChange).toHaveBeenCalledWith({ root: note("G"), spec: specOf("major") });
  });

  it("lists the common tones of C and Am", () => {
    renderCompare();
    expect(screen.getByText(/C and Am share/)).toHaveTextContent("share C, E (2 tones)");
    const first = screen.getByRole("list", { name: "Tones of C major" });
    const common = within(first)
      .getAllByRole("listitem")
      .filter((item) => item.dataset.common === "true")
      .map((item) => item.textContent);
    expect(common).toEqual(["C (common)", "E (common)"]);
    const second = screen.getByRole("list", { name: "Tones of A minor" });
    expect(within(second).getByText("A")).not.toHaveAttribute("data-common");
  });

  it("marks the shared keys on both keyboards", () => {
    const { container } = renderCompare();
    const pianos = container.querySelectorAll(".piano");
    expect(pianos).toHaveLength(2);
    for (const piano of pianos) {
      // Each chord has two tones the other one has (C and E).
      expect(piano.querySelectorAll('[data-shared="true"]')).toHaveLength(2);
    }
  });

  it("says when E♭ and D♯ are the same key spelled two ways", () => {
    renderCompare({
      root: note("C"),
      spec: specOf("minor"),
      vs: { root: note("B"), spec: specOf("major") },
    });
    expect(screen.getByText(/share/)).toHaveTextContent("E♭ / D♯");
    expect(screen.getByText(/spelled differently/)).toHaveTextContent("E♭ and D♯");
  });

  it("says when nothing is shared", () => {
    renderCompare({ vs: { root: note("D", -1), spec: specOf("major") } });
    expect(screen.getByText(/no tone in common/)).toBeInTheDocument();
  });

  it("opens another chord typed as a symbol, and stops on request", async () => {
    const onChange = vi.fn();
    function Stateful() {
      const [vs, setVs] = useState<ChordVs | undefined>(vsAm);
      return (
        <ChordCompare
          root={note("C")}
          spec={specOf("major")}
          inversion={0}
          vs={vs}
          onChange={(next) => {
            onChange(next);
            setVs(next);
          }}
          display="names"
        />
      );
    }
    render(<Stateful />);
    const field = screen.getByLabelText("Compare with");
    await userEvent.clear(field);
    await userEvent.type(field, "Fmaj7");
    expect(onChange).toHaveBeenLastCalledWith({
      root: note("F"),
      spec: { base: "major", qualities: ["maj7"] },
    });
    await userEvent.click(screen.getByRole("button", { name: "Stop comparing" }));
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });

  it("writes both chords on a staff, one to a bar", () => {
    renderCompare({ vs: { root: note("E", -1), spec: specOf("major") } });
    const staff = screen.getByRole("img", { name: /Staff notation of C then E♭/ });
    expect(staff.getAttribute("aria-label")).toMatch(/bar 1, C: C4 E4 G4; bar 2, E♭: E♭4 G4 B♭4/);
    expect(staff.querySelectorAll(".staff__bar")).toHaveLength(2);
  });

  it("hides the staff while the tone labels are off", () => {
    renderCompare({ display: "none" });
    expect(screen.queryByRole("img", { name: /Staff notation/ })).not.toBeInTheDocument();
  });

  it("plays both chords when Web Audio exists", () => {
    vi.stubGlobal("AudioContext", class {});
    renderCompare();
    expect(screen.getByRole("button", { name: "Play C then Am" })).toBeInTheDocument();
  });
});

describe("ChordCompare on a neck", () => {
  const neck = { tuning: tuningFor("guitar"), left: false };

  it("shows both chords on a neck with the common tones marked on the dots", () => {
    const { container } = renderCompare({ neck });
    expect(container.querySelectorAll(".piano")).toHaveLength(0);
    const necks = container.querySelectorAll(".fretboard");
    expect(necks).toHaveLength(2);
    for (const one of necks) {
      // C and Am share C and E: every dot of those two tones has the mark, no other dot does.
      const marked = one.querySelectorAll('.fret-dot[data-shared="true"]');
      expect(marked.length).toBeGreaterThan(0);
      for (const dot of marked) {
        expect(["C", "E"]).toContain(dot.querySelector(".fret-dot__label")?.textContent);
        expect(dot.querySelector(".fret-dot__shared")).not.toBeNull();
      }
      expect(within(one as HTMLElement).getByText("Common tone")).toBeInTheDocument();
    }
  });

  it("marks nothing when the chords share no tone", () => {
    const { container } = renderCompare({
      neck,
      vs: { root: note("D", -1), spec: specOf("major") },
    });
    expect(container.querySelectorAll('.fret-dot[data-shared="true"]')).toHaveLength(0);
    expect(screen.queryByText("Common tone")).not.toBeInTheDocument();
  });

  it("is used by the lookup view when a string instrument is chosen", async () => {
    const route: ChordRoute = { ...defaultChordRoute(), instrument: "guitar", vs: vsAm };
    const { container } = render(<Lookup route={route} onChange={() => {}} />);
    // One neck for the open chord, and two more for the comparison.
    expect(container.querySelectorAll(".fretboard")).toHaveLength(3);
  });
});

/** The scale comparison with its value kept in state, as the route keeps it in the app. */
function ScaleCompare({
  chord,
  start,
  neck,
  onChange,
}: {
  chord: Chord;
  start?: ChordVsScale;
  neck?: { tuning: ReturnType<typeof tuningFor>; left: boolean };
  onChange?: (value: ChordVsScale | undefined) => void;
}) {
  const [value, setValue] = useState<ChordVsScale | undefined>(start);
  return (
    <ChordScaleCompare
      chord={chord}
      value={value}
      onChange={(next) => {
        onChange?.(next);
        setValue(next);
      }}
      {...(neck ? { neck } : {})}
    />
  );
}

describe("ChordScaleCompare", () => {
  const cmaj7 = chordFromSpec(note("C"), specOf("major7"));

  it("starts on the chord's first listed scale and says all tones are in it", async () => {
    render(<ScaleCompare chord={cmaj7} />);
    await userEvent.click(screen.getByRole("button", { name: "Compare with a scale" }));
    expect(screen.getByText(/All 4 tones of Cmaj7 are in C major scale/)).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Tones of C major seventh against the scale" });
    for (const item of within(list).getAllByRole("listitem")) {
      expect(item).toHaveAttribute("data-in-scale", "true");
      expect(item).toHaveTextContent("(in scale)");
    }
  });

  it("names the tones that are not in the scale, in words and not only by colour", async () => {
    render(<ScaleCompare chord={chordFromSpec(note("C"), specOf("major7"))} />);
    await userEvent.click(screen.getByRole("button", { name: "Compare with a scale" }));
    await userEvent.selectOptions(screen.getByLabelText("Scale"), "naturalMinor");
    expect(
      screen.getByText(/2 of 4 tones of Cmaj7 are in C natural minor scale/),
    ).toHaveTextContent("E, B are not");
    expect(screen.getAllByText(/not in scale/)).toHaveLength(2);
  });

  it("keeps a chord with an optional fifth outside the scale as fitting", async () => {
    const c7 = chordFromSpec(note("C"), specOf("dominant7"));
    render(<ScaleCompare chord={c7} />);
    await userEvent.click(screen.getByRole("button", { name: "Compare with a scale" }));
    await userEvent.selectOptions(screen.getByLabelText("Scale"), "wholeTone");
    expect(screen.getByText(/3 of 4 tones of C7/)).toHaveTextContent("G is not");
    expect(screen.getByText(/still fits/)).toBeInTheDocument();
  });

  it("marks the chord's keys on the scale keyboard and stops on request", async () => {
    const { container } = render(<ScaleCompare chord={cmaj7} />);
    await userEvent.click(screen.getByRole("button", { name: "Compare with a scale" }));
    // C, E, G and B, and the tonic again an octave up.
    expect(container.querySelectorAll('.piano [data-shared="true"]').length).toBeGreaterThanOrEqual(
      4,
    );
    await userEvent.click(screen.getByRole("button", { name: "Stop comparing with a scale" }));
    expect(screen.getByRole("button", { name: "Compare with a scale" })).toBeInTheDocument();
  });

  it("reports the scale picked, spelled the usual way for it", async () => {
    const onChange = vi.fn();
    render(<ScaleCompare chord={cmaj7} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Compare with a scale" }));
    expect(onChange).toHaveBeenLastCalledWith({ tonic: note("C"), scaleId: "major" });
    await userEvent.selectOptions(screen.getByLabelText("Scale tonic"), "3");
    expect(onChange).toHaveBeenLastCalledWith({ tonic: note("E", -1), scaleId: "major" });
    await userEvent.selectOptions(screen.getByLabelText("Scale"), "dorian");
    expect(onChange).toHaveBeenLastCalledWith({ tonic: note("E", -1), scaleId: "dorian" });
  });

  it("keeps the spelling of a tonic from the link", () => {
    render(<ScaleCompare chord={cmaj7} start={{ tonic: note("D", 1), scaleId: "major" }} />);
    expect(screen.getByText(/in D♯ major scale/)).toBeInTheDocument();
    expect(screen.getByLabelText("Scale tonic")).toHaveDisplayValue("D♯");
  });

  it("shows the scale on the neck with the chord's tones marked", () => {
    const { container } = render(
      <ScaleCompare
        chord={chordFromSpec(note("C"), specOf("dominant7"))}
        start={{ tonic: note("C"), scaleId: "major" }}
        neck={{ tuning: tuningFor("guitar"), left: false }}
      />,
    );
    expect(container.querySelectorAll(".piano")).toHaveLength(0);
    const neck = container.querySelector(".fretboard") as HTMLElement;
    // C7 has C, E, G and B♭: the scale's C, E and G are marked, its B is not.
    const marked = [...neck.querySelectorAll('.fret-dot[data-shared="true"]')].map(
      (dot) => dot.querySelector(".fret-dot__label")?.textContent,
    );
    expect(new Set(marked)).toEqual(new Set(["C", "E", "G"]));
    for (const dot of neck.querySelectorAll('.fret-dot[data-shared="true"]')) {
      expect(dot.querySelector(".fret-dot__shared")).not.toBeNull();
    }
    expect(within(neck).getByText("Common tone")).toBeInTheDocument();
  });
});

describe("ChordCompare picks matching shapes", () => {
  it("opens each neck on the shapes that keep the most fingers in place", () => {
    const { container } = renderCompare({ neck: { tuning: tuningFor("guitar"), left: false } });
    // C and Am: C from the eighth fret and Am from the fifth share four places.
    const shapes = [...container.querySelectorAll(".fretboard [role=img]")]
      .map((el) => el.getAttribute("aria-label") ?? el.textContent ?? "")
      .join(" | ");
    const openC = formatShape(
      chordShapes(chordHighlights(chordFromSpec(note("C"), specOf("major"))))[0]!,
    );
    expect(shapes).toContain("8 7 5 5 5 8");
    expect(shapes).toContain("5 7 7 5 5 8");
    // Not where each neck would open on its own, nearest the nut.
    expect(shapes).not.toContain(openC);
  });
});

describe("Lookup with a comparison", () => {
  it("starts and ends a comparison through the route", async () => {
    const onChange = vi.fn();
    const route: ChordRoute = defaultChordRoute();
    const { rerender } = render(<Lookup route={route} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Compare with another chord" }));
    const next = onChange.mock.calls.at(-1)?.[0] as ChordRoute;
    expect(next.vs?.root).toEqual(note("G"));
    rerender(<Lookup route={next} onChange={onChange} />);
    expect(screen.getByText(/C and G share/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Stop comparing" }));
    expect((onChange.mock.calls.at(-1)?.[0] as ChordRoute).vs).toBeUndefined();
  });
});
