import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { navigate, parseRoute } from "./route";

const notesIn = (listName: string) =>
  within(screen.getByRole("list", { name: listName }))
    .getAllByRole("listitem")
    .map((item) => item.querySelector(".tone__note")?.textContent);

const chordNotes = () => notesIn("Notes in the chord");
const scaleNotes = () => notesIn("Notes in the scale");

/** Highlighted piano keys as "midi:role", sorted. */
const highlightedKeys = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-highlighted="true"]')]
    .map((key) => `${key.getAttribute("data-midi")}:${key.getAttribute("data-role")}`)
    .sort();

/** Highlighted guitar positions as "string/fret:role", sorted. */
const highlightedFrets = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-highlighted="true"]')]
    .map(
      (dot) =>
        `${dot.getAttribute("data-string")}/${dot.getAttribute("data-fret")}:${dot.getAttribute("data-role")}`,
    )
    .sort();

describe("App", () => {
  it("starts on C major", () => {
    const { container } = render(<App />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("C major");
    expect(chordNotes()).toEqual(["C", "E", "G"]);
    expect(
      screen.getByRole("img", { name: "Piano keyboard showing C major: C, E, G" }),
    ).toBeInTheDocument();
    expect(highlightedKeys(container)).toEqual(["60:root", "64:third", "67:fifth"]);
  });

  it("shows inversions on the piano with the bass marked", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    const inversions = within(screen.getByRole("group", { name: "Inversion" }));
    expect(inversions.getAllByRole("radio")).toHaveLength(3);
    expect(container.querySelector('[data-bass="true"]')?.getAttribute("data-midi")).toBe("60");

    await user.click(inversions.getByRole("radio", { name: "1st inversion" }));
    expect(highlightedKeys(container)).toEqual(["64:third", "67:fifth", "72:root"]);
    expect(container.querySelector('[data-bass="true"]')?.getAttribute("data-midi")).toBe("64");

    await user.click(inversions.getByRole("radio", { name: "2nd inversion" }));
    expect(container.querySelector('[data-bass="true"]')?.getAttribute("data-midi")).toBe("67");

    // A seventh chord has a third inversion; the inversion picker adapts to the chord.
    await user.click(screen.getByRole("button", { name: "7" }));
    expect(
      within(screen.getByRole("group", { name: "Inversion" })).getAllByRole("radio"),
    ).toHaveLength(4);
  });

  it("offers all 12 roots and the seven base chords", () => {
    render(<App />);
    expect(within(screen.getByRole("group", { name: "Root" })).getAllByRole("radio")).toHaveLength(
      12,
    );
    expect(
      within(screen.getByRole("group", { name: "Base chord" })).getAllByRole("radio"),
    ).toHaveLength(7);
  });

  it("shows each base chord as a symbol on the chosen root", async () => {
    const user = userEvent.setup();
    render(<App />);
    const symbolOf = (name: string) =>
      screen.getByRole("radio", { name }).closest("label")?.textContent;
    expect(symbolOf("Major")).toBe("C");
    expect(symbolOf("Suspended fourth")).toBe("Csus4");
    expect(symbolOf("Power chord")).toBe("C5");

    // Each chord gets its own root spelling: D♭ major but C♯ minor and C♯°.
    await user.click(screen.getByRole("radio", { name: "C♯/D♭" }));
    expect(symbolOf("Major")).toBe("D♭");
    expect(symbolOf("Minor")).toBe("C♯m");
    expect(symbolOf("Diminished")).toBe("C♯°");
  });

  describe("chord builder", () => {
    it("opens the chord that is typed in the chord symbol field", async () => {
      const user = userEvent.setup();
      render(<App />);
      const field = screen.getByRole("textbox", { name: "Chord symbol" });
      await user.clear(field);
      await user.type(field, "Dm7b5");
      await waitFor(() => expect(window.location.hash).toBe("#/D/diminished?with=7"));
      expect(chordNotes()).toEqual(["D", "F", "A♭", "C"]);
      // Changing the chord with the builder updates the field.
      await user.click(screen.getByRole("radio", { name: "Major" }));
      // The builder keeps the seventh and drops what no longer fits: D7.
      expect(field).toHaveValue("D7");
    });

    const quality = (name: string) => screen.queryByRole("button", { name });
    const group = (name: string) => screen.queryByRole("group", { name });
    const heading = () => screen.getByRole("heading", { level: 2 });

    it("offers only the qualities that fit the chord as it looks now", async () => {
      const user = userEvent.setup();
      render(<App />);
      // A plain major chord: no 9, 11 or 13 until there is a seventh.
      expect(quality("7")).toBeInTheDocument();
      expect(quality("9")).not.toBeInTheDocument();
      expect(quality("♭9")).not.toBeInTheDocument();

      await user.click(quality("7") as HTMLElement);
      expect(quality("9")).toBeInTheDocument();
      expect(quality("♭9")).toBeInTheDocument();
      expect(quality("maj7")).not.toBeInTheDocument(); // one seventh at a time
      expect(quality("add9")).not.toBeInTheDocument(); // added tones are for chords without a seventh
      expect(quality("6")).not.toBeInTheDocument();

      // On a minor chord ♭5 would make it diminished, so it is not offered.
      await user.click(screen.getByRole("radio", { name: "Minor" }));
      expect(quality("♭5")).not.toBeInTheDocument();
      expect(quality("♯9")).not.toBeInTheDocument();

      // On a diminished chord the seventh is either 7 or °7, and maj7 is not offered.
      await user.click(quality("7") as HTMLElement); // off again
      await user.click(screen.getByRole("radio", { name: "Diminished" }));
      expect(quality("°7")).toBeInTheDocument();
      expect(quality("maj7")).not.toBeInTheDocument();

      // Csus4 has the eleventh as its fourth.
      await user.click(screen.getByRole("radio", { name: "Suspended fourth" }));
      await user.click(quality("7") as HTMLElement);
      expect(quality("11")).not.toBeInTheDocument();
      expect(quality("13")).toBeInTheDocument();
    });

    it("has no qualities on a power chord, and hides groups with nothing to offer", async () => {
      const user = userEvent.setup();
      render(<App />);
      expect(group("Altered")).toBeInTheDocument();
      await user.click(screen.getByRole("radio", { name: "Diminished" }));
      expect(group("Sixth")).not.toBeInTheDocument();
      expect(group("Altered")).not.toBeInTheDocument();

      await user.click(screen.getByRole("radio", { name: "Power chord" }));
      for (const name of ["Seventh", "Sixth", "Extensions", "Altered", "Added"]) {
        expect(group(name)).not.toBeInTheDocument();
      }
      expect(screen.getByText("A power chord has no qualities to add.")).toBeInTheDocument();
      expect(chordNotes()).toEqual(["C", "G"]);
    });

    it("builds named chords from toggle buttons and names them", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(quality("7") as HTMLElement);
      expect(quality("7")).toHaveAttribute("aria-pressed", "true");
      expect(heading()).toHaveTextContent("C dominant seventh");
      expect(window.location.hash).toBe("#/C/major?with=7");

      await user.click(quality("♯9") as HTMLElement);
      expect(heading()).toHaveTextContent("C dominant seventh sharp nine");
      expect(window.location.hash).toBe("#/C/major?with=7,sharp9");

      await user.click(screen.getByRole("radio", { name: "Minor" }));
      expect(quality("♯9")).not.toBeInTheDocument();
      expect(heading()).toHaveTextContent("C minor seventh");

      await user.click(quality("7") as HTMLElement); // toggled off again
      expect(quality("7")).toHaveAttribute("aria-pressed", "false");
      expect(heading()).toHaveTextContent("C minor");
    });

    it("removes what depended on a quality with it", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(quality("7") as HTMLElement);
      await user.click(quality("9") as HTMLElement);
      await user.click(quality("♭13") as HTMLElement);
      expect(heading()).toHaveTextContent("C dominant ninth flat thirteen");

      await user.click(quality("7") as HTMLElement);
      expect(heading()).toHaveTextContent("C major");
      expect(quality("9")).not.toBeInTheDocument();
      expect(quality("♭13")).not.toBeInTheDocument();
    });

    it("builds a free combination and keeps it while the choice is made here", async () => {
      const user = userEvent.setup();
      const { container } = render(<App />);
      await user.click(quality("7") as HTMLElement);
      await user.click(quality("♭5") as HTMLElement);
      await user.click(quality("♭9") as HTMLElement);
      expect(heading()).toHaveTextContent("C7♭5♭9");
      expect(chordNotes()).toEqual(["C", "E", "G♭", "B♭", "D♭"]);
      expect(highlightedKeys(container)).toHaveLength(5);
      expect(window.location.hash).toBe("#/C/major?with=7,flat5,flat9");

      // It follows the root, and the inversions are those of the built chord.
      await user.click(screen.getByRole("radio", { name: "D" }));
      expect(heading()).toHaveTextContent("D7♭5♭9");
      expect(
        within(screen.getByRole("group", { name: "Inversion" })).getAllByRole("radio"),
      ).toHaveLength(4);
    });

    it("opens a recent free combination as the same chord", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(quality("7") as HTMLElement);
      await user.click(quality("♭5") as HTMLElement);
      await user.click(quality("♭9") as HTMLElement);
      expect(heading()).toHaveTextContent("C7♭5♭9");

      await user.click(screen.getByRole("radio", { name: "D" }));
      expect(heading()).toHaveTextContent("D7♭5♭9");
      await user.click(screen.getByRole("button", { name: "Open C7♭5♭9, Piano" }));
      expect(heading()).toHaveTextContent("C7♭5♭9");
      expect(quality("♭9")).toHaveAttribute("aria-pressed", "true");
      expect(window.location.hash).toBe("#/C/major?with=7,flat5,flat9");
    });

    it("shows a progression on its own tab and keeps it when switching tabs", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("tab", { name: "Progressions" }));
      expect(window.location.hash).toBe("#/progression/C/pop");
      await user.click(screen.getByRole("button", { name: /^12-bar blues:/ }));
      expect(window.location.hash).toBe("#/progression/C/blues");

      await user.click(screen.getByRole("tab", { name: "Chords" }));
      expect(window.location.hash).toBe("#/C/major");
      await user.click(screen.getByRole("tab", { name: "Progressions" }));
      expect(window.location.hash).toBe("#/progression/C/blues");
    });

    it("opens a progression link and a chord of it in the chord view", async () => {
      window.location.hash = "#/progression/Ab/pop";
      const user = userEvent.setup();
      render(<App />);
      expect(screen.getByRole("heading", { level: 2, name: /^I–V–vi–IV/ })).toHaveTextContent(
        "I–V–vi–IV in A♭ major",
      );
      await user.click(screen.getByRole("button", { name: /: open Fm in Chords$/ }));
      expect(window.location.hash).toBe("#/F/minor");
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("F minor");
    });

    it("keeps a free combination when switching tabs and back", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(quality("7") as HTMLElement);
      await user.click(quality("♭5") as HTMLElement);
      await user.click(quality("♭9") as HTMLElement);

      await user.click(screen.getByRole("tab", { name: "Circle of fifths" }));
      await user.click(screen.getByRole("tab", { name: "Chords" }));
      expect(heading()).toHaveTextContent("C7♭5♭9");
      expect(window.location.hash).toBe("#/C/major?with=7,flat5,flat9");
    });

    it("shows an opened free combination in an inversion and on the guitar", async () => {
      const user = userEvent.setup();
      window.history.replaceState(null, "", "#/C/major?with=7,flat5,flat9&inv=2&on=piano");
      render(<App />);
      expect(heading()).toHaveTextContent("C7♭5♭9");
      expect(screen.getByRole("radio", { name: "2nd inversion" })).toBeChecked();

      await user.click(screen.getByRole("radio", { name: "Fretboard" }));
      expect(window.location.hash).toBe("#/C/major?with=7,flat5,flat9");
      expect(heading()).toHaveTextContent("C7♭5♭9");
      expect(screen.queryByRole("img", { name: /^Piano keyboard/ })).not.toBeInTheDocument();
    });
  });

  it("shows a seventh chord with four tones", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await user.click(screen.getByRole("radio", { name: "A♯/B♭" }));
    await user.click(screen.getByRole("button", { name: "7" }));

    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("B♭ dominant seventh");
    expect(chordNotes()).toEqual(["B♭", "D", "F", "A♭"]);
    expect(highlightedKeys(container)).toEqual(["70:root", "74:third", "77:fifth", "80:seventh"]);
    expect(screen.getByText("Often left out")).toBeInTheDocument();
  });

  it("widens the keyboard for chords that reach past B5", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    expect(container.querySelectorAll("[data-midi]")).toHaveLength(24);

    await user.click(screen.getByRole("radio", { name: "B" }));
    await user.click(screen.getByRole("button", { name: "7" }));
    await user.click(screen.getByRole("button", { name: "13" }));
    expect(chordNotes()).toEqual(["B", "D♯", "F♯", "A", "C♯", "G♯"]);
    expect(container.querySelectorAll("[data-midi]")).toHaveLength(36);
    expect(highlightedKeys(container)).toEqual([
      "71:root",
      "75:third",
      "78:fifth",
      "81:seventh",
      "85:ninth",
      "92:thirteenth",
    ]);
  });

  it("switches between the piano and the guitar neck", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    expect(screen.getByRole("radio", { name: "Piano" })).toBeChecked();

    await user.click(screen.getByRole("radio", { name: "Fretboard" }));
    expect(screen.queryByRole("img", { name: /^Piano keyboard/ })).not.toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: "Guitar neck showing C major, shape 1 of 7, open position: x 3 2 0 1 0, fingers x 3 2 – 1 –",
      }),
    ).toBeInTheDocument();
    // Only the open C chord is marked, with the low E string muted.
    expect(highlightedFrets(container)).toEqual([
      "1/0:third",
      "2/1:root",
      "3/0:fifth",
      "4/2:third",
      "5/3:root",
    ]);
    expect(container.querySelector('[data-muted="6"]')).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Piano" }));
    expect(screen.queryByRole("img", { name: /^Guitar neck/ })).not.toBeInTheDocument();
    expect(highlightedKeys(container)).toEqual(["60:root", "64:third", "67:fifth"]);
  });

  it("shows the neck in another tuning and for the left hand, as set on the settings page", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/D/major?on=guitar";
    render(<App />);

    await user.click(screen.getByRole("tab", { name: "Settings" }));
    expect(window.location.hash).toBe("#/settings");
    expect(screen.getByRole("combobox", { name: "Preset" })).toHaveValue("guitar");
    await user.selectOptions(screen.getByRole("combobox", { name: "Preset" }), "guitarDropD");
    await user.click(screen.getByRole("radio", { name: "Left-handed" }));

    await user.click(screen.getByRole("tab", { name: "Chords" }));
    expect(
      screen.getByRole("img", {
        name: /^Left-handed guitar neck showing D major in Drop D tuning, shape 1 of/,
      }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe("#/D/major");

    // The setup follows a switch to a scale.
    await user.click(screen.getByRole("tab", { name: "Scales" }));
    expect(window.location.hash).toBe("#/D/scale/major");
  });

  it("steps through the chord shapes with the arrows", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await user.click(screen.getByRole("radio", { name: "Fretboard" }));
    const previous = screen.getByRole("button", { name: "Previous shape" });
    const next = screen.getByRole("button", { name: "Next shape" });
    expect(previous).toBeDisabled();
    expect(screen.getByText("Shape 1 of 7")).toBeInTheDocument();
    expect(screen.getByText("Open position")).toBeInTheDocument();

    // The second shape is a variant of the open chord, with G on the high E string.
    await user.click(next);
    expect(screen.getByText("Shape 2 of 7")).toBeInTheDocument();
    expect(screen.getByText("Open position")).toBeInTheDocument();
    expect(highlightedFrets(container)).toEqual([
      "1/3:fifth",
      "2/1:root",
      "3/0:fifth",
      "4/2:third",
      "5/3:root",
    ]);

    await user.click(next);
    expect(screen.getByText("Shape 3 of 7")).toBeInTheDocument();
    expect(screen.getByText("Frets 3–6")).toBeInTheDocument();
    expect(highlightedFrets(container)).toEqual([
      "1/3:fifth",
      "2/5:third",
      "3/5:root",
      "4/5:fifth",
      "5/3:root",
    ]);
    expect(previous).toBeEnabled();

    for (let i = 0; i < 4; i++) await user.click(next);
    expect(screen.getByText("Shape 7 of 7")).toBeInTheDocument();
    expect(next).toBeDisabled();

    await user.click(previous);
    expect(screen.getByText("Shape 6 of 7")).toBeInTheDocument();
  });

  it("stays in the same area of the neck when the chord changes", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("radio", { name: "Fretboard" }));
    await user.click(screen.getByRole("button", { name: "Next shape" }));
    await user.click(screen.getByRole("button", { name: "Next shape" }));
    expect(screen.getByText("Frets 3–6")).toBeInTheDocument();

    // D major has shapes at frets 1, 2, 5, 7, 10 and 12; fret 2 is closest to 3.
    await user.click(screen.getByRole("radio", { name: "D" }));
    expect(
      screen.getByRole("img", {
        name: "Guitar neck showing D major, shape 2 of 6, frets 2–5: x 5 4 2 3 2, fingers x 4 3 1 2 1",
      }),
    ).toBeInTheDocument();
  });

  it("spells E♭ minor with flats on the guitar neck", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await user.click(screen.getByRole("radio", { name: "Fretboard" }));
    await user.click(screen.getByRole("radio", { name: "D♯/E♭" }));
    await user.click(screen.getByRole("radio", { name: "Minor" }));

    expect(
      screen.getByRole("img", {
        name: "Guitar neck showing E♭ minor, shape 1 of 4, frets 1–4: x x 1 3 4 2, fingers x x 1 3 4 2",
      }),
    ).toBeInTheDocument();
    const notes = [...container.querySelectorAll('[data-highlighted="true"]')].map(
      (dot) => dot.textContent,
    );
    expect(notes).toEqual(["G♭", "E♭", "B♭", "E♭"]);
  });

  it("spells E♭ minor with flats", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await user.click(screen.getByRole("radio", { name: "D♯/E♭" }));
    await user.click(screen.getByRole("radio", { name: "Minor" }));

    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("E♭ minor");
    expect(chordNotes()).toEqual(["E♭", "G♭", "B♭"]);
    expect(highlightedKeys(container)).toEqual(["63:root", "66:third", "70:fifth"]);
  });

  it("spells the C♯/D♭ key as D♭ major but C♯ minor", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("radio", { name: "C♯/D♭" }));
    expect(chordNotes()).toEqual(["D♭", "F", "A♭"]);

    await user.click(screen.getByRole("radio", { name: "Minor" }));
    expect(chordNotes()).toEqual(["C♯", "E", "G♯"]);
  });

  it("switches between the chord and circle of fifths tabs", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole("tab", { name: "Chords" })).toHaveAttribute("aria-selected", "true");

    await user.click(screen.getByRole("tab", { name: "Circle of fifths" }));
    expect(screen.getByRole("tab", { name: "Circle of fifths" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getAllByRole("tabpanel")[0]).toHaveAccessibleName("Circle of fifths");
    expect(screen.getByRole("radiogroup", { name: /Circle of fifths/ })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Root" })).not.toBeInTheDocument();

    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Scales" })).toHaveFocus();
    expect(screen.getByRole("group", { name: "Scale" })).toBeInTheDocument();
  });

  it("keeps the root when moving between the chords and scales tabs", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("radio", { name: "D" }));
    await user.click(screen.getByRole("tab", { name: "Scales" }));
    expect(window.location.hash).toBe("#/D/scale/major");
    await user.click(screen.getByRole("tab", { name: "Circle of fifths" }));
    await user.click(screen.getByRole("tab", { name: "Chords" }));
    expect(window.location.hash).toBe("#/D/major");
  });

  it("opens a diatonic chord from the circle in the chord tab", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("tab", { name: "Circle of fifths" }));
    await user.click(screen.getByRole("radio", { name: "A minor" }));
    await user.click(screen.getByRole("button", { name: /: open B° in Chords$/ }));

    expect(screen.getByRole("tab", { name: "Chords" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("B diminished");
    expect(chordNotes()).toEqual(["B", "D", "F"]);
    expect(window.location.hash).toBe("#/B/diminished");
  });

  it("opens the key-signature quiz from its tab and from its link", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("tab", { name: "Practice" }));
    // The quiz puts the seed of its set in the link.
    expect(window.location.hash).toMatch(/^#\/quiz\?seed=\d+$/);
    expect(screen.getByRole("heading", { level: 2, name: "Key signatures" })).toBeInTheDocument();
    expect(screen.getByText(/^(How many|Which)/)).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Chords" }));
    expect(screen.queryByText("Nothing answered yet.")).toBeNull();
  });

  it("opens the key-signature quiz from a link with a seed and options, and keeps them", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/quiz?seed=5&keys=minor&upto=2";
    render(<App />);
    expect(screen.getByRole("tab", { name: "Practice" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("radio", { name: "Minor" })).toBeChecked();
    expect(screen.getByText(/^Set 5, 10 questions\./)).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Major" }));
    expect(window.location.hash).toBe("#/quiz?seed=5&keys=major&upto=2");
    await user.selectOptions(screen.getByRole("combobox", { name: /Signatures/ }), "7");
    expect(window.location.hash).toBe("#/quiz?seed=5&keys=major");
  });

  it("opens the Tonnetz from its tab, moves with L and keeps the triad across tabs", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("tab", { name: "Tonnetz" }));
    expect(window.location.hash).toBe("#/tonnetz/C/major");
    expect(screen.getByRole("heading", { level: 2, name: "Tonnetz" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /L, leading tone: E minor$/ }));
    expect(window.location.hash).toBe("#/tonnetz/E/minor");
    await user.click(screen.getByRole("tab", { name: "Chords" }));
    await user.click(screen.getByRole("tab", { name: "Tonnetz" }));
    expect(window.location.hash).toBe("#/tonnetz/E/minor");
  });

  it("keeps the Tonnetz chain and marked key when you move", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/tonnetz/C/major";
    render(<App />);
    await user.click(screen.getByRole("button", { name: /^PL cycle/ }));
    expect(window.location.hash).toBe("#/tonnetz/C/major?chain=PLPLPL");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Mark the chords of a key" }),
      "D minor",
    );
    await user.click(screen.getByRole("button", { name: /L, leading tone: E minor$/ }));
    expect(window.location.hash).toBe("#/tonnetz/E/minor?chain=PLPLPL&key=D-minor");
    await user.click(screen.getByRole("button", { name: "Clear chain" }));
    expect(window.location.hash).toBe("#/tonnetz/E/minor?key=D-minor");
  });

  it("opens a Tonnetz triad as a chord", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/tonnetz/A/minor";
    render(<App />);
    expect(screen.getByRole("tab", { name: "Tonnetz" })).toHaveAttribute("aria-selected", "true");
    await user.click(screen.getByRole("button", { name: "Open Am as a chord" }));
    expect(window.location.hash).toBe("#/A/minor");
  });

  it("opens the spelling drill from its link and keeps the seed", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/quiz/spelling?seed=5&groups=triads";
    render(<App />);
    expect(screen.getByRole("tab", { name: "Practice" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { level: 2, name: "Spelling" })).toBeInTheDocument();
    expect(screen.getByText(/^Spell /)).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Sevenths" })).not.toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "Sevenths" }));
    expect(window.location.hash).toBe("#/quiz/spelling?seed=5&groups=triads,sevenths");
  });

  it("keeps the guitar and its pressed frets in the chord finder link and across tabs", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("tab", { name: "What chord is this?" }));
    await user.click(screen.getByRole("radio", { name: "Fretboard" }));
    const fret = (string: number, n: number) =>
      document.querySelector<HTMLButtonElement>(
        `.fret-picker__cell[data-string="${string}"][data-fret="${n}"]`,
      )!;
    await user.click(fret(5, 3));
    await user.click(fret(4, 2));
    expect(window.location.hash).toBe("#/identify?neck=1&frets=4.2,5.3");
    await user.click(screen.getByRole("radio", { name: "13–24" }));
    expect(window.location.hash).toBe("#/identify?neck=1&frets=4.2,5.3&from=13");

    await user.click(screen.getByRole("tab", { name: "Circle of fifths" }));
    await user.click(screen.getByRole("tab", { name: "What chord is this?" }));
    expect(window.location.hash).toBe("#/identify?neck=1&frets=4.2,5.3&from=13");
    await user.click(screen.getByRole("radio", { name: "1–12" }));
    expect(fret(5, 3)).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps the progression finder's keywords and tonality in the link", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/progression/C/pop";
    render(<App />);
    const keywords = within(screen.getByRole("group", { name: "Keywords" }));
    await user.click(keywords.getByRole("button", { name: "jazz" }));
    expect(window.location.hash).toBe("#/progression/C/pop?tags=jazz");
    await user.click(screen.getByRole("radio", { name: "Dorian" }));
    expect(window.location.hash).toBe("#/progression/C/pop?tags=jazz&in=dorian");
    await user.click(keywords.getByRole("button", { name: "jazz" }));
    expect(window.location.hash).toBe("#/progression/C/pop?in=dorian");
  });

  it("keeps the half-diminished leading-tone chords in the link, with the filter", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/progression/C/pop?tags=jazz";
    render(<App />);
    const kind = within(screen.getByRole("group", { name: "Leading-tone chord type" }));
    await user.click(kind.getByRole("button", { name: "Half-diminished ø7" }));
    expect(window.location.hash).toBe("#/progression/C/pop?tags=jazz&lt=half");
    const chords = within(screen.getByRole("list", { name: "Secondary leading-tone chords" }));
    expect(chords.getByText("viiø7/V")).toBeInTheDocument();
    // Filtering keeps the choice.
    await user.click(screen.getByRole("radio", { name: "Dorian" }));
    expect(window.location.hash).toBe("#/progression/C/pop?tags=jazz&in=dorian&lt=half");
    await user.click(kind.getByRole("button", { name: "Diminished °7" }));
    expect(window.location.hash).toBe("#/progression/C/pop?tags=jazz&in=dorian");
  });

  it("opens a link with the half-diminished leading-tone chords chosen", () => {
    window.location.hash = "#/progression/C/pop?lt=half";
    render(<App />);
    const kind = within(screen.getByRole("group", { name: "Leading-tone chord type" }));
    expect(kind.getByRole("button", { name: "Half-diminished ø7" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("opens a shared progression link with its filter in place", () => {
    window.location.hash = "#/progression/C/pop?tags=jazz,banana&in=major";
    render(<App />);
    const keywords = within(screen.getByRole("group", { name: "Keywords" }));
    expect(keywords.getByRole("button", { name: "jazz" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/^Tonality: major/)).toBeInTheDocument();
    const names = within(screen.getByRole("list", { name: "Progressions" }))
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label") ?? "");
    expect(names.length).toBeGreaterThan(0);
    expect(names.every((n) => n.includes(", Major · "))).toBe(true);
  });

  it("sends a pivot chord to the builder, after the progression in the same key", async () => {
    const user = userEvent.setup();
    const send = async (hash: string, name: string) => {
      act(() => navigate(parseRoute(hash)));
      await user.click(screen.getByRole("tab", { name: "Nearby keys" }));
      await user.click(screen.getByRole("button", { name }));
    };
    window.location.hash = "#/circle/C/major";
    render(<App />);
    // Nothing is built yet: start from the tonic.
    await send("#/circle/C/major", "+ Builder: add Am to the progression in C major");
    expect(window.location.hash).toBe("#/build/C/major?c=1,6");
    // The same key goes on from there.
    await send("#/circle/C/major", "+ Builder: add Em7 to the progression in C major");
    expect(window.location.hash).toBe("#/build/C/major?c=1,6,3s");
    // Another key starts over.
    await send("#/circle/A/minor", "+ Builder: add C to the progression in A minor");
    expect(window.location.hash).toBe("#/build/A/minor?c=1,3");
  });

  it("keeps the Camelot wheel in the circle link while keys change", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/circle/C/major";
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Camelot wheel" }));
    expect(window.location.hash).toBe("#/circle/C/major?camelot=1");
    const field = screen.getByRole("textbox", { name: "Go to Camelot code" });
    await user.clear(field);
    await user.type(field, "4A");
    expect(window.location.hash).toBe("#/circle/F/minor?camelot=1");
    await user.click(screen.getByRole("radio", { name: "G major" }));
    expect(window.location.hash).toBe("#/circle/G/major?camelot=1");
    await user.click(screen.getByRole("button", { name: "Camelot wheel" }));
    expect(window.location.hash).toBe("#/circle/G/major");
  });

  it("keeps the key panel's topic and the mirror axis in the circle link", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/circle/C/major";
    render(<App />);
    await user.click(screen.getByRole("tab", { name: "Negative harmony" }));
    expect(window.location.hash).toBe("#/circle/C/major?topic=mirror");
    await user.click(screen.getByRole("button", { name: "At the tonic" }));
    expect(window.location.hash).toBe("#/circle/C/major?topic=mirror&axis=tonic");
    // A new key keeps both.
    await user.click(screen.getByRole("radio", { name: "G major" }));
    expect(window.location.hash).toBe("#/circle/G/major?topic=mirror&axis=tonic");
    const list = within(screen.getByRole("list", { name: "Negative chords" }));
    expect(list.getAllByRole("listitem")[0]).toHaveTextContent("G → Cm");
    await user.click(screen.getByRole("button", { name: "Between tonic and fifth" }));
    expect(window.location.hash).toBe("#/circle/G/major?topic=mirror");
    await user.click(screen.getByRole("tab", { name: "Chords in the key" }));
    expect(window.location.hash).toBe("#/circle/G/major");
  });

  it("opens a shared circle link on its topic and axis", () => {
    window.location.hash = "#/circle/C/major?topic=mirror&axis=root";
    render(<App />);
    expect(screen.getByRole("tab", { name: "Negative harmony" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("button", { name: "Around each chord's root" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("keeps a mirrored progression in the link, with the filter", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/progression/C/pop?tags=jazz";
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Mirror the progression" }));
    expect(window.location.hash).toBe("#/progression/C/pop?tags=jazz&mirror=fifth");
    const mirrored = within(screen.getByRole("list", { name: "Mirrored chords" }));
    expect(mirrored.getAllByRole("listitem")[0]).toHaveTextContent("C → Cm");
    const section = screen.getByRole("region", { name: /Negative harmony/ });
    await user.click(within(section).getByRole("button", { name: "Around each chord's root" }));
    expect(window.location.hash).toBe("#/progression/C/pop?tags=jazz&mirror=root");
    await user.click(screen.getByRole("radio", { name: "Dorian" }));
    expect(window.location.hash).toBe("#/progression/C/pop?tags=jazz&in=dorian&mirror=root");
    await user.click(screen.getByRole("button", { name: "Mirror the progression" }));
    expect(window.location.hash).toBe("#/progression/C/pop?tags=jazz&in=dorian");
  });

  it("opens the pressed keys of a shared chord finder link", () => {
    window.location.hash = "#/identify?keys=57,60,64,67";
    render(<App />);
    expect(screen.getByRole("tab", { name: "What chord is this?" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("button", { name: "A3" })).toHaveAttribute("aria-pressed", "true");
    expect(document.querySelector(".suggestion__symbol")).toHaveTextContent("Am7");
  });

  it("writes the keys of a MIDI keyboard to the chord finder link", async () => {
    const user = userEvent.setup();
    const input = { name: "Test Keys", onmidimessage: null as ((e: unknown) => void) | null };
    const access = { inputs: { values: () => [input][Symbol.iterator]() }, onstatechange: null };
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: async () => access,
      configurable: true,
    });
    try {
      window.location.hash = "#/identify";
      render(<App />);
      await user.click(screen.getByRole("button", { name: "Connect a MIDI keyboard" }));
      await screen.findByText("Connected: Test Keys");
      for (const midi of [62, 65, 69]) {
        act(() => input.onmidimessage?.({ data: new Uint8Array([0x90, midi, 90]) }));
      }
      await user.click(screen.getByRole("button", { name: "Use these keys" }));
      expect(window.location.hash).toBe("#/identify?keys=62,65,69");
    } finally {
      delete (navigator as unknown as Record<string, unknown>).requestMIDIAccess;
    }
  });

  it("finds a chord from pressed keys and opens it in the chord tab", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("tab", { name: "What chord is this?" }));
    expect(window.location.hash).toBe("#/identify");

    // The pressed keys survive a visit to another tab.
    await user.click(screen.getByRole("button", { name: "E4" }));
    await user.click(screen.getByRole("button", { name: "G4" }));
    expect(window.location.hash).toBe("#/identify?keys=64,67");
    await user.click(screen.getByRole("tab", { name: "Circle of fifths" }));
    await user.click(screen.getByRole("tab", { name: "What chord is this?" }));
    expect(screen.getByRole("button", { name: "E4" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "C5" }));
    await user.click(screen.getByRole("button", { name: /^C\/E/ }));

    expect(screen.getByRole("tab", { name: "Chords" })).toHaveAttribute("aria-selected", "true");
    expect(chordNotes()).toEqual(["C", "E", "G"]);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("C/E");
    expect(window.location.hash).toBe("#/C/major?inv=1");
  });

  it("moves the chord down an octave on the piano and onto the bass clef", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await user.click(screen.getByRole("radio", { name: "C3" }));
    expect(window.location.hash).toBe("#/C/major?oct=3");
    expect(highlightedKeys(container)).toEqual(["48:root", "52:third", "55:fifth"]);
    const clefs = [...container.querySelectorAll(".staff .staff__clef-group")].map(
      (g) => (g as SVGElement).dataset.clef,
    );
    expect(clefs).toEqual(["bass"]);
    await user.click(screen.getByRole("radio", { name: "C4 (middle C)" }));
    expect(window.location.hash).toBe("#/C/major");
  });

  it("shows B major across the octave break", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await user.click(screen.getByRole("radio", { name: "B" }));

    expect(chordNotes()).toEqual(["B", "D♯", "F♯"]);
    expect(highlightedKeys(container)).toEqual(["71:root", "75:third", "78:fifth"]);
  });

  describe("tritone substitute", () => {
    it("shows the substitute under a dominant seventh and opens it", async () => {
      const user = userEvent.setup();
      render(<App />);
      expect(screen.queryByRole("heading", { name: "Tritone substitute" })).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "7" }));
      expect(screen.getByRole("heading", { name: "Tritone substitute" })).toBeInTheDocument();
      const text = screen.getByText(/can stand in for C7/);
      expect(text).toHaveTextContent("F♯7");
      expect(text).toHaveTextContent("E–B♭");
      expect(text).toHaveTextContent("A♯–E");

      await user.click(screen.getByRole("button", { name: "Open F♯7" }));
      expect(window.location.hash).toBe("#/Fs/major?with=7");
      expect(chordNotes()).toEqual(["F♯", "A♯", "C♯", "E"]);
      // The substitute has a substitute of its own: the original.
      expect(screen.getByRole("button", { name: "Open C7" })).toBeInTheDocument();
    });

    it("disappears once the chord is not a dominant seventh variant any more", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("button", { name: "7" }));
      expect(screen.getByRole("heading", { name: "Tritone substitute" })).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "♭5" }));
      expect(screen.queryByRole("heading", { name: "Tritone substitute" })).not.toBeInTheDocument();
    });
  });

  describe("chords and scales that fit", () => {
    it("opens a scale that fits the chord, on the same root", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("button", { name: "7" }));
      expect(screen.getByRole("heading", { name: "Scales that fit" })).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "C Lydian dominant" }));
      expect(window.location.hash).toBe("#/C/scale/lydianDominant?over=C-major&overw=7");
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
        "C lydian dominant scale",
      );
      expect(scaleNotes()).toEqual(["C", "D", "E", "F♯", "G", "A", "B♭"]);
    });

    it("marks the chord's tones in the scale until the scale or the tonic changes", async () => {
      const user = userEvent.setup();
      window.location.hash = "#/C/major?with=7&on=piano";
      const { container } = render(<App />);
      const marks = () =>
        [...container.querySelectorAll(".piano .key[data-mark]")].map((k) =>
          k.getAttribute("data-mark"),
        );
      const open = () => user.click(screen.getByRole("button", { name: "C Mixolydian" }));

      await open();
      // The keyboard shows the tonic at both ends.
      expect(marks()).toHaveLength(5);
      expect([...new Set(marks())].sort()).toEqual(["3", "5", "R", "♭7"]);
      const text = /Marked with squares, the tones of C7: C \(R\), E \(3\), G \(5\), B♭ \(♭7\)\./;
      expect(screen.getByText(text)).toBeInTheDocument();

      // What the keys say and the instrument do not matter to the marks.
      await user.click(screen.getByRole("radio", { name: "Intervals" }));
      expect(marks()).toHaveLength(5);
      await user.click(screen.getByRole("radio", { name: "Fretboard" }));
      expect(container.querySelectorAll(".fret-dot[data-mark]").length).toBeGreaterThan(0);
      await user.click(screen.getByRole("radio", { name: "Piano" }));

      // Another scale, another tonic, or the button: the marks go.
      await user.click(screen.getByRole("radio", { name: /^Lydian$/ }));
      expect(marks()).toEqual([]);
      expect(window.location.hash).not.toContain("over");
      window.history.back();
      await screen.findByText(text);
      await user.click(screen.getByRole("radio", { name: "D" }));
      expect(marks()).toEqual([]);
      window.history.back();
      await screen.findByText(text);
      await user.click(screen.getByRole("button", { name: "Stop marking" }));
      expect(marks()).toEqual([]);
    });

    it("goes back from the scale to the marked chord", async () => {
      const user = userEvent.setup();
      window.location.hash = "#/C/scale/altered?on=piano&over=C-major&overw=7";
      render(<App />);
      expect(screen.getByText(/Not in the scale: G \(5\)\./)).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Back to C7" }));
      expect(window.location.hash).toBe("#/C/major?with=7");
    });

    it("gives nothing away with the labels hidden", () => {
      window.location.hash = "#/C/scale/mixolydian?on=piano&over=C-major&overw=7&show=none";
      const { container } = render(<App />);
      expect(container.querySelectorAll(".piano .key__mark")).toHaveLength(5);
      expect(container.querySelectorAll(".piano .key__mark text")).toHaveLength(0);
      expect(screen.getByText("The tones of C7 are marked with squares.")).toBeInTheDocument();
      expect(
        screen.getByRole("img", { name: /tone labels hidden\. Tones of C7 are marked$/ }),
      ).toBeInTheDocument();
    });

    it("opens a chord built on a degree of the scale", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("tab", { name: "Scales" }));
      expect(screen.getByRole("heading", { name: "Chords that fit" })).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Am7" }));
      expect(window.location.hash).toBe("#/A/minor?with=7");
      expect(chordNotes()).toEqual(["A", "C", "E", "G"]);
    });

    it("lists the chords on each note of a pentatonic scale, and opens one", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("tab", { name: "Scales" }));
      await user.click(screen.getByRole("radio", { name: "Major pentatonic" }));
      expect(screen.getByRole("heading", { name: "Chords that fit" })).toBeInTheDocument();
      expect(screen.getByText("No chord fits on E")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "C6/9" }));
      expect(window.location.hash).toMatch(/^#\/C\//);
      expect(chordNotes()).toEqual(["C", "E", "G", "A", "D"]);
    });
  });

  describe("scales", () => {
    it("switches to the major scale on the same root", async () => {
      const user = userEvent.setup();
      const { container } = render(<App />);
      await user.click(screen.getByRole("tab", { name: "Scales" }));

      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("C major scale");
      expect(scaleNotes()).toEqual(["C", "D", "E", "F", "G", "A", "B"]);
      expect(screen.queryByRole("group", { name: "Qualities" })).not.toBeInTheDocument();
      expect(
        within(screen.getByRole("group", { name: "Scale" })).getAllByRole("radio"),
      ).toHaveLength(28);
      expect(
        within(screen.getByRole("group", { name: "Tonic" })).getAllByRole("radio"),
      ).toHaveLength(12);
      expect(
        screen.getByRole("img", {
          name: "Piano keyboard showing C major scale: C, D, E, F, G, A, B, C",
        }),
      ).toBeInTheDocument();
      expect(highlightedKeys(container)).toEqual([
        "60:degree-1",
        "62:degree-2",
        "64:degree-3",
        "65:degree-4",
        "67:degree-5",
        "69:degree-6",
        "71:degree-7",
        "72:degree-8",
      ]);
    });

    it("shows E♭ natural minor with flats", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("tab", { name: "Scales" }));
      await user.click(screen.getByRole("radio", { name: "D♯/E♭" }));
      await user.click(screen.getByRole("radio", { name: "Natural minor (Aeolian)" }));

      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("E♭ natural minor scale");
      expect(scaleNotes()).toEqual(["E♭", "F", "G♭", "A♭", "B♭", "C♭", "D♭"]);
    });

    it("comes back to the same seventh chord after looking at its scale", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("radio", { name: "Minor" }));
      await user.click(screen.getByRole("button", { name: "7" }));
      await user.click(screen.getByRole("tab", { name: "Scales" }));
      expect(screen.getByRole("radio", { name: "Natural minor (Aeolian)" })).toBeChecked();

      await user.click(screen.getByRole("tab", { name: "Chords" }));
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("C minor seventh");
    });

    it("keeps root and major/minor when switching between chord and scale", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("radio", { name: "A" }));
      await user.click(screen.getByRole("radio", { name: "Minor" }));
      await user.click(screen.getByRole("tab", { name: "Scales" }));

      expect(screen.getByRole("radio", { name: "Natural minor (Aeolian)" })).toBeChecked();
      expect(scaleNotes()).toEqual(["A", "B", "C", "D", "E", "F", "G"]);

      await user.click(screen.getByRole("radio", { name: "Major (Ionian)" }));
      await user.click(screen.getByRole("tab", { name: "Chords" }));
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("A major");
      expect(chordNotes()).toEqual(["A", "C♯", "E"]);
    });

    it("finds the scales that hold some notes, and opens one", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("tab", { name: "Scales" }));
      await user.click(screen.getByRole("radio", { name: "Find from notes" }));
      expect(window.location.hash).toBe("#/scale-finder");
      expect(screen.getByRole("tab", { name: "Scales" })).toHaveAttribute("aria-selected", "true");

      const notes = screen.getByRole("group", { name: "Notes" });
      for (const name of ["A", "C", "E"]) {
        await user.click(within(notes).getByRole("button", { name: new RegExp(`^${name}( |$)`) }));
      }
      expect(window.location.hash).toBe("#/scale-finder?notes=9,0,4");
      // A was picked first, so the A scales lead: A minor pentatonic has A, C and E and two more.
      const first = document.querySelector(".suggestion__symbol");
      expect(first).toHaveTextContent("A minor pentatonic");

      await user.click(first!.closest("button")!);
      expect(window.location.hash).toBe("#/A/scale/minorPentatonic");
      expect(scaleNotes()).toEqual(["A", "C", "D", "E", "G"]);

      // Back to the finder, the notes are still there.
      await user.click(screen.getByRole("radio", { name: "Find from notes" }));
      expect(window.location.hash).toBe("#/scale-finder?notes=9,0,4");
    });

    it("keeps the scale a chord is held against in the link", async () => {
      const user = userEvent.setup();
      window.location.hash = "#/C/major7?on=piano";
      render(<App />);
      await user.click(screen.getByRole("button", { name: "Compare with a scale" }));
      expect(window.location.hash).toBe("#/C/major?with=maj7&vsscale=C-major");
      await user.selectOptions(screen.getByLabelText("Scale"), "dorian");
      expect(window.location.hash).toBe("#/C/major?with=maj7&vsscale=C-dorian");
      expect(screen.getByText(/2 of 4 tones of Cmaj7 are in C dorian scale/)).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Stop comparing with a scale" }));
      expect(window.location.hash).toBe("#/C/major?with=maj7");
    });

    it("picks the scale finder's notes on the piano and lets any of them be the tonic", async () => {
      const user = userEvent.setup();
      window.location.hash = "#/scale-finder";
      render(<App />);
      await user.click(screen.getByRole("radio", { name: "Piano" }));
      for (const key of ["D4", "F4", "A5"]) {
        await user.click(screen.getByRole("button", { name: key }));
      }
      expect(window.location.hash).toBe("#/scale-finder?notes=2,5,9");
      // A picked note shows pressed in both octaves.
      expect(screen.getByRole("button", { name: "A4" })).toHaveAttribute("aria-pressed", "true");
      expect(document.querySelector(".suggestion__symbol")?.textContent).toMatch(/^D /);

      await user.click(screen.getByRole("radio", { name: "F" }));
      expect(window.location.hash).toBe("#/scale-finder?notes=2,5,9&tonic=5");
      expect(document.querySelector(".suggestion__symbol")?.textContent).toMatch(/^F /);

      // Letting go of another note keeps the chosen tonic; letting go of the tonic drops it.
      await user.click(screen.getByRole("button", { name: "A4" }));
      expect(window.location.hash).toBe("#/scale-finder?notes=2,5&tonic=5");
      await user.click(screen.getByRole("button", { name: "F4" }));
      expect(window.location.hash).toBe("#/scale-finder?notes=2");
    });

    it("picks the scale finder's notes on the neck, marking every place they sound", async () => {
      const user = userEvent.setup();
      window.location.hash = "#/scale-finder?notes=4&tonic=4";
      render(<App />);
      await user.click(screen.getByRole("radio", { name: "Fretboard" }));
      // E sounds on both open E strings, among other places.
      for (const name of ["String 1, open, E", "String 6, open, E", "String 2, fret 5, E"]) {
        expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
      }
      await user.click(screen.getByRole("button", { name: "String 5, fret 2, B" }));
      expect(window.location.hash).toBe("#/scale-finder?notes=4,11&tonic=4");
      expect(screen.getByRole("button", { name: "String 2, open, B" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      // Pressing any place of a picked note lets go of the note.
      await user.click(screen.getByRole("button", { name: "String 2, open, B" }));
      expect(window.location.hash).toBe("#/scale-finder?notes=4&tonic=4");
    });

    it("writes the notes of a MIDI keyboard to the scale finder link", async () => {
      const user = userEvent.setup();
      const input = { name: "Test Keys", onmidimessage: null as ((e: unknown) => void) | null };
      const access = { inputs: { values: () => [input][Symbol.iterator]() }, onstatechange: null };
      Object.defineProperty(navigator, "requestMIDIAccess", {
        value: async () => access,
        configurable: true,
      });
      try {
        window.location.hash = "#/scale-finder";
        render(<App />);
        await user.click(screen.getByRole("radio", { name: "Piano" }));
        await user.click(screen.getByRole("button", { name: "Connect a MIDI keyboard" }));
        await screen.findByText("Connected: Test Keys");
        // Two Gs an octave apart count as one note.
        for (const midi of [55, 59, 62, 67]) {
          act(() => input.onmidimessage?.({ data: new Uint8Array([0x90, midi, 90]) }));
        }
        await user.click(screen.getByRole("button", { name: "Use these keys" }));
        expect(window.location.hash).toBe("#/scale-finder?notes=7,11,2");
      } finally {
        delete (navigator as unknown as Record<string, unknown>).requestMIDIAccess;
      }
    });

    it("shows the new modes of melodic and harmonic minor", async () => {
      const user = userEvent.setup();
      window.location.hash = "#/E/scale/phrygianDominant?on=piano";
      render(<App />);
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
        "E phrygian dominant scale",
      );
      expect(scaleNotes()).toEqual(["E", "F", "G♯", "A", "B", "C", "D"]);
      await user.click(screen.getByRole("radio", { name: "Locrian ♮2 (Half-diminished)" }));
      expect(scaleNotes()).toEqual(["E", "F♯", "G", "A", "B♭", "C", "D"]);
    });

    it("shows modes, pentatonic and blues scales", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("radio", { name: "D" }));
      await user.click(screen.getByRole("tab", { name: "Scales" }));

      await user.click(screen.getByRole("radio", { name: "Dorian" }));
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("D dorian scale");
      expect(scaleNotes()).toEqual(["D", "E", "F", "G", "A", "B", "C"]);
      expect(window.location.hash).toBe("#/D/scale/dorian");

      await user.click(screen.getByRole("radio", { name: "Minor blues" }));
      expect(scaleNotes()).toEqual(["D", "F", "G", "A♭", "A", "C"]);

      await user.click(screen.getByRole("radio", { name: "Major pentatonic" }));
      expect(scaleNotes()).toEqual(["D", "E", "F♯", "A", "B"]);
    });

    it("goes back to a plain triad from a mode", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("tab", { name: "Scales" }));
      await user.click(screen.getByRole("radio", { name: "Locrian" }));
      await user.click(screen.getByRole("tab", { name: "Chords" }));
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("C diminished");
    });

    it("shows a scale on the guitar neck", async () => {
      const user = userEvent.setup();
      const { container } = render(<App />);
      await user.click(screen.getByRole("tab", { name: "Scales" }));
      await user.click(screen.getByRole("radio", { name: "Fretboard" }));

      expect(
        screen.getByRole("img", {
          name: "Guitar neck showing C major scale, position 1 of 7, open position: C, D, E, F, G, A, B",
        }),
      ).toBeInTheDocument();
      // The low E string in the open position: E F G, skipping F♯ and G♯ at frets 2 and 4.
      const lowE = () =>
        [...container.querySelectorAll('[data-string="6"]')].map(
          (dot) => `${dot.getAttribute("data-fret")}:${dot.textContent}`,
        );
      expect(lowE()).toEqual(["0:E", "1:F", "3:G"]);
      expect(container.querySelector('[data-string="5"][data-fret="3"]')).toHaveAttribute(
        "data-role",
        "degree-1",
      );

      await user.click(screen.getByRole("button", { name: "Next position" }));
      expect(screen.getByText("Frets 3–6")).toBeInTheDocument();
      expect(lowE()).toEqual(["3:G", "5:A"]);
    });
  });

  describe("links", () => {
    const open = (hash: string) => {
      window.history.replaceState(null, "", hash);
    };

    it("shows the chord in the URL and opens a link on the same chord", async () => {
      const user = userEvent.setup();
      const { unmount } = render(<App />);
      await user.click(screen.getByRole("radio", { name: "C♯/D♭" }));
      await user.click(screen.getByRole("radio", { name: "Minor" }));
      await user.click(screen.getByRole("button", { name: "7" }));
      expect(window.location.hash).toBe("#/Cs/minor?with=7");
      unmount();

      render(<App />);
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("C♯ minor seventh");
      expect(screen.getByRole("radio", { name: "Minor" })).toBeChecked();
      expect(screen.getByRole("button", { name: "7" })).toHaveAttribute("aria-pressed", "true");
    });

    it("opens a link to D♭ major", () => {
      open("#/Db/major");
      render(<App />);
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("D♭ major");
      expect(chordNotes()).toEqual(["D♭", "F", "A♭"]);
    });

    it("opens a link to a chord built from a base chord and qualities", () => {
      open("#/C/minor?with=7,9");
      render(<App />);
      expect(chordNotes()).toEqual(["C", "E♭", "G", "B♭", "D"]);
      expect(screen.getByRole("radio", { name: "Minor" })).toBeChecked();
      expect(screen.getByRole("button", { name: "9" })).toHaveAttribute("aria-pressed", "true");
    });

    it("opens a free combination and one that does not fit is normalized", () => {
      open("#/C/major?with=7,flat5,flat9");
      const { unmount } = render(<App />);
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("C7♭5♭9");
      unmount();

      open("#/C/minor?with=flat5,9");
      render(<App />);
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("C minor");
    });

    it("opens a link from before the chord builder", () => {
      open("#/C/dominant7Sharp9");
      render(<App />);
      expect(screen.getByRole("button", { name: "♯9" })).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("button", { name: "7" })).toHaveAttribute("aria-pressed", "true");
    });

    it("falls back to C major for a broken link", () => {
      open("#/H/whatever");
      render(<App />);
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("C major");
    });

    it("goes back and forward through the choices", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("radio", { name: "D" }));
      await user.click(screen.getByRole("radio", { name: "Minor" }));
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("D minor");

      window.history.back();
      await waitFor(() =>
        expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("D major"),
      );
      window.history.back();
      await waitFor(() =>
        expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("C major"),
      );
      window.history.forward();
      await waitFor(() =>
        expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("D major"),
      );
    });

    it("follows a link that is opened while the app is running", async () => {
      render(<App />);
      act(() => {
        window.location.hash = "#/A/scale/naturalMinor?on=guitar";
      });
      await waitFor(() =>
        expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
          "A natural minor scale",
        ),
      );
      expect(screen.getByRole("radio", { name: "Fretboard" })).toBeChecked();
    });

    it("links to a scale and an inversion", async () => {
      const user = userEvent.setup();
      const { container, unmount } = render(<App />);
      await user.click(screen.getByRole("radio", { name: "1st inversion" }));
      expect(window.location.hash).toBe("#/C/major?inv=1");
      unmount();

      render(<App />);
      expect(screen.getByRole("radio", { name: "1st inversion" })).toBeChecked();
      await userEvent.click(screen.getByRole("tab", { name: "Scales" }));
      expect(window.location.hash).toBe("#/C/scale/major");
      expect(container).toBeTruthy();
    });

    it("links to a key on the circle of fifths, and to the tab", async () => {
      const user = userEvent.setup();
      const { unmount } = render(<App />);
      await user.click(screen.getByRole("tab", { name: "Circle of fifths" }));
      expect(window.location.hash).toBe("#/circle/C/major");
      await user.click(screen.getByRole("radio", { name: "E♭ major" }));
      expect(window.location.hash).toBe("#/circle/Eb/major");
      unmount();

      render(<App />);
      expect(screen.getByRole("tab", { name: "Circle of fifths" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("E♭ major");
    });

    it("keeps each tab's choice when switching between the tabs", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("radio", { name: "A" }));
      await user.click(screen.getByRole("tab", { name: "Circle of fifths" }));
      await user.click(screen.getByRole("radio", { name: "D major" }));
      await user.click(screen.getByRole("tab", { name: "Chords" }));
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("A major");
      await user.click(screen.getByRole("tab", { name: "Circle of fifths" }));
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("D major");
    });
  });

  describe("instrument memory", () => {
    it("puts the instrument in the link", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("radio", { name: "Fretboard" }));
      expect(window.location.hash).toBe("#/C/major");
    });

    it("remembers the instrument for links that do not name one", async () => {
      const user = userEvent.setup();
      const { unmount } = render(<App />);
      await user.click(screen.getByRole("radio", { name: "Fretboard" }));
      unmount();

      window.history.replaceState(null, "", "#/D/major");
      render(<App />);
      expect(screen.getByRole("radio", { name: "Fretboard" })).toBeChecked();
    });

    it("lets a link override the remembered instrument", async () => {
      const user = userEvent.setup();
      const { unmount } = render(<App />);
      await user.click(screen.getByRole("radio", { name: "Fretboard" }));
      unmount();

      window.history.replaceState(null, "", "#/D/major?on=piano");
      render(<App />);
      expect(screen.getByRole("radio", { name: "Piano" })).toBeChecked();
    });
  });

  describe("tone display", () => {
    /** What the highlighted piano keys say, lowest first. */
    const keyLabels = (container: HTMLElement) =>
      [...container.querySelectorAll('[data-highlighted="true"]')]
        .sort((a, b) => Number(a.getAttribute("data-midi")) - Number(b.getAttribute("data-midi")))
        .map((key) => key.querySelector(".key__label")?.textContent ?? "");

    const choose = (name: string) =>
      userEvent.click(
        within(screen.getByRole("group", { name: "Labels" })).getByRole("radio", { name }),
      );

    it("writes note names by default", () => {
      const { container } = render(<App />);
      expect(
        within(screen.getByRole("group", { name: "Labels" })).getByRole("radio", { name: "Names" }),
      ).toBeChecked();
      expect(keyLabels(container)).toEqual(["C", "E", "G"]);
    });

    it("shows intervals on the keys and puts the choice in the link", async () => {
      const { container } = render(<App />);
      await choose("Intervals");
      expect(keyLabels(container)).toEqual(["R", "3", "5"]);
      expect(window.location.hash).toBe("#/C/major");
    });

    it("writes a minor seventh as ♭7, never as ♯6", () => {
      window.history.replaceState(null, "", "#/C/major?with=7&on=piano&show=intervals");
      const { container } = render(<App />);
      expect(keyLabels(container)).toEqual(["R", "3", "5", "♭7"]);
    });

    it("numbers the tones as steps, and the scale degrees on a scale", async () => {
      const { container } = render(<App />);
      await choose("Steps");
      expect(keyLabels(container)).toEqual(["1", "2", "3"]);
      await userEvent.click(screen.getByRole("tab", { name: "Scales" }));
      expect(keyLabels(container).slice(0, 7)).toEqual(["1", "2", "3", "4", "5", "6", "7"]);
      // A setting: remembered, not in the address.
      expect(window.location.hash).toBe("#/C/scale/major");
      expect(window.localStorage.getItem("mtheorizer.show")).toBe("steps");
    });

    it("shows intervals on the guitar neck too", async () => {
      window.history.replaceState(null, "", "#/C/minor?on=guitar&show=intervals");
      const { container } = render(<App />);
      const labels = [...container.querySelectorAll(".fret-dot__label")].map((t) => t.textContent);
      expect(labels.length).toBeGreaterThan(0);
      expect(new Set(labels)).toEqual(new Set(["R", "♭3", "5"]));
    });

    it("shows nothing in practice mode until the answer is asked for", async () => {
      const { container } = render(<App />);
      await choose("None");
      expect(keyLabels(container)).toEqual(["", "", ""]);
      expect(screen.getByRole("img", { name: /tone labels hidden/ })).toBeInTheDocument();

      const reveal = screen.getByRole("button", { name: "Show the notes" });
      expect(reveal).toHaveAttribute("aria-pressed", "false");
      await userEvent.click(reveal);
      expect(keyLabels(container)).toEqual(["C", "E", "G"]);
      expect(screen.getByRole("button", { name: "Hide the notes" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      // The answer is hidden again for the next chord.
      await userEvent.click(screen.getByRole("radio", { name: "Minor" }));
      expect(keyLabels(container)).toEqual(["", "", ""]);
    });

    it("hides the answer from the guitar neck's description too", async () => {
      window.history.replaceState(null, "", "#/C/scale/major?on=guitar&show=none");
      const { container } = render(<App />);
      expect(container.querySelectorAll(".fret-dot__label")[0]?.textContent).toBe("");
      expect(screen.getByRole("img", { name: /tone labels hidden/ })).toBeInTheDocument();
    });

    it("remembers the choice for links that do not name one", async () => {
      const { unmount } = render(<App />);
      await choose("Intervals");
      unmount();

      window.history.replaceState(null, "", "#/D/major?on=piano");
      const { container } = render(<App />);
      expect(screen.getByRole("radio", { name: "Intervals" })).toBeChecked();
      expect(keyLabels(container)).toEqual(["R", "3", "5"]);
    });

    it("lets a link override the remembered choice", async () => {
      const { unmount } = render(<App />);
      await choose("Intervals");
      unmount();

      window.history.replaceState(null, "", "#/D/major?on=piano&show=names");
      render(<App />);
      expect(screen.getByRole("radio", { name: "Names" })).toBeChecked();
    });

    it("keeps the choice when switching between chord and scale and between instruments", async () => {
      render(<App />);
      await choose("Intervals");
      await userEvent.click(screen.getByRole("tab", { name: "Scales" }));
      expect(screen.getByRole("radio", { name: "Intervals" })).toBeChecked();
      await userEvent.click(screen.getByRole("radio", { name: "Fretboard" }));
      expect(window.localStorage.getItem("mtheorizer.show")).toBe("intervals");
      await userEvent.click(screen.getByRole("tab", { name: "Chords" }));
      expect(screen.getByRole("radio", { name: "Intervals" })).toBeChecked();
    });

    it("still works when storage is blocked", async () => {
      const blocked = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new Error("blocked");
      });
      const { container } = render(<App />);
      await choose("Intervals");
      expect(keyLabels(container)).toEqual(["R", "3", "5"]);
      blocked.mockRestore();
    });
  });

  describe("enharmonic spelling", () => {
    const spelling = () => within(screen.getByRole("group", { name: "Spelling" }));

    it("only offers a choice for black keys", async () => {
      const user = userEvent.setup();
      render(<App />);
      expect(screen.queryByRole("group", { name: "Spelling" })).not.toBeInTheDocument();
      await user.click(screen.getByRole("radio", { name: "C♯/D♭" }));
      expect(
        spelling()
          .getAllByRole("radio")
          .map((r) => r.closest("label")?.textContent),
      ).toEqual(["C♯", "D♭"]);
      expect(spelling().getByRole("radio", { name: "D♭" })).toBeChecked();
    });

    it("spells C♯ major instead of D♭ major", async () => {
      const user = userEvent.setup();
      const { container } = render(<App />);
      await user.click(screen.getByRole("radio", { name: "C♯/D♭" }));
      await user.click(spelling().getByRole("radio", { name: "C♯" }));

      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("C♯ major");
      expect(chordNotes()).toEqual(["C♯", "E♯", "G♯"]);
      expect(highlightedKeys(container)).toEqual(["61:root", "65:third", "68:fifth"]);
      expect(window.location.hash).toBe("#/Cs/major");
    });

    it("keeps the chosen spelling when the quality changes, and shows it on every symbol", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("radio", { name: "C♯/D♭" }));
      await user.click(spelling().getByRole("radio", { name: "C♯" }));
      await user.click(screen.getByRole("button", { name: "7" }));
      expect(chordNotes()[0]).toBe("C♯");
      expect(screen.getByRole("radio", { name: "Major" }).closest("label")?.textContent).toBe("C♯");
    });

    it("goes back to the automatic spelling when another root is picked", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("radio", { name: "C♯/D♭" }));
      await user.click(spelling().getByRole("radio", { name: "C♯" }));
      await user.click(screen.getByRole("radio", { name: "D♯/E♭" }));
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("E♭ major");
    });

    it("spells scales and keeps the spelling when switching to the scale", async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("radio", { name: "F♯/G♭" }));
      await user.click(spelling().getByRole("radio", { name: "G♭" }));
      await user.click(screen.getByRole("tab", { name: "Scales" }));
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("G♭ major scale");
      expect(scaleNotes()).toEqual(["G♭", "A♭", "B♭", "C♭", "D♭", "E♭", "F"]);
    });
  });

  describe("piano on a narrow screen", () => {
    const viewBox = (container: HTMLElement) =>
      container.querySelector("svg")?.getAttribute("viewBox");

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const narrow = (matches: boolean) =>
      vi.stubGlobal("matchMedia", () => ({
        matches,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));

    it("shows the whole keyboard on a wide screen", () => {
      narrow(false);
      const { container } = render(<App />);
      expect(viewBox(container)).toBe("-1 -1 562 162");
    });

    it("shows only the part around the chord on a narrow screen", () => {
      narrow(true);
      const { container } = render(<App />);
      // C–E–G plus a key to spare on each side, at least 8 white keys wide, clamped to the left end.
      expect(viewBox(container)).toBe("-1 -1 322 162");
      expect(container.querySelectorAll('[data-highlighted="true"]')).toHaveLength(3);
    });

    it("stays inside the keyboard for a chord near the end", async () => {
      narrow(true);
      const user = userEvent.setup();
      const { container } = render(<App />);
      await user.click(screen.getByRole("radio", { name: "B" }));
      const [x, , width] = (viewBox(container) ?? "").split(" ").map(Number);
      expect(x).toBeGreaterThanOrEqual(-1);
      expect((x ?? 0) + (width ?? 0)).toBeLessThanOrEqual(562);
    });
  });
});

describe("playback", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("plays the chord in its current inversion", async () => {
    const freqs: number[] = [];
    class FakeContext {
      state = "running";
      currentTime = 0;
      destination = {};
      createOscillator() {
        const osc = {
          type: "",
          set frequency(_: unknown) {},
          get frequency() {
            return {
              set value(v: number) {
                freqs.push(Math.round(v));
              },
            };
          },
          connect: (n: unknown) => n,
          start: () => {},
          stop: () => {},
        };
        return osc;
      }
      createGain() {
        return {
          gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
          connect: (n: unknown) => n,
        };
      }
    }
    vi.stubGlobal("AudioContext", FakeContext);
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Play chord: C major, together" }));
    expect(freqs).toEqual([262, 330, 392]);
  });

  it("offers no buttons without Web Audio", () => {
    vi.stubGlobal("AudioContext", undefined);
    render(<App />);
    expect(screen.queryByRole("group", { name: "Listen" })).not.toBeInTheDocument();
  });

  it("starts in Swedish from a link with lang=sv, and remembers it", () => {
    window.history.replaceState(null, "", "#/C/major?lang=sv");
    render(<App />);
    expect(screen.getByRole("tablist", { name: "Vyer" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Ackord" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Inställningar" })).toBeInTheDocument();
    expect(screen.getByText("Slå upp ackord, skalor och tonarter.")).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("sv");
    // A setting: remembered, and out of the address bar.
    expect(window.location.hash).toBe("#/C/major");
    expect(window.localStorage.getItem("mtheorizer.language")).toBe("sv");
  });

  it("keeps the chosen language when a link asks for one it does not know", () => {
    window.localStorage.setItem("mtheorizer.language", "sv");
    window.history.replaceState(null, "", "#/C/major?lang=xx");
    render(<App />);
    expect(screen.getByRole("tab", { name: "Ackord" })).toBeInTheDocument();
    expect(window.localStorage.getItem("mtheorizer.language")).toBe("sv");
    expect(window.location.hash).toBe("#/C/major");
  });

  it("switches language on the settings page", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "#/settings");
    render(<App />);
    expect(document.documentElement.lang).toBe("en");
    await user.click(screen.getByRole("radio", { name: "Svenska" }));
    expect(screen.getByRole("heading", { name: "Språk" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Stränginstrument med band" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Inställningar" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("radio", { name: "Svenska" })).toBeChecked();
    expect(document.documentElement.lang).toBe("sv");
    await user.click(screen.getByRole("radio", { name: "English" }));
    expect(screen.getByRole("tab", { name: "Settings" })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
  });
});
