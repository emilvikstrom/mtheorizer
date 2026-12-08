import { afterEach, describe, expect, it } from "vitest";
import * as intervals from "../theory/intervals";
import {
  CHORD_GROUPS,
  CHORD_MODIFIERS,
  type HarmonicFunction,
  PRESET_GROUPS,
  STRING_INSTRUMENTS,
  STRING_INSTRUMENT_IDS,
  TUNING_PRESETS,
  functionName,
  inversionName,
  presetGroupName,
  CHORD_QUALITIES,
  CHORD_QUALITY_IDS,
  type ChordRole,
  type Interval,
  type Note,
  SCALES,
  SCALE_GROUPS,
  type ScaleId,
  buildChord,
  chordFromSpec,
  formatNote,
  roleName,
  scaleOnPitchClass,
  spellScale,
  toneLabel,
} from "../theory";
import { setLanguage } from ".";
import { THEORY_SV } from "./theorySv";

const ALL_INTERVALS = Object.values(intervals).filter(
  (value): value is Interval => typeof value === "object" && value !== null && "short" in value,
);
const SCALE_IDS = Object.keys(SCALES) as ScaleId[];
const ROLES: ChordRole[] = [
  "root",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "ninth",
  "eleventh",
  "thirteenth",
  "bass",
];
const FUNCTIONS: HarmonicFunction[] = ["tonic", "subdominant", "dominant"];
const ROOTS = Array.from({ length: 12 }, (_, pc) => pc);

afterEach(() => setLanguage("en"));

describe("the theory's names in Swedish (X-16d2)", () => {
  it("cover every chord, scale, interval, role, inversion, function, instrument and preset", () => {
    const keys = [
      ...CHORD_QUALITY_IDS.map((id) => `chord.${id}`),
      ...CHORD_GROUPS.map(({ id }) => `chordGroup.${id}`),
      ...SCALE_IDS.map((id) => `scale.${id}`),
      ...SCALE_IDS.filter((id) => SCALES[id].alias).map((id) => `scaleAlias.${id}`),
      ...SCALE_GROUPS.map(({ id }) => `scaleGroup.${id}`),
      ...ALL_INTERVALS.map(({ short }) => `interval.${short}`),
      ...ROLES.map((role) => `role.${role}`),
      ...CHORD_MODIFIERS.map((m) => `modifier.${m}`),
      ...STRING_INSTRUMENT_IDS.map((id) => `instrument.${id}`),
      ...TUNING_PRESETS.map(({ id }) => `preset.${id}`),
      ...PRESET_GROUPS.map((group) => `presetGroup.${group}`),
      ...FUNCTIONS.map((fn) => `function.${fn}`),
      ...[0, 1, 2, 3].map((n) => `inversion.${n}`),
    ];
    expect(ALL_INTERVALS.length).toBeGreaterThan(20);
    for (const key of keys)
      expect([key, THEORY_SV[key]?.trim()]).toEqual([key, expect.any(String)]);
    // And nothing the theory does not have.
    for (const key of Object.keys(THEORY_SV)) {
      if (!key.startsWith("label.") && !key.startsWith("format.")) expect(keys).toContain(key);
    }
  });

  it("follow the language, and English comes back", () => {
    setLanguage("sv");
    expect(CHORD_QUALITIES.minor7.name).toBe("moll med liten septima");
    expect(CHORD_GROUPS[2].name).toBe("Septimackord");
    expect(SCALES.dorian.name).toBe("Dorisk");
    expect(SCALES.major.alias).toBe("Jonisk");
    expect(SCALE_GROUPS[0]!.name).toBe("Dur och moll");
    expect(intervals.MINOR_THIRD.name).toBe("Liten ters");
    expect(roleName("fifth")).toBe("kvint");
    setLanguage("en");
    expect(CHORD_QUALITIES.minor7.name).toBe("minor seventh");
    expect(SCALES.major.alias).toBe("Ionian");
    expect(intervals.MINOR_THIRD.name).toBe("Minor third");
    expect(roleName("fifth")).toBe("fifth");
  });

  // Every quality on all 12 roots: the name is Swedish, the chord symbol is the same.
  it.each(ROOTS)("names every chord on pitch class %i in Swedish and keeps its symbol", (pc) => {
    const root: Note = scaleOnPitchClass(pc, "major").tonic;
    for (const id of CHORD_QUALITY_IDS) {
      const english = buildChord(root, id);
      setLanguage("sv");
      const swedish = buildChord(root, id);
      setLanguage("en");
      expect(swedish.symbol).toBe(english.symbol);
      expect(swedish.name).toBe(`${formatNote(root)} ${THEORY_SV[`chord.${id}`]}`);
      expect(swedish.tones).toEqual(english.tones);
    }
  });

  it.each(ROOTS)("names every scale on pitch class %i in Swedish", (pc) => {
    for (const id of SCALE_IDS) {
      const english = scaleOnPitchClass(pc, id);
      setLanguage("sv");
      const swedish = scaleOnPitchClass(pc, id);
      setLanguage("en");
      expect(swedish.tones.map((t) => t.note)).toEqual(english.tones.map((t) => t.note));
      expect(swedish.name).toBe(
        `${formatNote(swedish.tonic)} ${THEORY_SV[`scale.${id}`]!.toLowerCase()}`,
      );
    }
  });

  it("names a chord from the builder without a name of its own after the nearest named one", () => {
    const c = { letter: "C", accidental: 0 } as const;
    const english = chordFromSpec(c, { base: "major", qualities: ["7", "flat5", "flat9"] });
    setLanguage("sv");
    const swedish = chordFromSpec(c, { base: "major", qualities: ["7", "flat5", "flat9"] });
    expect(swedish.symbol).toBe(english.symbol);
    expect(swedish.name).toBe("C septimackord med sänkt kvint och liten nona");
    expect(chordFromSpec(c, { base: "minor", qualities: ["7"] }).name).toBe(
      "C moll med liten septima",
    );
    expect(chordFromSpec(c, { base: "major", qualities: ["maj7", "9", "sharp11"] }).name).toBe(
      "C dur med stor septima, nona och höjd undecima",
    );
  });

  it("name inversions, functions, instruments and tuning presets", () => {
    setLanguage("sv");
    expect([0, 1, 2, 3].map(inversionName)).toEqual([
      "Grundläge",
      "1:a omvändningen",
      "2:a omvändningen",
      "3:e omvändningen",
    ]);
    expect(functionName("tonic")).toBe("Tonika");
    expect(STRING_INSTRUMENTS.guitar.label).toBe("Gitarr");
    expect(TUNING_PRESETS.find((p) => p.id === "guitarOpenG")?.label).toBe("Gitarr, öppen G");
    expect(presetGroupName("Other")).toBe("Övrigt");
    setLanguage("en");
    expect(inversionName(1)).toBe("1st inversion");
    expect(STRING_INSTRUMENTS.guitar.label).toBe("Guitar");
    expect(TUNING_PRESETS.find((p) => p.id === "guitarOpenG")?.label).toBe("Guitar, open G");
  });

  it("labels the tones of a chord and a scale", () => {
    setLanguage("sv");
    const chord = buildChord({ letter: "C", accidental: 0 }, "major7");
    expect(chord.tones.map(toneLabel)).toEqual([
      "Grundton",
      "Stor ters",
      "Ren kvint",
      "Stor septima",
    ]);
    expect(spellScale({ letter: "A", accidental: 0 }, "naturalMinor").name).toBe("A naturlig moll");
  });
});
