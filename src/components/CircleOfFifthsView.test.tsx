import { render, screen, within } from "@testing-library/react";
import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  CIRCLE_OF_FIFTHS,
  type Key,
  type KeyMode,
  type Note,
  circlePosition,
  diatonicTriads,
  formatKey,
  key,
  keysAt,
  note,
  pitchClass,
  relativeKey,
} from "../theory";
import { CircleOfFifths } from "./CircleOfFifths";
import { CircleOfFifthsView } from "./CircleOfFifthsView";

const opened = vi.fn();

// Sound is not played in tests; the view's calls are what is checked.
const audio = vi.hoisted(() => ({ play: vi.fn(() => 0), stop: vi.fn() }));
vi.mock("../audio/playback", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../audio/playback")>()),
  audioSupported: () => true,
  playNotes: audio.play,
  stopPlayback: audio.stop,
}));

function Harness() {
  const [selected, setSelected] = useState<Key>(key(note("C"), "major"));
  return <CircleOfFifthsView value={selected} onChange={setSelected} onOpenChord={opened} />;
}

/** Show the circle and pick a topic in the key panel. */
async function showTopic(name: string) {
  const user = userEvent.setup();
  render(<Harness />);
  await user.click(screen.getByRole("tab", { name }));
  return user;
}

const heading = () => screen.getByRole("heading", { level: 2 });
const listText = (name: string) =>
  within(screen.getByRole("list", { name }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);
const triadSymbols = () =>
  within(screen.getByRole("list", { name: "Diatonic triads" }))
    .getAllByRole("listitem")
    .map((item) => item.querySelector(".triad__symbol")?.textContent);

describe("CircleOfFifthsView", () => {
  it("writes the diatonic triads on a staff in the key's signature", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("radio", { name: "A major" }));
    const staff = screen.getByRole("img", {
      name: /Staff notation of the diatonic triads of A major/,
    });
    expect(staff.getAttribute("aria-label")).toMatch(/bar 1, A: A4 C♯5 E5; bar 2, Bm: B4 D5 F♯5/);
    expect(staff.querySelectorAll(".staff__bar")).toHaveLength(7);
    // Three sharps in the signature, so no note of the key needs an accidental of its own.
    expect(staff.querySelectorAll(".staff__signature").length).toBeGreaterThanOrEqual(3);
    expect(staff.querySelectorAll(".staff__accidental")).toHaveLength(0);
  });

  it("starts on C major", () => {
    render(<Harness />);
    expect(heading()).toHaveTextContent("C major");
    expect(screen.getByRole("radio", { name: "C major" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("No sharps or flats")).toBeInTheDocument();
    expect(listText("Notes in the scale")).toEqual(["C", "D", "E", "F", "G", "A", "B"]);
    expect(triadSymbols()).toEqual(["C", "Dm", "Em", "F", "G", "Am", "B°"]);
  });

  it("opens a diatonic chord", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("radio", { name: "E♭ major" }));
    await user.click(screen.getByRole("button", { name: /: open B♭ in Chords$/ }));
    expect(opened).toHaveBeenLastCalledWith(note("B", -1), "major");
    await user.click(screen.getByRole("button", { name: /: open D° in Chords$/ }));
    expect(opened).toHaveBeenLastCalledWith(note("D"), "diminished");
  });

  describe("borrowed chords", () => {
    const borrowedSymbols = () =>
      within(screen.getByRole("list", { name: "Borrowed chords" }))
        .getAllByRole("listitem")
        .map((item) => item.querySelector(".triad__symbol")?.textContent);

    it("shows C major borrowing from C minor, with the origin on each chord", async () => {
      await showTopic("Borrowed chords");
      expect(borrowedSymbols()).toEqual(["D°", "E♭", "Fm", "A♭", "B♭"]);
      const items = within(screen.getByRole("list", { name: "Borrowed chords" })).getAllByRole(
        "listitem",
      );
      expect(items.map((item) => item.querySelector(".triad__roman")?.textContent)).toEqual([
        "ii°",
        "♭III",
        "iv",
        "♭VI",
        "♭VII",
      ]);
      expect(items.every((item) => item.textContent?.includes("C minor"))).toBe(true);
    });

    it("shows a minor key borrowing from the parallel major", async () => {
      const user = await showTopic("Borrowed chords");
      await user.click(screen.getByRole("radio", { name: "A minor" }));
      expect(borrowedSymbols()).toEqual(["A", "Bm", "D"]);
    });

    it("follows the key and its spelling", async () => {
      const user = await showTopic("Borrowed chords");
      await user.click(screen.getByRole("radio", { name: "D♭ major / C♯ major" }));
      expect(borrowedSymbols()).toEqual(["E♭°", "F♭", "G♭m", "B𝄫", "C♭"]);
    });

    it("opens a borrowed chord, spelled as in the key", async () => {
      const user = await showTopic("Borrowed chords");
      await user.click(
        screen.getByRole("button", {
          name: /: open A♭ in Chords, borrowed from C minor$/,
        }),
      );
      expect(opened).toHaveBeenLastCalledWith(note("A", -1), "major");
      await user.click(
        screen.getByRole("button", {
          name: /: open Fm in Chords, borrowed from C minor$/,
        }),
      );
      expect(opened).toHaveBeenLastCalledWith(note("F"), "minor");
    });
  });

  describe("secondary dominants", () => {
    const list = () => screen.getByRole("list", { name: "Secondary dominants" });
    const column = (selector: string) =>
      within(list())
        .getAllByRole("listitem")
        .map((item) => item.querySelector(selector)?.textContent);

    it("shows C major's secondary dominants with the chord each one leads to", async () => {
      await showTopic("Secondary dominants");
      expect(column(".triad__roman")).toEqual(["V7/ii", "V7/iii", "V7/IV", "V7/V", "V7/vi"]);
      expect(column(".triad__symbol")).toEqual(["A7", "B7", "C7", "D7", "E7"]);
      expect(column(".triad__function")).toEqual(["→ Dm", "→ Em", "→ F", "→ G", "→ Am"]);
    });

    it("writes out the notes from outside the key, not only by styling", async () => {
      await showTopic("Secondary dominants");
      expect(column(".triad__foreign")).toEqual(["● C♯", "● D♯ F♯", "● B♭", "● F♯", "● G♯"]);
      expect(
        screen.getByRole("button", {
          name: "V7/V D7 → G, F♯ from outside the key: open D7 in Chords, resolves to G",
        }),
      ).toBeInTheDocument();
    });

    it("says when a secondary dominant has only notes of the key", async () => {
      const user = await showTopic("Secondary dominants");
      await user.click(screen.getByRole("radio", { name: "A minor" }));
      expect(column(".triad__roman")).toEqual(["V7/III", "V7/iv", "V7/v", "V7/VI", "V7/VII"]);
      expect(column(".triad__foreign")[0]).toBe("in key");
      expect(
        screen.getByRole("button", {
          name: "V7/III G7 → C, in key: open G7 in Chords, resolves to C",
        }),
      ).toBeInTheDocument();
    });

    it("follows the key's spelling", async () => {
      const user = await showTopic("Secondary dominants");
      await user.click(screen.getByRole("radio", { name: "F♯ major / G♭ major" }));
      expect(column(".triad__symbol")).toEqual(["D♯7", "E♯7", "F♯7", "G♯7", "A♯7"]);
    });

    it("opens a secondary dominant as a dominant seventh", async () => {
      const user = await showTopic("Secondary dominants");
      await user.click(
        screen.getByRole("button", {
          name: "V7/V D7 → G, F♯ from outside the key: open D7 in Chords, resolves to G",
        }),
      );
      expect(opened).toHaveBeenLastCalledWith(note("D"), "dominant7");
    });

    // The arrow of the one dominant picked; the others are drawn faintly while the topic is shown.
    const arrow = () =>
      document.querySelector<SVGGElement>(
        '[data-testid="dominant-arrow"]:not(.circle__dominant--faint)',
      );
    const faint = () =>
      [...document.querySelectorAll('[data-testid="dominant-arrow"].circle__dominant--faint')].map(
        (g) => g.getAttribute("data-roman"),
      );

    it("draws every secondary dominant's arrow faintly while the topic is shown", async () => {
      const user = await showTopic("Secondary dominants");
      expect(faint()).toEqual(["V7/ii", "V7/iii", "V7/IV", "V7/V", "V7/vi"]);
      expect(screen.getByText(/^Arrows: each secondary dominant/)).toBeInTheDocument();
      // Picking one draws only that one, outlined.
      await user.click(screen.getByRole("button", { name: "On circle: show V7/V on the circle" }));
      expect(faint()).toEqual([]);
      await user.click(screen.getByRole("tab", { name: "Chords in the key" }));
      expect(document.querySelector('[data-testid="dominant-arrow"]')).toBeNull();
    });

    it("dashes the parallel key's block and marks the borrowed chords", async () => {
      const user = await showTopic("Borrowed chords");
      const marks = document.querySelector('[data-testid="borrowed-marks"]');
      expect(marks?.querySelectorAll(".circle__parallel")).toHaveLength(7);
      expect(
        [...(marks?.querySelectorAll(".circle__borrowed-badge") ?? [])].map((b) => b.textContent),
      ).toEqual(["ii°", "♭III", "iv", "♭VI", "♭VII"]);
      expect(
        screen.getByText(/^Dashed: the chords of C minor, the parallel key/),
      ).toBeInTheDocument();
      await user.click(screen.getByRole("radio", { name: "A minor" }));
      const minor = document.querySelector('[data-testid="borrowed-marks"]');
      expect(
        [...(minor?.querySelectorAll(".circle__borrowed-badge") ?? [])].map((b) => b.textContent),
      ).toEqual(["I", "ii", "IV"]);
      await user.click(screen.getByRole("tab", { name: "Nearby keys" }));
      expect(document.querySelector('[data-testid="borrowed-marks"]')).toBeNull();
    });

    it("draws an arrow from D7 one step counterclockwise to G, and says so in words", async () => {
      const user = await showTopic("Secondary dominants");
      expect(arrow()).toBeNull();
      await user.click(screen.getByRole("button", { name: "On circle: show V7/V on the circle" }));
      expect(
        screen.getByRole("button", { name: "On circle: show V7/V on the circle" }),
      ).toHaveAttribute("aria-pressed", "true");
      expect(arrow()).toHaveAttribute("data-from", "2");
      expect(arrow()).toHaveAttribute("data-to", "1");
      expect(arrow()?.querySelector(".circle__dominant-badge")).toHaveTextContent("V7/V");
      expect(
        screen.getByText(/D7 \(V7\/V\) is outlined with dots at D\..*counterclockwise to G/),
      ).toBeInTheDocument();
    });

    it("draws E7 to Am on the minor ring under C, and hides the arrow when pressed again", async () => {
      const user = await showTopic("Secondary dominants");
      await user.click(screen.getByRole("button", { name: "On circle: show V7/vi on the circle" }));
      expect(arrow()).toHaveAttribute("data-from", "4");
      expect(arrow()).toHaveAttribute("data-to", "0");
      expect(
        screen.getByText(/4 steps counterclockwise, on the minor ring under C major/),
      ).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "On circle: show V7/vi on the circle" }));
      expect(arrow()).toBeNull();
    });

    it("moves the arrow with the key and removes it with the topic", async () => {
      const user = await showTopic("Secondary dominants");
      await user.click(screen.getByRole("button", { name: "On circle: show V7/V on the circle" }));
      await user.click(screen.getByRole("radio", { name: "G major" }));
      // A7 → D in G major.
      expect(arrow()).toHaveAttribute("data-from", "3");
      expect(arrow()).toHaveAttribute("data-to", "2");
      await user.click(screen.getByRole("tab", { name: "Borrowed chords" }));
      expect(arrow()).toBeNull();
    });

    it("draws nothing for a degree the new key has no dominant for", async () => {
      const user = await showTopic("Secondary dominants");
      // V7/ii in C major; in A minor ii° has no secondary dominant.
      await user.click(screen.getByRole("button", { name: "On circle: show V7/ii on the circle" }));
      await user.click(screen.getByRole("radio", { name: "A minor" }));
      expect(arrow()).toBeNull();
    });
  });

  describe("the key panel", () => {
    it("shows one topic at a time, the key's chords first", async () => {
      const user = userEvent.setup();
      render(<Harness />);
      const topics = within(screen.getByRole("tablist", { name: "About this key" }));
      expect(topics.getAllByRole("tab").map((t) => t.textContent)).toEqual([
        "Chords in the key",
        "Nearby keys",
        "Secondary dominants",
        "Borrowed chords",
        "Negative harmony",
      ]);
      expect(topics.getByRole("tab", { name: "Chords in the key" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      expect(screen.getByRole("list", { name: "Diatonic triads" })).toBeInTheDocument();
      expect(screen.queryByRole("list", { name: "Secondary dominants" })).not.toBeInTheDocument();

      await user.click(topics.getByRole("tab", { name: "Secondary dominants" }));
      expect(screen.getByRole("list", { name: "Secondary dominants" })).toBeInTheDocument();
      expect(screen.queryByRole("list", { name: "Diatonic triads" })).not.toBeInTheDocument();
    });

    it("says where each topic is on the circle, for the selected key", async () => {
      const user = userEvent.setup();
      render(<Harness />);
      const note = () => document.querySelector(".key-details__circle")?.textContent ?? "";
      expect(note()).toMatch(/On the circle: The outlined block: F, C and G \(IV, I, V\)/);
      await user.click(screen.getByRole("tab", { name: "Nearby keys" }));
      expect(note()).toMatch(/G major is one step clockwise, F major one step counterclockwise/);
      await user.click(screen.getByRole("tab", { name: "Borrowed chords" }));
      expect(note()).toMatch(/C minor is three steps counterclockwise/);
      await user.click(screen.getByRole("tab", { name: "Negative harmony" }));
      expect(note()).toMatch(/between C and G,.*C ↔ G, F ↔ D/);
      // The topic stays when the key changes, and the note follows the key.
      await user.click(screen.getByRole("radio", { name: "A minor" }));
      expect(note()).toMatch(/between A and E/);
    });

    it("keeps the key signature in view whatever the topic", async () => {
      const user = await showTopic("Nearby keys");
      await user.click(screen.getByRole("radio", { name: "E♭ major" }));
      expect(screen.getByText("3 flats")).toBeInTheDocument();
      expect(listText("Accidentals in the key signature")).toEqual(["B♭", "E♭", "A♭"]);
    });

    it("leaves the half-step chords to the progressions", () => {
      render(<Harness />);
      for (const name of ["Secondary leading-tone chords", "Chromatic chords"]) {
        expect(screen.queryByRole("list", { name })).not.toBeInTheDocument();
      }
    });
  });

  it("has 12 major and 12 minor keys", () => {
    render(<Harness />);
    const circle = screen.getByRole("radiogroup", { name: /Circle of fifths/ });
    expect(within(circle).getAllByRole("radio")).toHaveLength(24);
  });

  it("selects a key by clicking it", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("radio", { name: "E♭ major" }));

    expect(heading()).toHaveTextContent("E♭ major");
    expect(screen.getByText("3 flats")).toBeInTheDocument();
    expect(listText("Accidentals in the key signature")).toEqual(["B♭", "E♭", "A♭"]);
    expect(triadSymbols()).toEqual(["E♭", "Fm", "Gm", "A♭", "B♭", "Cm", "D°"]);
  });

  it("lets you choose between enharmonic spellings", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("radio", { name: "F♯ major / G♭ major" }));
    expect(heading()).toHaveTextContent("F♯ major");

    await user.click(
      within(screen.getByRole("group", { name: "Spelling" })).getByRole("button", {
        name: "G♭ major",
      }),
    );
    expect(heading()).toHaveTextContent("G♭ major");
    expect(listText("Notes in the scale")).toEqual(["G♭", "A♭", "B♭", "C♭", "D♭", "E♭", "F"]);
    expect(screen.getByRole("radio", { name: "F♯ major / G♭ major" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("shows minor keys with the harmonic minor dominant", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("radio", { name: "A minor" }));

    expect(heading()).toHaveTextContent("A minor");
    expect(triadSymbols()).toEqual(["Am", "B°", "C", "Dm", "Em", "F", "G"]);
    expect(screen.getByText(/dominant becomes major/)).toHaveTextContent("E (V)");
  });

  it("jumps to related keys", async () => {
    const user = await showTopic("Nearby keys");
    await user.click(screen.getByRole("button", { name: /Relative minor/ }));
    expect(heading()).toHaveTextContent("A minor");

    await user.click(screen.getByRole("button", { name: /Parallel major/ }));
    expect(heading()).toHaveTextContent("A major");

    await user.click(screen.getByRole("button", { name: /^Dominant/ }));
    expect(heading()).toHaveTextContent("E major");

    await user.click(screen.getByRole("button", { name: /^Subdominant/ }));
    expect(heading()).toHaveTextContent("A major");
  });

  describe("rings", () => {
    const diminished = () =>
      Array.from(document.querySelectorAll<SVGGElement>(".circle__segment--diminished"));

    it("shows three rings by default, with the diminished chords innermost", () => {
      render(<Harness />);
      expect(
        within(screen.getByRole("group", { name: "Rings" })).getByRole("button", {
          name: "Major, minor + diminished",
        }),
      ).toHaveAttribute("aria-pressed", "true");
      const sectors = diminished();
      expect(sectors).toHaveLength(12);
      expect(sectors[0]).toHaveTextContent("B°");
      expect(sectors[1]).toHaveTextContent("F♯°");
      expect(sectors[11]).toHaveTextContent("E°");
    });

    it("shows both names at the positions with two", () => {
      render(<Harness />);
      const sectors = diminished();
      expect(sectors[5]).toHaveTextContent("A♯°B♭°");
      expect(sectors[6]).toHaveTextContent("E♯°F°");
      expect(sectors[7]).toHaveTextContent("C°B♯°");
      expect(screen.getByRole("radio", { name: "B major / C♭ major" })).toBeInTheDocument();
    });

    it("selects the position when you click a diminished sector, keeping the mode", async () => {
      const user = userEvent.setup();
      render(<Harness />);
      await user.click(screen.getByRole("radio", { name: "A minor" }));
      await user.click(diminished()[2] as Element);
      expect(heading()).toHaveTextContent("B minor");

      await user.click(screen.getByRole("radio", { name: "C major" }));
      await user.click(diminished()[2] as Element);
      expect(heading()).toHaveTextContent("D major");
    });

    it("hides the diminished ring with two rings", async () => {
      const user = userEvent.setup();
      render(<Harness />);
      await user.click(
        within(screen.getByRole("group", { name: "Rings" })).getByRole("button", {
          name: "Major + minor",
        }),
      );
      expect(diminished()).toHaveLength(0);
      expect(screen.getAllByRole("radio")).toHaveLength(24);
    });

    describe("circle of modes", () => {
      const ring = (mode: string) =>
        Array.from(document.querySelectorAll<SVGGElement>(`.circle__segment--${mode}`));
      const showModes = async () => {
        const user = userEvent.setup();
        render(<Harness />);
        await user.click(
          within(screen.getByRole("group", { name: "Rings" })).getByRole("button", {
            name: "Modes",
          }),
        );
        return user;
      };

      it("draws seven rings, brightest outside, with C major's modes at the top", async () => {
        await showModes();
        const modes = [
          "lydian",
          "ionian",
          "mixolydian",
          "dorian",
          "aeolian",
          "phrygian",
          "locrian",
        ];
        for (const mode of modes) expect(ring(mode)).toHaveLength(12);
        expect(modes.map((mode) => ring(mode)[0]?.textContent)).toEqual([
          "FIV S",
          "CI T",
          "GV D",
          "Dii",
          "Avi",
          "Eiii",
          "Bvii°",
        ]);
        expect(ring("lydian")[1]).toHaveTextContent(/^C$/);
        expect(ring("locrian")[6]).toHaveTextContent("E♯F");
        expect(ring("ionian")[0]).toHaveClass("is-selected");
        expect(ring("mixolydian")[0]).toHaveClass("is-block", "is-dominant");
        expect(ring("lydian")[0]).toHaveClass("is-block", "is-subdominant");
        expect(ring("dorian")[1]).not.toHaveClass("is-block");
      });

      it("makes every sector a radio and names the column in the legend", async () => {
        await showModes();
        expect(screen.getAllByRole("radio")).toHaveLength(84);
        expect(screen.getByRole("radio", { name: "D dorian" })).toHaveAttribute(
          "aria-checked",
          "false",
        );
        expect(screen.getByRole("radio", { name: "C locrian / B♯ locrian" })).toBeInTheDocument();
        expect(document.querySelectorAll(".circle__segment--diminished")).toHaveLength(0);
        expect(screen.getByText(/C's sector holds the seven modes/)).toHaveTextContent(
          "one per ring from lydian outside to locrian inside: F, C, G, D, A, E, B",
        );
        expect(screen.getByText(/C major's sector/)).toHaveTextContent(
          "F lydian (IV), C ionian (I), G mixolydian (V), D dorian (ii), A aeolian (vi), E phrygian (iii), B locrian (vii°)",
        );
      });

      it("outlines the modes on the tonic, one step counterclockwise per ring", async () => {
        const user = await showModes();
        const outlined = () =>
          Array.from(
            screen.getByTestId("parallel-modes").querySelectorAll<SVGPathElement>("path"),
          ).map((p) => Number(p.dataset.position));
        expect(outlined()).toEqual([1, 0, 11, 10, 9, 8, 7]);
        await user.click(screen.getByRole("radio", { name: "A minor" }));
        expect(heading()).toHaveTextContent("A minor");
        // A lydian has E major's notes (4), A locrian B♭ major's (10).
        expect(outlined()).toEqual([4, 3, 2, 1, 0, 11, 10]);
        expect(screen.getByText(/A minor's sector/)).toHaveTextContent("A aeolian (i)");
      });

      it("picks a mode: its own panel, its chords numbered from its tonic", async () => {
        const user = await showModes();
        await user.click(screen.getByRole("radio", { name: "D dorian" }));
        expect(heading()).toHaveTextContent("D dorian");
        expect(screen.getByRole("radio", { name: "D dorian" })).toHaveAttribute(
          "aria-checked",
          "true",
        );
        expect(screen.getByRole("radio", { name: "C major" })).toHaveAttribute(
          "aria-checked",
          "false",
        );
        expect(screen.getByText(/same notes as C major/)).toBeInTheDocument();
        expect(screen.getByText(/Against D minor it has ♮6 \(B\)/)).toBeInTheDocument();
        expect(listText("Notes in the scale")).toEqual(["D", "E", "F", "G", "A", "B", "C"]);
        expect(listText("Chords in the mode")).toEqual([
          "i Dm",
          "ii Em",
          "♭III F",
          "IV G",
          "v Am",
          "vi° B°",
          "♭VII C",
        ]);
        // The sector is numbered from D, and the outlines follow D.
        expect(ring("dorian")[0]).toHaveTextContent("Di");
        expect(ring("lydian")[0]).toHaveTextContent("F♭III");
        expect(ring("ionian")[0]).toHaveTextContent("C♭VII");
        expect(
          Array.from(
            screen.getByTestId("parallel-modes").querySelectorAll<SVGPathElement>("path"),
          ).map((p) => Number(p.dataset.position)),
        ).toEqual([3, 2, 1, 0, 11, 10, 9]);
        expect(screen.getByText(/D dorian's sector/)).toHaveTextContent("D dorian (i)");
        expect(document.querySelector(".circle__wheel")).toBeNull();

        await user.click(screen.getByRole("link", { name: "Open D dorian in Scales" }));
        await user.click(screen.getByRole("button", { name: "Show C major" }));
        expect(heading()).toHaveTextContent("C major");
      });

      it("picks a mode in another sector, and a key again from the key rings", async () => {
        const user = await showModes();
        await user.click(ring("phrygian")[2] as Element);
        expect(heading()).toHaveTextContent("F♯ phrygian");
        await user.click(screen.getByRole("radio", { name: "A major" }));
        expect(heading()).toHaveTextContent("A major");
      });

      it("keeps the spelling of the key at a position with two", async () => {
        const user = await showModes();
        await user.click(screen.getByRole("radio", { name: "F♯ major / G♭ major" }));
        await user.click(screen.getByRole("radio", { name: "G♯ dorian / A♭ dorian" }));
        expect(heading()).toHaveTextContent("G♯ dorian");
        await user.click(screen.getByRole("button", { name: "Show F♯ major" }));
        await user.click(
          within(screen.getByRole("group", { name: "Spelling" })).getByRole("button", {
            name: "G♭ major",
          }),
        );
        await user.click(screen.getByRole("radio", { name: "G♯ dorian / A♭ dorian" }));
        expect(heading()).toHaveTextContent("A♭ dorian");
      });

      it("moves between the rings and around the circle with the arrow keys", async () => {
        const user = await showModes();
        screen.getByRole("radio", { name: "C major" }).focus();
        await user.keyboard("{ArrowUp}");
        expect(heading()).toHaveTextContent("F lydian");
        expect(screen.getByRole("radio", { name: "F lydian" })).toHaveFocus();
        await user.keyboard("{ArrowUp}");
        expect(heading()).toHaveTextContent("F lydian");
        await user.keyboard("{ArrowDown}{ArrowDown}");
        expect(heading()).toHaveTextContent("G mixolydian");
        await user.keyboard("{ArrowRight}");
        expect(heading()).toHaveTextContent("D mixolydian");
        await user.keyboard("{ArrowDown}{ArrowDown}");
        expect(heading()).toHaveTextContent("E minor");
        expect(screen.getByRole("radio", { name: "E minor" })).toHaveFocus();
        await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
        expect(heading()).toHaveTextContent("F♯ locrian");
      });

      it("lets the mode go when the rings change", async () => {
        const user = await showModes();
        await user.click(screen.getByRole("radio", { name: "D dorian" }));
        await user.click(
          within(screen.getByRole("group", { name: "Rings" })).getByRole("button", {
            name: "Major + minor",
          }),
        );
        expect(heading()).toHaveTextContent("C major");
      });

      it("opens the key's chord on a mode's tonic when a click opens chords", async () => {
        const user = await showModes();
        await user.click(
          within(screen.getByRole("group", { name: "Clicking a chord" })).getByRole("button", {
            name: "Open chord",
          }),
        );
        await user.click(ring("phrygian")[0] as Element);
        expect(opened).toHaveBeenLastCalledWith(note("E"), "minor");
        await user.click(ring("locrian")[0] as Element);
        expect(opened).toHaveBeenLastCalledWith(note("B"), "diminished");
      });
    });

    it("shows only major keys with one ring, a minor key by its relative major", async () => {
      const user = userEvent.setup();
      render(<Harness />);
      await user.click(screen.getByRole("radio", { name: "A minor" }));
      await user.click(
        within(screen.getByRole("group", { name: "Rings" })).getByRole("button", {
          name: "Major",
        }),
      );
      expect(diminished()).toHaveLength(0);
      expect(screen.getAllByRole("radio")).toHaveLength(12);
      expect(screen.getByRole("radio", { name: "C major" })).toHaveAttribute(
        "aria-checked",
        "true",
      );
      expect(heading()).toHaveTextContent("A minor");

      screen.getByRole("radio", { name: "C major" }).focus();
      await user.keyboard("{ArrowDown}");
      expect(heading()).toHaveTextContent("A minor");
      await user.keyboard("{ArrowRight}");
      expect(heading()).toHaveTextContent("G major");
    });
  });

  it("moves around the circle with the arrow keys", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    screen.getByRole("radio", { name: "C major" }).focus();

    await user.keyboard("{ArrowRight}");
    expect(heading()).toHaveTextContent("G major");
    expect(screen.getByRole("radio", { name: "G major" })).toHaveFocus();

    await user.keyboard("{ArrowDown}");
    expect(heading()).toHaveTextContent("E minor");

    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(heading()).toHaveTextContent("D minor");
  });

  describe("the key's chords as a block", () => {
    type RingName = "major" | "minor" | "diminished";
    const sector = (ring: RingName, position: number) =>
      document.querySelector<SVGGElement>(
        ring === "diminished"
          ? `.circle__segment[data-ring="diminished"][data-position="${position}"]`
          : `.circle__segment[data-mode="${ring}"][data-position="${position}"]`,
      );
    const step = (ring: RingName, position: number) =>
      sector(ring, position)?.querySelector(".circle__step")?.textContent ?? null;
    const blockSteps = (ring: RingName) =>
      Array.from({ length: 12 }, (_, p) => step(ring, p)).filter((t) => t !== null);

    it("writes step numbers and functions on the seven chords of C major", () => {
      render(<Harness />);
      expect(step("major", 11)).toBe("IV S");
      expect(step("major", 0)).toBe("I T");
      expect(step("major", 1)).toBe("V D");
      expect(step("minor", 11)).toBe("ii");
      expect(step("minor", 0)).toBe("vi");
      expect(step("minor", 1)).toBe("iii");
      expect(step("diminished", 0)).toBe("vii°");
      expect(blockSteps("major")).toHaveLength(3);
      expect(blockSteps("minor")).toHaveLength(3);
      expect(blockSteps("diminished")).toHaveLength(1);
      expect(document.querySelectorAll(".is-harmonic")).toHaveLength(0);
    });

    it("moves the block with the key", async () => {
      const user = userEvent.setup();
      render(<Harness />);
      await user.click(screen.getByRole("radio", { name: "G major" }));
      expect(step("major", 1)).toBe("I T");
      expect(step("major", 0)).toBe("IV S");
      expect(step("major", 2)).toBe("V D");
      expect(step("diminished", 1)).toBe("vii°");
    });

    it("uses the shape of natural minor in a minor key and marks harmonic minor apart", async () => {
      const user = userEvent.setup();
      render(<Harness />);
      await user.click(screen.getByRole("radio", { name: "A minor" }));
      expect(step("minor", 0)).toBe("i T");
      expect(step("minor", 11)).toBe("iv S");
      expect(step("minor", 1)).toBe("v D");
      expect(step("major", 0)).toBe("III");
      expect(step("major", 11)).toBe("VI");
      expect(step("major", 1)).toBe("VII");
      expect(step("diminished", 0)).toBe("ii°");

      // E major (V) and G♯° (vii°) lie outside the block, with their own mark.
      expect(step("major", 4)).toBe("V");
      expect(step("diminished", 3)).toBe("vii°");
      expect(sector("major", 4)).toHaveClass("is-harmonic");
      expect(sector("diminished", 3)).toHaveClass("is-harmonic");
      expect(document.querySelectorAll(".is-harmonic")).toHaveLength(2);
      expect(screen.getByText(/Dashed: V and vii° of harmonic minor/)).toBeInTheDocument();
    });

    it("has the same block shape in all 24 keys", () => {
      const rings = ["major", "minor", "diminished"] as const;
      const modes: readonly KeyMode[] = ["major", "minor"];
      for (const mode of modes) {
        for (let position = 0; position < CIRCLE_OF_FIFTHS.length; position++) {
          const [k] = keysAt(position, mode);
          if (!k) throw new Error("no key");
          const { unmount } = render(<CircleOfFifths value={k} onChange={() => {}} />);
          const counts = rings.map(
            (ring) =>
              document.querySelectorAll(
                `.circle__segment${ring === "diminished" ? "--diminished" : `--${ring}`}.is-block:not(.is-harmonic)`,
              ).length,
          );
          expect(counts, `${k.tonic.letter} ${mode}`).toEqual([3, 3, 1]);
          expect(document.querySelectorAll(".is-harmonic")).toHaveLength(mode === "minor" ? 2 : 0);
          unmount();
        }
      }
    });

    it("carries the function in text, not only in colour", () => {
      render(<Harness />);
      const labels = Array.from(document.querySelectorAll(".circle__step")).map(
        (el) => el.textContent,
      );
      expect(labels.filter((t) => t?.endsWith(" T"))).toHaveLength(1);
      expect(labels.filter((t) => t?.endsWith(" S"))).toHaveLength(1);
      expect(labels.filter((t) => t?.endsWith(" D"))).toHaveLength(1);
      expect(screen.getByText("T tonic (I)")).toBeInTheDocument();
      expect(screen.getByText("S subdominant (IV)")).toBeInTheDocument();
      expect(screen.getByText("D dominant (V)")).toBeInTheDocument();
    });

    it("opens a chord of the block instead of selecting its key when asked", async () => {
      const user = userEvent.setup();
      render(<Harness />);
      await user.click(
        within(screen.getByRole("group", { name: "Clicking a chord" })).getByRole("button", {
          name: "Open chord",
        }),
      );
      await user.click(screen.getByRole("radio", { name: "G major" }));
      expect(opened).toHaveBeenLastCalledWith(note("G"), "major");
      expect(heading()).toHaveTextContent("C major");

      await user.click(screen.getByRole("radio", { name: "A minor" }));
      expect(opened).toHaveBeenLastCalledWith(note("A"), "minor");

      await user.click(sector("diminished", 0) as Element);
      expect(opened).toHaveBeenLastCalledWith(note("B"), "diminished");

      // D major is not one of C major's chords, so nothing opens.
      opened.mockClear();
      await user.click(screen.getByRole("radio", { name: "D major" }));
      expect(opened).not.toHaveBeenCalled();
    });

    it("opens the harmonic minor dominant, spelled as in the key", async () => {
      const user = userEvent.setup();
      render(<Harness />);
      await user.click(screen.getByRole("radio", { name: "A minor" }));
      await user.click(
        within(screen.getByRole("group", { name: "Clicking a chord" })).getByRole("button", {
          name: "Open chord",
        }),
      );
      await user.click(screen.getByRole("radio", { name: "E major" }));
      expect(opened).toHaveBeenLastCalledWith(note("E"), "major");
      await user.click(sector("diminished", 3) as Element);
      expect(opened).toHaveBeenLastCalledWith(note("G", 1), "diminished");
    });
  });

  describe("step ring", () => {
    const wheel = (container: HTMLElement) =>
      container.querySelector<SVGGElement>(".circle__wheel");
    const steps = (container: HTMLElement) =>
      [...container.querySelectorAll<SVGGElement>("[data-step]")].map((el) => ({
        roman: el.dataset.step,
        slot: Number(el.dataset.slot),
      }));

    it("is shown, and can be removed with the ring switch", async () => {
      const user = userEvent.setup();
      const { container } = render(<Harness />);
      expect(wheel(container)).not.toBeNull();
      const toggle = screen.getByRole("button", { name: "Step ring" });
      expect(toggle).toHaveAttribute("aria-pressed", "true");

      await user.click(toggle);
      expect(toggle).toHaveAttribute("aria-pressed", "false");
      expect(wheel(container)).toBeNull();
      // The other ring controls are unaffected.
      expect(container.querySelectorAll("[data-ring='diminished']")).toHaveLength(12);

      await user.click(toggle);
      expect(wheel(container)).not.toBeNull();
    });

    it("is off in the bare circle unless asked for", () => {
      const { container } = render(
        <CircleOfFifths value={key(note("C"), "major")} onChange={vi.fn()} />,
      );
      expect(wheel(container)).toBeNull();
    });

    it("lays the steps out around the top in C major", () => {
      const { container } = render(<Harness />);
      expect(wheel(container)).toHaveAttribute("data-position", "0");
      // In document order, from the key's own position on and then round to IV.
      expect(steps(container)).toEqual([
        { roman: "I", slot: 0 },
        { roman: "V", slot: 1 },
        { roman: "ii", slot: 2 },
        { roman: "vi", slot: 3 },
        { roman: "iii", slot: 4 },
        { roman: "vii°", slot: 5 },
        { roman: "IV", slot: 11 },
      ]);
    });

    const ALL_KEYS = CIRCLE_OF_FIFTHS.flat().flatMap((tonic) => [
      key(tonic, "major"),
      key(relativeKey(key(tonic, "major")).tonic, "minor"),
    ]);

    it.each(ALL_KEYS.map((k) => [formatKey(k), k] as const))(
      "points I at the tonic of %s",
      (_name, k) => {
        const { container } = render(<CircleOfFifths value={k} onChange={vi.fn()} stepRing />);
        const position = circlePosition(k);
        expect(wheel(container)).toHaveAttribute("data-position", String(position));
        expect(wheel(container)?.style.getPropertyValue("--turn")).toBe(`${position * 30}deg`);

        const all = steps(container);
        expect(all).toHaveLength(7);
        // The tonic step sits on the circle slot of the tonic's root.
        const tonic = all.find((s) => s.roman === (k.mode === "major" ? "I" : "i"));
        expect(tonic?.slot).toBe((pitchClass(k.tonic) * 7) % 12);
        // Every step is on the slot of its chord's root.
        const triads = diatonicTriads(k);
        expect(all.map((s) => s.roman).sort()).toEqual(triads.map((t) => t.roman).sort());
        for (const triad of triads) {
          const step = all.find((s) => s.roman === triad.roman);
          expect(step?.slot).toBe((pitchClass(triad.notes[0] as Note) * 7) % 12);
        }
      },
    );

    it("turns the shortest way round when the key changes", async () => {
      const user = userEvent.setup();
      const { container } = render(<Harness />);
      const turn = () => wheel(container)?.style.getPropertyValue("--turn");
      expect(turn()).toBe("0deg");

      // From C (0) to F (11) is one step counterclockwise, not 330° clockwise.
      await user.click(screen.getByRole("radio", { name: "F major" }));
      expect(turn()).toBe("-30deg");
      // And on to B♭ (10), then back round through C to G (1).
      await user.click(screen.getByRole("radio", { name: "B♭ major" }));
      expect(turn()).toBe("-60deg");
      await user.click(screen.getByRole("radio", { name: "G major" }));
      expect(turn()).toBe("30deg");
    });
  });

  describe("falling fifths", () => {
    const badges = (container: HTMLElement) =>
      Array.from(container.querySelectorAll<SVGGElement>(".circle__fall-badge")).map((b) => ({
        order: b.dataset.order,
        text: b.textContent,
      }));
    const toggle = () => screen.getByRole("button", { name: "Falling fifths" });

    it("is hidden until it is switched on", async () => {
      const user = userEvent.setup();
      const { container } = render(<Harness />);
      expect(toggle()).toHaveAttribute("aria-pressed", "false");
      expect(container.querySelector(".circle__fall")).toBeNull();
      expect(screen.queryByRole("button", { name: /^Play falling fifths/ })).toBeNull();

      await user.click(toggle());
      expect(toggle()).toHaveAttribute("aria-pressed", "true");
      expect(container.querySelectorAll(".circle__fall-arrow")).toHaveLength(3);
    });

    it("numbers vi ii V I in C major and explains the movement", async () => {
      const user = userEvent.setup();
      const { container } = render(<Harness />);
      await user.click(toggle());
      expect(badges(container)).toEqual([
        { order: "1", text: "1" },
        { order: "2", text: "2" },
        { order: "3", text: "3" },
        { order: "4", text: "4" },
      ]);
      const note = container.querySelector(".legend--fall")?.textContent ?? "";
      expect(note).toContain("vi Am → ii Dm → V G → I C");
      expect(note).toContain("counterclockwise");
      expect(note).toContain("fifth of the next");
    });

    it("puts the badges on the circle slots of the roots, one step counterclockwise each", async () => {
      const user = userEvent.setup();
      const { container } = render(<Harness />);
      await user.click(toggle());
      const centers = Array.from(container.querySelectorAll(".circle__fall-badge circle")).map(
        (c) => {
          const x = Number(c.getAttribute("cx"));
          const y = Number(c.getAttribute("cy"));
          return Math.round((Math.atan2(y, x) * 180) / Math.PI + 90 + 360) % 360;
        },
      );
      // A (3), D (2), G (1), C (0): 90°, 60°, 30°, 0° clockwise from the top.
      expect(centers).toEqual([90, 60, 30, 0]);
    });

    it("shows ii° V i in a minor key", async () => {
      const user = userEvent.setup();
      const { container } = render(<Harness />);
      await user.click(screen.getByRole("radio", { name: "A minor" }));
      await user.click(toggle());
      expect(badges(container)).toHaveLength(3);
      expect(container.querySelectorAll(".circle__fall-arrow")).toHaveLength(2);
      expect(container.querySelector(".legend--fall")?.textContent).toContain(
        "ii° B° → V E → i Am",
      );
    });

    it("plays the chain and stops when the key changes or it is hidden", async () => {
      const user = userEvent.setup();
      render(<Harness />);
      await user.click(toggle());
      audio.play.mockClear();
      audio.stop.mockClear();

      await user.click(screen.getByRole("button", { name: "Play falling fifths in Am, Dm, G, C" }));
      expect(audio.play).toHaveBeenCalledTimes(1);
      // One chord per step of the chain, each starting at its own time.
      const plan = (audio.play.mock.calls[0] as unknown as [{ start: number }[]])[0];
      expect(new Set(plan.map((n) => n.start)).size).toBe(4);

      audio.stop.mockClear();
      await user.click(screen.getByRole("radio", { name: "G major" }));
      expect(audio.stop).toHaveBeenCalled();

      audio.stop.mockClear();
      await user.click(toggle());
      expect(audio.stop).toHaveBeenCalled();
    });

    it("stops when the view is left", async () => {
      const user = userEvent.setup();
      const { unmount } = render(<Harness />);
      await user.click(toggle());
      audio.stop.mockClear();
      unmount();
      expect(audio.stop).toHaveBeenCalled();
    });
  });
});
