import { describe, expect, it } from "vitest";
import { chordOnPitchClass } from "./chords";
import { modalCadenceChords, modalCadences } from "./modalCadences";
import { formatNote, note, pitchClass } from "./notes";
import {
  TONALITY_IDS,
  characteristic,
  chordSource,
  tonality,
  tonalityScale,
  tonalitySpellings,
} from "./tonality";

// The pentatonic and blues tonalities have their parent key's cadences (none for major).
const NOT_MAJOR = TONALITY_IDS.filter((id) => chordSource(id) !== "major");

/** Every readable tonic of every tonality but major. */
const TONALITIES = NOT_MAJOR.flatMap((id) =>
  Array.from({ length: 12 }, (_, pc) =>
    tonalitySpellings(pc, id).map((n) => tonality(n, id)),
  ).flat(),
);

describe("modalCadences", () => {
  it("gives major none: it has the four classical cadences", () => {
    expect(modalCadences("major")).toEqual([]);
  });

  it.each(NOT_MAJOR)("gives %s cadences that end on the tonic", (id) => {
    const list = modalCadences(id);
    expect(list.length).toBeGreaterThan(0);
    for (const c of list) {
      expect(c.degrees.at(-1)).toBe(1);
      expect(c.degrees.length).toBeGreaterThanOrEqual(2);
    }
  });

  it.each(NOT_MAJOR)("names the step numbers of %s the way the chords are written", (id) => {
    // Each description starts with its chords' step numbers, so the text cannot drift from the data.
    const t = tonality(note("C"), id);
    for (const c of modalCadences(id)) {
      const romans = modalCadenceChords(c, t).map(({ step }) => step.roman);
      expect(c.description.startsWith(`${romans.join("–")}:`), `${id} ${c.name}`).toBe(true);
    }
  });

  it.each([
    "dorian",
    "phrygian",
    "lydian",
    "mixolydian",
    "phrygianDominant",
    "lydianDominant",
  ] as const)("lets %s be heard: one of its cadences uses a chord with its colour note", (id) => {
    const colour = characteristic(id).chordDegrees;
    expect(modalCadences(id).some((c) => c.degrees.some((d) => colour.includes(d)))).toBe(true);
  });

  it("spells the classic modal cadences on C", () => {
    const symbols = (id: (typeof NOT_MAJOR)[number], name: string, tonic = note("C")) =>
      modalCadenceChords(
        modalCadences(id).find((c) => c.name === name)!,
        tonality(tonic, id),
      ).map(({ chord }) => chord.symbol);
    expect(symbols("dorian", "Subtonic", note("D"))).toEqual(["C", "Dm"]);
    expect(symbols("dorian", "Dorian plagal", note("D"))).toEqual(["G", "Dm"]);
    expect(symbols("phrygian", "Phrygian", note("E"))).toEqual(["F", "Em"]);
    expect(symbols("lydian", "Lydian", note("F"))).toEqual(["G", "F"]);
    expect(symbols("mixolydian", "Mixolydian", note("G"))).toEqual(["F", "G"]);
    expect(symbols("naturalMinor", "Aeolian", note("A"))).toEqual(["F", "G", "Am"]);
    expect(symbols("phrygianDominant", "Flamenco", note("E"))).toEqual(["F", "E"]);
    expect(symbols("locrian", "Locrian", note("B"))).toEqual(["C", "B°"]);
  });

  it.each(TONALITIES)("builds every cadence of $tonic.letter $scale from the scale", (t) => {
    const scale = tonalityScale(t).map(formatNote);
    for (const c of modalCadences(t.scale)) {
      const chords = modalCadenceChords(c, t);
      expect(formatNote(chords.at(-1)!.chord.root)).toBe(formatNote(t.tonic));
      for (const { chord, step } of chords) {
        // Spelled from the scale, never an enharmonic stand-in.
        for (const tone of chord.tones) expect(scale).toContain(formatNote(tone.note));
        // The same chord as built on the root's pitch class, so the quality is right.
        const same = chordOnPitchClass(pitchClass(chord.root), step.quality);
        expect(same.tones.map((x) => pitchClass(x.note))).toEqual(
          chord.tones.map((x) => pitchClass(x.note)),
        );
      }
    }
  });
});

describe("cadences of the pentatonic and blues tonalities", () => {
  it("are the parent key's", () => {
    expect(modalCadences("majorPentatonic")).toEqual([]);
    expect(modalCadences("majorBlues")).toEqual([]);
    expect(modalCadences("minorPentatonic")).toEqual(modalCadences("naturalMinor"));
    expect(modalCadences("minorBlues")).toEqual(modalCadences("naturalMinor"));
  });
});
