import { describe, expect, it } from "vitest";
import {
  CHORD_SCALES,
  SCALE_TONE_QUALITIES,
  chordInScale,
  chordsInScale,
  scaleChordSymbol,
  scaleFitsChord,
  scaleToneChords,
  scalesForChord,
} from "./chordScales";
import { chordFromSpec } from "./chordNaming";
import { CHORD_QUALITY_IDS, type ChordQualityId, buildChord, chordOnPitchClass } from "./chords";
import { type ChordSpec } from "./chordSpec";
import { formatNote, note, pitchClass } from "./notes";
import { SCALES, type ScaleId, scaleOnPitchClass, spellScale } from "./scales";

const PITCH_CLASSES = Array.from({ length: 12 }, (_, pc) => pc);

describe("which scales fit over a chord", () => {
  // The examples of the backlog, on every root: the answer does not depend on the root.
  const EXAMPLES: ReadonlyArray<readonly [ChordQualityId, readonly ScaleId[]]> = [
    ["major7", ["major", "lydian"]],
    ["dominant7", ["mixolydian", "lydianDominant", "altered"]],
    ["minor7", ["dorian", "naturalMinor"]],
    ["halfDiminished7", ["locrian", "locrianNatural2"]],
    // The thirteenth decides: half–whole has the natural 13, phrygian dominant and altered the ♭13.
    ["dominant7Flat9", ["diminishedHalfWhole", "phrygianDominant", "altered"]],
    ["dominant7Sharp9", ["altered", "diminishedHalfWhole"]],
    ["diminished7", ["diminishedWholeHalf"]],
  ];

  describe.each(EXAMPLES)("%s", (id, expected) => {
    it.each(PITCH_CLASSES)("on pitch class %i fits %j", (pc) => {
      expect(scalesForChord(chordOnPitchClass(pc, id))).toEqual(expected);
    });
  });

  it("only lists scales that contain every required tone of the chord", () => {
    for (const id of CHORD_QUALITY_IDS) {
      const chord = buildChord(note("C"), id);
      for (const scaleId of CHORD_SCALES[id] ?? []) {
        expect(scaleFitsChord(chord, scaleId), `${chord.symbol} in C ${scaleId}`).toBe(true);
      }
    }
  });

  it("lists scales that exist, once each", () => {
    for (const [id, scales] of Object.entries(CHORD_SCALES)) {
      expect(new Set(scales).size, id).toBe(scales.length);
      for (const scaleId of scales) expect(SCALES[scaleId], `${id}: ${scaleId}`).toBeDefined();
    }
  });

  it("names the altered scale over the altered dominants", () => {
    for (const id of [
      "dominant7Flat9",
      "dominant7Sharp9",
      "dominant7Sharp5Sharp9",
      "dominant7Flat13",
    ] as const) {
      expect(scalesForChord(buildChord(note("G"), id))).toContain("altered");
    }
  });

  describe.each(["dominant7Flat9", "dominant7Sharp9"] as const)("the scales over %s", (id) => {
    it.each(PITCH_CLASSES)("on pitch class %i hold every tone of the chord", (pc) => {
      const chord = chordOnPitchClass(pc, id);
      for (const scaleId of scalesForChord(chord)) {
        expect(scaleFitsChord(chord, scaleId), scaleId).toBe(true);
      }
    });
  });

  it("tells the scales over 7♭9 and 7♯9 apart by the thirteenth", () => {
    const thirteenths = (scaleId: ScaleId) =>
      SCALES[scaleId].degrees.map((d) => d.semitones % 12).filter((s) => s === 8 || s === 9);
    expect(thirteenths("diminishedHalfWhole")).toEqual([9]);
    expect(thirteenths("phrygianDominant")).toEqual([8]);
    expect(thirteenths("altered")).toEqual([8]);
  });

  it("falls back to the scales that contain the tones for a free chord", () => {
    const spec: ChordSpec = { base: "major", qualities: ["7", "flat5", "flat9"] };
    const chord = chordFromSpec(note("C"), spec);
    expect(chord.quality).toBeUndefined();
    // C E G♭ B♭ D♭: of the seven-note scales only altered has all of them, and of the eight-note
    // ones the half–whole diminished scale.
    expect(scalesForChord(chord)).toEqual(["altered", "diminishedHalfWhole"]);
  });

  it("falls back for a quality that has no entry", () => {
    const chord = buildChord(note("C"), "sus4");
    expect(CHORD_SCALES.sus4).toBeUndefined();
    const fits = scalesForChord(chord);
    expect(fits).toContain("major");
    expect(fits).toContain("mixolydian");
    for (const id of fits) expect(scaleFitsChord(chord, id)).toBe(true);
  });

  it("falls back to an eight-note scale when no seven-note scale fits", () => {
    // C E♭ G♭ A D (a °7 with a ninth): no seven-note scale has all five, the whole–half one does.
    const spec: ChordSpec = { base: "diminished", qualities: ["dim7", "9"] };
    const chord = chordFromSpec(note("C"), spec);
    expect(chord.quality).toBeUndefined();
    const fits = scalesForChord(chord);
    expect(fits).toContain("diminishedWholeHalf");
    for (const id of fits) expect(scaleFitsChord(chord, id)).toBe(true);
  });

  it("lists seven-note scales before the diminished ones in the fallback", () => {
    const spec: ChordSpec = { base: "major", qualities: ["7", "flat5", "flat9"] };
    const fits = scalesForChord(chordFromSpec(note("C"), spec));
    const sizes = fits.map((id) => SCALES[id].degrees.length);
    expect(sizes).toEqual([7, 8]);
  });

  it.each(["add9", "sixNine", "sus4"] as const)("does not offer bebop dominant over C %s", (id) => {
    expect(scalesForChord(buildChord(note("C"), id))).not.toContain("bebopDominant");
  });

  it.each(["minorSixNine", "minorAdd9", "minorMajor9"] as const)(
    "does not offer a diminished scale over C %s, whose fifth is only optional",
    (id) => {
      const fits = scalesForChord(buildChord(note("C"), id));
      expect(fits).not.toContain("diminishedWholeHalf");
      expect(fits).not.toContain("diminishedHalfWhole");
    },
  );

  it("does not require the optional tones", () => {
    // The fifth of C7♭5 is required, but the fifth of C13 is optional: a scale that lacks it fits.
    const chord = buildChord(note("C"), "dominant13");
    expect(chord.tones.some((t) => t.optional)).toBe(true);
    expect(scaleFitsChord(chord, "mixolydian")).toBe(true);
  });
});

describe("the chords in a scale", () => {
  const symbols = (pc: number, scaleId: ScaleId, kind: "triad" | "seventh") =>
    chordsInScale(scaleOnPitchClass(pc, scaleId)).map((c) => {
      const id = c[kind];
      return id ? scaleChordSymbol(c.root, id) : "?";
    });

  it("gives the triads and sevenths of C major", () => {
    expect(symbols(0, "major", "triad")).toEqual(["C", "Dm", "Em", "F", "G", "Am", "B°"]);
    expect(symbols(0, "major", "seventh")).toEqual([
      "Cmaj7",
      "Dm7",
      "Em7",
      "Fmaj7",
      "G7",
      "Am7",
      "Bm7♭5",
    ]);
  });

  it("gives the chords of A minor, natural and harmonic", () => {
    expect(symbols(9, "naturalMinor", "triad")).toEqual(["Am", "B°", "C", "Dm", "Em", "F", "G"]);
    expect(symbols(9, "harmonicMinor", "triad")).toEqual(["Am", "B°", "C+", "Dm", "E", "F", "G♯°"]);
    expect(symbols(9, "harmonicMinor", "seventh")).toEqual([
      "Am(maj7)",
      "Bm7♭5",
      "Cmaj7♯5",
      "Dm7",
      "E7",
      "Fmaj7",
      "G♯°7",
    ]);
  });

  it("gives the dominant chord of the lydian dominant and altered scales", () => {
    expect(symbols(0, "lydianDominant", "seventh")[0]).toBe("C7");
    expect(symbols(0, "altered", "seventh")[2]).toBe("E♭m7");
  });

  it("numbers the degrees and spells the roots as the scale does", () => {
    const scale = scaleOnPitchClass(3, "major");
    const chords = chordsInScale(scale);
    expect(chords.map((c) => c.degree)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(chords.map((c) => formatNote(c.root))).toEqual(
      scale.tones.map((t) => formatNote(t.note)),
    );
  });

  it("builds only chords whose tones all lie in the scale", () => {
    for (const scaleId of Object.keys(SCALES) as ScaleId[]) {
      for (const pc of PITCH_CLASSES) {
        const scale = scaleOnPitchClass(pc, scaleId);
        const inScale = new Set(scale.tones.map((t) => pitchClass(t.note)));
        for (const c of chordsInScale(scale)) {
          for (const id of [c.triad, c.seventh]) {
            if (!id) continue;
            for (const t of buildChord(c.root, id).tones) {
              expect(inScale.has(pitchClass(t.note)), `${scaleId} on ${pc}: ${id}`).toBe(true);
            }
          }
        }
      }
    }
  });

  // Hungarian minor and double harmonic have augmented seconds, so some degrees stack into
  // chords with no name (D F A♯ in C Hungarian minor). The table shows those as blanks.
  const UNNAMED: readonly ScaleId[] = ["hungarianMinor", "doubleHarmonic"];

  it("names a triad and a seventh on every degree of the seven-note modes", () => {
    // Every mode of major, melodic and harmonic minor stacks into named triads, so nothing is blank.
    for (const scaleId of Object.keys(SCALES) as ScaleId[]) {
      const scale = scaleOnPitchClass(0, scaleId);
      if (scale.tones.length !== 7 || UNNAMED.includes(scaleId)) continue;
      for (const c of chordsInScale(scale)) {
        expect(c.triad, `${scaleId} degree ${c.degree} triad`).toBeDefined();
        expect(c.seventh, `${scaleId} degree ${c.degree} seventh`).toBeDefined();
      }
    }
  });

  it("leaves a degree blank when its stacked thirds have no name", () => {
    const hungarian = chordsInScale(scaleOnPitchClass(0, "hungarianMinor"));
    expect(hungarian[0]?.triad).toBe("minor");
    expect(hungarian[1]?.triad).toBeUndefined();
  });

  it("is empty for scales that do not have seven tones", () => {
    expect(chordsInScale(scaleOnPitchClass(0, "majorPentatonic"))).toEqual([]);
    expect(chordsInScale(scaleOnPitchClass(9, "minorBlues"))).toEqual([]);
  });
});

describe("chords on the notes of a pentatonic or blues scale", () => {
  const symbols = (scaleId: ScaleId, pc: number) =>
    scaleToneChords(scaleOnPitchClass(pc, scaleId)).map((c) =>
      c.qualities.map((q) => buildChord(c.root, q).symbol),
    );

  it("finds the chords of C major pentatonic, none on E", () => {
    expect(symbols("majorPentatonic", 0)).toEqual([
      ["C", "Csus2", "C5", "C6", "Cadd9", "C6/9"],
      ["Dsus2", "Dsus4", "D5", "D7sus4"],
      [],
      ["Gsus2", "Gsus4", "G5"],
      ["Am", "Asus4", "A5", "Am7", "A7sus4"],
    ]);
  });

  it("finds the minor and half-diminished chords on the tonic of A minor blues", () => {
    expect(symbols("minorBlues", 9)[0]).toEqual([
      "Am",
      "A°",
      "Asus4",
      "A5",
      "Am7",
      "Am7♭5",
      "A7sus4",
    ]);
  });

  const OTHER_SIZES = (Object.keys(SCALES) as ScaleId[]).filter(
    (id) => SCALES[id].degrees.length !== 7,
  );

  it.each(OTHER_SIZES)("lists exactly the chords inside %s, the same on every tonic", (scaleId) => {
    const onC = scaleToneChords(scaleOnPitchClass(0, scaleId)).map((c) => c.qualities);
    for (const pc of PITCH_CLASSES) {
      const scale = scaleOnPitchClass(pc, scaleId);
      const inScale = new Set(scale.tones.map((t) => pitchClass(t.note)));
      const found = scaleToneChords(scale);
      expect(found.map((c) => c.qualities)).toEqual(onC);
      found.forEach((c, i) => {
        expect(c.degree).toBe(i + 1);
        expect(c.root).toEqual(scale.tones[i]?.note);
        for (const q of SCALE_TONE_QUALITIES) {
          const inside = buildChord(c.root, q).tones.every((t) => inScale.has(pitchClass(t.note)));
          expect(c.qualities.includes(q), `${formatNote(c.root)} ${q}`).toBe(inside);
        }
      });
    }
  });

  it("finds a chord on the tonic of every pentatonic and blues scale", () => {
    for (const scaleId of OTHER_SIZES) {
      expect(scaleToneChords(scaleOnPitchClass(0, scaleId))[0]?.qualities.length).toBeGreaterThan(
        0,
      );
    }
  });
});

describe("the tones of a chord in a scale", () => {
  it.each(CHORD_QUALITY_IDS)("finds every tone %s needs in each scale that fits it", (quality) => {
    for (const pc of PITCH_CLASSES) {
      const chord = chordOnPitchClass(pc, quality);
      for (const scaleId of scalesForChord(chord)) {
        const { inside, outside } = chordInScale(chord, spellScale(chord.root, scaleId));
        expect(inside.length + outside.length).toBe(chord.tones.length);
        // Only a tone that may be left out can be missing.
        for (const tone of outside) {
          expect(tone.optional, `${chord.symbol} ${scaleId} ${tone.role}`).toBe(true);
        }
      }
    }
  });

  it("says that C altered lacks the fifth of C7", () => {
    const { inside, outside } = chordInScale(
      buildChord(note("C"), "dominant7"),
      spellScale(note("C"), "altered"),
    );
    expect(inside.map((t) => formatNote(t.note))).toEqual(["C", "E", "B♭"]);
    expect(outside.map((t) => formatNote(t.note))).toEqual(["G"]);
  });
});
