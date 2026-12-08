import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Note, type ProgressionId, note } from "../theory";
import { ProgressionView } from "./ProgressionView";

const opened = vi.fn();

/** Every oscillator started through the fake Web Audio below: when, and at what frequency. */
const starts: { at: number; hz: number }[] = [];

// The audio module keeps the first context it creates, so every test shares one fake class.
class FakeContext {
  state = "running";
  currentTime = 0;
  destination = {};
  createOscillator() {
    const osc = {
      type: "",
      frequency: { value: 0 },
      connect: (n: unknown) => n,
      start: (at: number) => starts.push({ at, hz: osc.frequency.value }),
      stop: () => undefined,
    };
    return osc;
  }
  createGain() {
    return {
      gain: { setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined },
      connect: (n: unknown) => n,
    };
  }
  resume() {
    return Promise.resolve();
  }
}

function Harness({
  start = note("C"),
  startId = "pop",
}: {
  start?: Note;
  startId?: ProgressionId;
}) {
  const [tonic, setTonic] = useState(start);
  const [id, setId] = useState<ProgressionId>(startId);
  return (
    <ProgressionView
      tonic={tonic}
      id={id}
      onChange={(t, i) => {
        setTonic(t);
        setId(i);
      }}
      onOpenChord={opened}
    />
  );
}

const chords = () =>
  within(screen.getByRole("list", { name: "Chords of the progression" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

const cadenceList = () =>
  within(screen.getByRole("region", { name: /^Cadences in/ })).getAllByRole("listitem");

/** The progression's name, the level 2 heading after "Find a progression". */
const progressionName = () => screen.getAllByRole("heading", { level: 2 }).at(-1);

describe("ProgressionView", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    opened.mockReset();
  });

  it("starts with I–V–vi–IV in C major, with step numbers", () => {
    render(<Harness />);
    expect(progressionName()).toHaveTextContent("I–V–vi–IV in C major");
    expect(chords()).toEqual(["I C", "V G", "vi Am", "IV F"]);
  });

  it("shows Nashville numbers instead of chord names when chosen, and remembers it", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Harness />);
    await user.click(screen.getByRole("radio", { name: "Nashville numbers" }));
    expect(chords()).toEqual(["I 1", "V 5", "vi 6m", "IV 4"]);
    expect(screen.getByRole("button", { name: "vi 6m: open Am in Chords" })).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "G♯/A♭" }));
    expect(chords()).toEqual(["I 1", "V 5", "vi 6m", "IV 4"]);
    unmount();
    render(<Harness startId="mixolydianLoop" />);
    expect(screen.getByRole("radio", { name: "Nashville numbers" })).toBeChecked();
    expect(chords()).toEqual(["I 1", "♭VII ♭7", "IV 4", "I 1"]);
    await user.click(screen.getByRole("radio", { name: "Chord names" }));
    expect(chords()).toEqual(["I C", "♭VII B♭", "IV F", "I C"]);
  });

  it("spells the chords in the chosen tonic", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("radio", { name: "G♯/A♭" }));
    expect(progressionName()).toHaveTextContent("in A♭ major");
    expect(chords()).toEqual(["I A♭", "V E♭", "vi Fm", "IV D♭"]);
  });

  it("offers a choice of spelling for a black key and follows it", async () => {
    const user = userEvent.setup();
    render(<Harness start={note("D", -1)} />);
    expect(chords()).toEqual(["I D♭", "V A♭", "vi B♭m", "IV G♭"]);
    await user.click(screen.getByRole("radio", { name: "C♯" }));
    expect(progressionName()).toHaveTextContent("in C♯ major");
    expect(chords()).toEqual(["I C♯", "V G♯", "vi A♯m", "IV F♯"]);
  });

  it("shows the 12-bar blues as twelve bars", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /^12-bar blues:/ }));
    expect(chords()).toEqual([
      "I7 C7",
      "I7 C7",
      "I7 C7",
      "I7 C7",
      "IV7 F7",
      "IV7 F7",
      "I7 C7",
      "I7 C7",
      "V7 G7",
      "IV7 F7",
      "I7 C7",
      "V7 G7",
    ]);
  });

  it("keeps the tonic's spelling when the progression is in another tonality", async () => {
    const user = userEvent.setup();
    render(<Harness start={note("E", -1)} />);
    await user.click(screen.getByRole("button", { name: /^Aeolian loop:/ }));
    expect(progressionName()).toHaveTextContent("in E♭ minor");
    expect(chords()).toEqual(["i E♭m", "♭VI C♭", "♭III G♭", "♭VII D♭"]);
  });

  it("respells the tonic when it would not read well in the new tonality", async () => {
    const user = userEvent.setup();
    render(<Harness start={note("D", -1)} />);
    await user.click(screen.getByRole("button", { name: /^Classical minor:/ }));
    // D♭ harmonic minor would need eight flats and a double flat.
    expect(progressionName()).toHaveTextContent("i–iv–V–i in C♯ harmonic minor");
    expect(chords()).toEqual(["i C♯m", "iv F♯m", "V G♯", "i C♯m"]);
  });

  it("finds progressions by keyword and tonality", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const list = () =>
      within(screen.getByRole("list", { name: "Progressions" }))
        .getAllByRole("button")
        // The name without the keywords, which follow a " · ".
        .map((b) => b.getAttribute("aria-label")?.split(" · ")[0]);
    await user.click(screen.getByRole("button", { name: "metal", pressed: false }));
    expect(list().every((name) => /, (Phrygian|Minor)$/.test(name ?? ""))).toBe(true);
    await user.click(screen.getByRole("button", { name: "loop", pressed: false }));
    expect(list()).toEqual([
      "Minor climb: i–♭VI–♭VII–i, Minor",
      "Phrygian vamp: i–♭II, Phrygian",
      "Phrygian riff: i–♭II–♭III–♭II, Phrygian",
    ]);
    await user.click(screen.getByRole("radio", { name: "Phrygian" }));
    expect(list()).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: /^Phrygian vamp: i–♭II, Phrygian/i }));
    expect(progressionName()).toHaveTextContent("i–♭II in C phrygian");
    expect(chords()).toEqual(["i Cm", "♭II D♭"]);
    await user.click(screen.getByRole("button", { name: "Clear keywords" }));
    await user.click(screen.getByRole("radio", { name: "Any" }));
    expect(list().length).toBeGreaterThan(30);
  });

  it("shows a mode's own cadences, and hides chromatic chords, which are about keys", async () => {
    const user = userEvent.setup();
    render(<Harness startId="dorianVamp" />);
    expect(progressionName()).toHaveTextContent("i7–IV7 in C dorian");
    expect(chords()).toEqual(["i7 Cm7", "IV7 F7"]);
    expect(screen.getByRole("region", { name: "Cadences in C dorian" })).toBeInTheDocument();
    expect(cadenceList().map((item) => item.textContent)).toEqual([
      expect.stringContaining("Dorian plagalIV–i: F → Cm"),
      expect.stringContaining("Subtonic♭VII–i: B♭ → Cm"),
    ]);
    await user.click(screen.getByRole("button", { name: /^Pop progression:/ }));
    expect(screen.getByText("Cadences in C major")).toBeInTheDocument();
  });

  it("shows the phrygian cadence for a phrygian progression", () => {
    render(<Harness startId="phrygianVamp" />);
    expect(cadenceList()[0]).toHaveTextContent("Phrygian♭II–i: D♭ → Cm");
  });

  it("opens the builder with the progression's chords when they all belong to the tonality", async () => {
    const build = vi.fn();
    const user = userEvent.setup();
    render(
      <ProgressionView
        tonic={note("D")}
        id="dorianLoop"
        onChange={() => {}}
        onBuild={build}
        onOpenChord={opened}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Edit this progression" }));
    expect(build).toHaveBeenCalledWith({ tonic: note("D"), scale: "dorian" }, [
      { degree: 1, size: "triad" },
      { degree: 7, size: "triad" },
      { degree: 4, size: "triad" },
      { degree: 1, size: "triad" },
    ]);
  });

  it("opens a chord in the chord view", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /: open Am in Chords$/ }));
    expect(opened).toHaveBeenCalledWith(note("A"), "minor");
  });

  it("plays the progression and a cadence through Web Audio", async () => {
    starts.length = 0;
    vi.stubGlobal("AudioContext", FakeContext);
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(
      screen.getByRole("button", { name: "Play progression: I–V–vi–IV in C major" }),
    );
    // Four triads, three tones each, one block of tones per chord.
    expect(starts).toHaveLength(12);
    expect(new Set(starts.map((t) => +t.at.toFixed(3))).size).toBe(4);

    // A cadence is two chords: two triads of three tones, in two blocks.
    starts.length = 0;
    await user.click(screen.getByRole("button", { name: "Play authentic cadence in C major" }));
    expect(starts).toHaveLength(6);
    expect(new Set(starts.map((t) => +t.at.toFixed(3))).size).toBe(2);
  });

  const voiceLeadingSteps = () =>
    within(screen.getByRole("list", { name: "Voice leading between the chords" }))
      .getAllByRole("listitem")
      .map(
        (item) =>
          (item.querySelector(".voice-leading__chords")?.textContent ?? "") +
          (item.querySelector(".voice-leading__text")?.textContent ?? ""),
      );

  it("shows how the chords move once smooth voicing is on", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const toggle = screen.getByRole("button", { name: "Smooth voicing" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(
      screen.queryByRole("list", { name: "Voice leading between the chords" }),
    ).not.toBeInTheDocument();

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    // C → G keeps G; G → Am moves every tone up a step; Am → F keeps C and A.
    expect(voiceLeadingSteps()).toEqual([
      "C → GG stays · C → B · E → D · 3 semitones in total",
      "G → AmB → C · D → E · G → A · 5 semitones in total",
      "Am → FC and A stay · E → F · 1 semitone in total",
    ]);

    await user.click(toggle);
    expect(
      screen.queryByRole("list", { name: "Voice leading between the chords" }),
    ).not.toBeInTheDocument();
  });

  it("draws each step on two keyboards with a line for every tone", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Smooth voicing" }));
    const steps = within(
      screen.getByRole("list", { name: "Voice leading between the chords" }),
    ).getAllByRole("listitem");

    // C → G: G stays, C → B (down 1), E → D (down 2).
    const first = steps[0] as HTMLElement;
    const piano = within(first).getByRole("img", {
      name: "Voice leading from C to G: G stays · C → B · E → D · 3 semitones in total",
    });
    const kinds = [...piano.querySelectorAll("[data-kind]")].map((el) =>
      el.getAttribute("data-kind"),
    );
    expect(kinds.sort()).toEqual(["down", "down", "stay"]);
    // The distance is written out, so the direction does not rest on the arrow or colour.
    const labels = [...piano.querySelectorAll(".voice-link__label")].map((el) => el.textContent);
    expect(labels.sort()).toEqual(["stays", "−1", "−2"]);
    // Both chords are on the keyboards: three highlighted keys on each.
    expect(piano.querySelectorAll('[data-row="from"] [data-highlighted]')).toHaveLength(3);
    expect(piano.querySelectorAll('[data-row="to"] [data-highlighted]')).toHaveLength(3);

    // Am → F: C and A stay, E → F.
    const last = within(steps[2] as HTMLElement).getByRole("img");
    const lastKinds = [...last.querySelectorAll("[data-kind]")].map((el) =>
      el.getAttribute("data-kind"),
    );
    expect(lastKinds.sort()).toEqual(["stay", "stay", "up"]);
  });

  it("plays the progression close together when smooth voicing is on", async () => {
    starts.length = 0;
    vi.stubGlobal("AudioContext", FakeContext);
    const user = userEvent.setup();
    render(<Harness />);
    const secondChord = () => {
      const times = [...new Set(starts.map((s) => +s.at.toFixed(3)))].sort((a, b) => a - b);
      return starts.filter((s) => +s.at.toFixed(3) === times[1]).map((s) => s.hz);
    };

    // In root position G major sounds from G4 (392 Hz) up to D5.
    await user.click(
      screen.getByRole("button", { name: "Play progression: I–V–vi–IV in C major" }),
    );
    expect(Math.max(...secondChord())).toBeGreaterThan(550);

    // Smoothly voiced it sounds B3–D4–G4, just under the C major chord, so nothing goes above G4.
    starts.length = 0;
    await user.click(screen.getByRole("button", { name: "Smooth voicing" }));
    await user.click(
      screen.getByRole("button", {
        name: "Play progression: I–V–vi–IV in C major with smooth voicing",
      }),
    );
    expect(starts).toHaveLength(12);
    expect(Math.max(...secondChord())).toBeLessThan(400);
  });

  it("hides the play button when the browser has no Web Audio", () => {
    vi.stubGlobal("AudioContext", undefined);
    render(<Harness />);
    expect(screen.queryByRole("button", { name: /^Play / })).not.toBeInTheDocument();
  });

  it("shows the cadences in the key of the progression", () => {
    render(<Harness />);
    expect(screen.getByRole("region", { name: "Cadences in C major" })).toBeInTheDocument();
    expect(cadenceList().map((item) => item.textContent)).toEqual([
      expect.stringContaining("AuthenticV–I: G → C"),
      expect.stringContaining("PlagalIV–I: F → C"),
      expect.stringContaining("HalfI–V: C → G"),
      expect.stringContaining("DeceptiveV–vi: G → Am"),
      expect.stringContaining("Neapolitan♭II6–V: D♭/F → G"),
      expect.stringContaining("German sixthGer+6–I⁶₄–V: Ger+6 → C/G → G"),
    ]);
  });

  it("spells the cadences of a minor progression with the harmonic-minor dominant", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /^Aeolian loop:/ }));
    expect(screen.getByRole("region", { name: "Cadences in C minor" })).toBeInTheDocument();
    expect(cadenceList().map((item) => item.textContent)).toEqual([
      expect.stringContaining("AuthenticV–i: G → Cm"),
      expect.stringContaining("Plagaliv–i: Fm → Cm"),
      expect.stringContaining("Halfi–V: Cm → G"),
      expect.stringContaining("DeceptiveV–♭VI: G → A♭"),
      // The modal endings of natural minor follow the classical ones.
      expect.stringContaining("Aeolian♭VI–♭VII–i: A♭ → B♭ → Cm"),
      expect.stringContaining("Minor vv–i: Gm → Cm"),
      expect.stringContaining("Neapolitan♭II6–V: D♭/F → G"),
      expect.stringContaining("German sixthGer+6–i⁶₄–V: Ger+6 → Cm/G → G"),
    ]);
  });

  it("shows how the voices move in each cadence, on two keyboards", () => {
    render(<Harness />);
    const authentic = cadenceList()[0];
    if (!authentic) throw new Error("no cadence");
    expect(within(authentic).getByText("Voice leading: G → C")).toBeInTheDocument();
    expect(within(authentic).getByText(/^G → C: /)).toBeInTheDocument();
    expect(
      within(authentic).getByRole("img", { name: /^Voice leading from G to C: / }),
    ).toBeInTheDocument();
    expect(
      within(authentic).getByRole("img", {
        name: /^Staff notation of Authentic cadence in C major, smoothly voiced: /,
      }),
    ).toBeInTheDocument();
  });

  it("writes a minor cadence on the staff in the key's own signature", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /^Aeolian loop:/ }));
    const aeolian = cadenceList()[4];
    if (!aeolian) throw new Error("no cadence");
    // C minor: three flats, so A♭ and B♭ need no accidental beside the note.
    const staff = within(aeolian).getByRole("img", { name: /^Staff notation of Aeolian cadence/ });
    const signs = staff.querySelectorAll(".staff__signature").length;
    expect(signs).toBeGreaterThanOrEqual(3);
    expect(signs % 3).toBe(0);
    expect(staff.querySelectorAll(".staff__accidental")).toHaveLength(0);
    expect(within(aeolian).getAllByRole("img", { name: /^Voice leading from / })).toHaveLength(2);
  });

  it("voices the German sixth cadence with its bass lowest and F♯, not G♭", () => {
    render(<Harness />);
    const german = cadenceList()[5];
    if (!german) throw new Error("no cadence");
    expect(
      within(german).getByRole("img", {
        name: /bar 1, Ger\+6: A♭3 C4 E♭4 F♯4; bar 2, C\/G: G3 C4 E4 G4; bar 3, G: G3 B3 D4 G4/,
      }),
    ).toBeInTheDocument();
    expect(within(german).getAllByRole("img", { name: /^Voice leading from / })).toHaveLength(2);
  });

  it("follows the tonic", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("radio", { name: "G♯/A♭" }));
    expect(cadenceList()[0]).toHaveTextContent("AuthenticV–I: E♭ → A♭");
  });

  it("lists the chromatic chords of the progression's key, moved here from the circle", () => {
    render(<Harness />);
    expect(
      screen.getByRole("heading", { name: "Chromatic chords in C major" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Secondary leading-tone chords" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Chromatic chords" })).toBeInTheDocument();
  });

  it("writes the progression on a staff with the key signature", () => {
    render(<Harness start={note("E", -1)} />);
    const staff = screen.getByRole("img", { name: /^Staff notation of I–V–vi–IV in E♭ major/ });
    expect(staff.querySelectorAll(".staff__bar")).toHaveLength(4);
    // B♭, E♭ and A♭ are in the signature, at the start of the row, so no note needs a sign.
    expect(staff.querySelectorAll(".staff__signature").length).toBeGreaterThanOrEqual(3);
    expect(staff.querySelectorAll(".staff__note[data-sign]")).toHaveLength(0);
  });

  it("writes the borrowed chords of the heroic cadence with their flats", () => {
    render(<Harness startId="heroic" />);
    const staff = screen.getByRole("img", { name: /^Staff notation of I–♭VI–♭VII–I/ });
    const signed = [...staff.querySelectorAll(".staff__note[data-sign]")].map((n) =>
      n.getAttribute("data-note"),
    );
    expect(signed).toEqual(["A♭", "E♭", "B♭"]);
  });
});
