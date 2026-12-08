import { describe, expect, it } from "vitest";
import {
  MODE_IDS,
  type ModeId,
  SCALES,
  buildScale,
  circlePosition,
  formatNote,
  type Key,
  type Note,
  key,
  note,
  keyScale,
  mod12,
  keysAt,
  modeKeySignature,
  modesAt,
  modeParent,
  modesOfKey,
  modesOfMode,
  modesOfMajor,
  MODES_BY_DEGREE,
  noteEquals,
  parallelModePositions,
  pitchClass,
} from ".";

const PITCH_CLASSES = Array.from({ length: 12 }, (_, pc) => pc);
/** Every major key on the circle with its name, both spellings where a position has two. */
const CIRCLE_TONICS: [string, Note][] = Array.from({ length: 12 }, (_, p) => keysAt(p, "major"))
  .flat()
  .map((k) => [formatNote(k.tonic), k.tonic]);

/** Per pitch class from C: the mode's tonic, the major key it shares notes with, and its signature. */
const TABLE: Record<ModeId, readonly string[]> = {
  lydian: [
    "C:G 1♯",
    "D♭:A♭ 4♭",
    "D:A 3♯",
    "E♭:B♭ 2♭",
    "E:B 5♯",
    "F:C 0",
    "G♭:D♭ 5♭",
    "G:D 2♯",
    "A♭:E♭ 3♭",
    "A:E 4♯",
    "B♭:F 1♭",
    "B:F♯ 6♯",
  ],
  major: [
    "C:C 0",
    "D♭:D♭ 5♭",
    "D:D 2♯",
    "E♭:E♭ 3♭",
    "E:E 4♯",
    "F:F 1♭",
    "F♯:F♯ 6♯",
    "G:G 1♯",
    "A♭:A♭ 4♭",
    "A:A 3♯",
    "B♭:B♭ 2♭",
    "B:B 5♯",
  ],
  mixolydian: [
    "C:F 1♭",
    "D♭:G♭ 6♭",
    "D:G 1♯",
    "E♭:A♭ 4♭",
    "E:A 3♯",
    "F:B♭ 2♭",
    "F♯:B 5♯",
    "G:C 0",
    "A♭:D♭ 5♭",
    "A:D 2♯",
    "B♭:E♭ 3♭",
    "B:E 4♯",
  ],
  dorian: [
    "C:B♭ 2♭",
    "C♯:B 5♯",
    "D:C 0",
    "E♭:D♭ 5♭",
    "E:D 2♯",
    "F:E♭ 3♭",
    "F♯:E 4♯",
    "G:F 1♭",
    "G♯:F♯ 6♯",
    "A:G 1♯",
    "B♭:A♭ 4♭",
    "B:A 3♯",
  ],
  naturalMinor: [
    "C:E♭ 3♭",
    "C♯:E 4♯",
    "D:F 1♭",
    "E♭:G♭ 6♭",
    "E:G 1♯",
    "F:A♭ 4♭",
    "F♯:A 3♯",
    "G:B♭ 2♭",
    "G♯:B 5♯",
    "A:C 0",
    "B♭:D♭ 5♭",
    "B:D 2♯",
  ],
  phrygian: [
    "C:A♭ 4♭",
    "C♯:A 3♯",
    "D:B♭ 2♭",
    "D♯:B 5♯",
    "E:C 0",
    "F:D♭ 5♭",
    "F♯:D 2♯",
    "G:E♭ 3♭",
    "G♯:E 4♯",
    "A:F 1♭",
    "B♭:G♭ 6♭",
    "B:G 1♯",
  ],
  locrian: [
    "C:D♭ 5♭",
    "C♯:D 2♯",
    "D:E♭ 3♭",
    "D♯:E 4♯",
    "E:F 1♭",
    "F:G♭ 6♭",
    "F♯:G 1♯",
    "G:A♭ 4♭",
    "G♯:A 3♯",
    "A:B♭ 2♭",
    "A♯:B 5♯",
    "B:C 0",
  ],
};

/** How far a mode sits from the major scale around the circle: one more ♯ for lydian, one more ♭ per step darker. */
const CIRCLE_SHIFT: Record<ModeId, number> = {
  lydian: 1,
  major: 0,
  mixolydian: -1,
  dorian: -2,
  naturalMinor: -3,
  phrygian: -4,
  locrian: -5,
};

const describeRow = (mode: ModeId) =>
  PITCH_CLASSES.map((pc) => {
    const { tonic, parent, signature } = modeKeySignature(pc, mode);
    const mark = signature.kind === "sharps" ? "♯" : signature.kind === "flats" ? "♭" : "";
    return `${formatNote(tonic)}:${formatNote(parent.tonic)} ${signature.accidentals.length}${mark}`;
  });

describe("mode key signatures", () => {
  it("lists the seven modes, brightest first", () => {
    expect([...MODE_IDS]).toEqual([
      "lydian",
      "major",
      "mixolydian",
      "dorian",
      "naturalMinor",
      "phrygian",
      "locrian",
    ]);
  });

  it.each(MODE_IDS)("%s: the table on all 12 tonics", (mode) => {
    expect(describeRow(mode)).toEqual(TABLE[mode]);
  });

  it("gives the examples from the plan on C", () => {
    const parentOfC = (mode: ModeId) => formatNote(modeKeySignature(0, mode).parent.tonic);
    expect(parentOfC("lydian")).toBe("G");
    expect(parentOfC("major")).toBe("C");
    expect(parentOfC("mixolydian")).toBe("F");
    expect(parentOfC("dorian")).toBe("B♭");
    expect(parentOfC("naturalMinor")).toBe("E♭");
    expect(parentOfC("phrygian")).toBe("A♭");
    expect(parentOfC("locrian")).toBe("D♭");
  });

  describe.each(MODE_IDS)("%s", (mode) => {
    it.each(PITCH_CLASSES)("on pitch class %i has exactly the notes of its major key", (pc) => {
      const { tonic, parent } = modeKeySignature(pc, mode);
      const own = buildScale(tonic, SCALES[mode]);
      const major = keyScale(parent);
      expect(pitchClass(tonic)).toBe(pc);
      expect(own).toHaveLength(7);
      for (const n of own) {
        expect(major.some((m) => noteEquals(m, n))).toBe(true);
      }
    });

    it.each(PITCH_CLASSES)("on pitch class %i sits on the circle where the shift says", (pc) => {
      const { tonic, parent } = modeKeySignature(pc, mode);
      // Compare with the major scale on the same tonic, whatever its spelling.
      const sameTonicMajor = modeKeySignature(pc, "major").parent;
      expect(pitchClass(tonic)).toBe(pc);
      expect(circlePosition(parent)).toBe(
        mod12(circlePosition(sameTonicMajor) + CIRCLE_SHIFT[mode]),
      );
    });

    it.each(PITCH_CLASSES)("on pitch class %i stays within seven accidentals", (pc) => {
      const { signature } = modeKeySignature(pc, mode);
      expect(signature.accidentals.length).toBeLessThanOrEqual(7);
    });
  });

  it("makes each mode one step darker around the circle: ionian → mixolydian is one flat more", () => {
    // C ionian has none, C mixolydian one flat, C dorian two, down to C locrian with five.
    const flats = MODE_IDS.slice(1).map((mode) => modeKeySignature(0, mode).signature);
    expect(flats.map((s) => `${s.kind}:${s.accidentals.length}`)).toEqual([
      "none:0",
      "flats:1",
      "flats:2",
      "flats:3",
      "flats:4",
      "flats:5",
    ]);
  });
});

describe("circle of modes", () => {
  const POSITIONS = PITCH_CLASSES;
  const names = (position: number, mode: ModeId) => modesAt(position, mode).map(formatNote);

  it("holds the seven modes of C major at the top", () => {
    expect(MODE_IDS.map((mode) => names(0, mode).join("/"))).toEqual([
      "F",
      "C",
      "G",
      "D",
      "A",
      "E",
      "B",
    ]);
  });

  it("spells both keys at the positions with two", () => {
    expect(names(5, "lydian")).toEqual(["E", "F♭"]);
    expect(names(6, "naturalMinor")).toEqual(["D♯", "E♭"]);
    expect(names(7, "locrian")).toEqual(["C", "B♯"]);
  });

  describe.each(MODE_IDS)("%s", (mode) => {
    it.each(POSITIONS)("at position %i has the notes and signature of the major key there", (p) => {
      const majors = keysAt(p, "major");
      const tonics = modesAt(p, mode);
      expect(tonics).toHaveLength(majors.length);
      tonics.forEach((tonic, i) => {
        const parent = majors[i];
        if (!parent) throw new Error("no major key");
        const own = buildScale(tonic, SCALES[mode]);
        const major = keyScale(parent);
        expect(own).toHaveLength(7);
        for (const n of own) expect(major.some((m) => noteEquals(m, n))).toBe(true);
      });
    });
  });

  it.each(PITCH_CLASSES)(
    "puts the modes on pitch class %i one step counterclockwise per ring",
    (pc) => {
      const positions = parallelModePositions(modeKeySignature(pc, "major").tonic);
      MODE_IDS.forEach((mode, ring) => {
        expect(positions[mode]).toBe(mod12(positions.lydian - ring));
        // And the ring holds that tonic there.
        expect(modesAt(positions[mode], mode).some((n) => pitchClass(n) === pc)).toBe(true);
      });
    },
  );

  it("puts C lydian at G and C locrian at D♭", () => {
    const positions = parallelModePositions({ letter: "C", accidental: 0 });
    expect(MODE_IDS.map((mode) => positions[mode])).toEqual([1, 0, 11, 10, 9, 8, 7]);
  });
});

describe("modes of a key", () => {
  const describeKey = (k: Key) =>
    modesOfKey(k).map(({ mode, tonic, chord }) => `${formatNote(tonic)} ${mode} ${chord.roman}`);

  it("puts C major's seven modes on its chords' roots", () => {
    expect(describeKey(key({ letter: "C", accidental: 0 }, "major"))).toEqual([
      "F lydian IV",
      "C major I",
      "G mixolydian V",
      "D dorian ii",
      "A naturalMinor vi",
      "E phrygian iii",
      "B locrian vii°",
    ]);
  });

  it("gives a minor key the same modes with its own step numbers", () => {
    expect(describeKey(key({ letter: "A", accidental: 0 }, "minor"))).toEqual([
      "F lydian VI",
      "C major III",
      "G mixolydian VII",
      "D dorian iv",
      "A naturalMinor i",
      "E phrygian v",
      "B locrian ii°",
    ]);
  });

  it("spells the modes as the key does where a position has two keys", () => {
    expect(describeKey(key({ letter: "F", accidental: 1 }, "major"))[6]).toBe("E♯ locrian vii°");
    expect(describeKey(key({ letter: "G", accidental: -1 }, "major"))[6]).toBe("F locrian vii°");
  });

  it.each(PITCH_CLASSES)(
    "has seven modes, one per chord, in both modes on pitch class %i",
    (pc) => {
      for (const mode of ["major", "minor"] as const) {
        const k = key(
          modeKeySignature(pc, mode === "major" ? "major" : "naturalMinor").tonic,
          mode,
        );
        const modes = modesOfKey(k);
        expect(modes.map((m) => m.mode)).toEqual([...MODE_IDS]);
        expect(new Set(modes.map((m) => m.chord.degree)).size).toBe(7);
      }
    },
  );
});

describe("modes of a major key", () => {
  const names = (tonic: Note) =>
    modesOfMajor(tonic).map(({ degree, tonic: t, mode }) => `${degree} ${formatNote(t)} ${mode}`);

  it("starts one mode on each step of F major", () => {
    expect(names(note("F"))).toEqual([
      "1 F major",
      "2 G dorian",
      "3 A phrygian",
      "4 B♭ lydian",
      "5 C mixolydian",
      "6 D naturalMinor",
      "7 E locrian",
    ]);
  });

  it("spells the tonics as the key does", () => {
    expect(modesOfMajor(note("F", 1)).map((m) => formatNote(m.tonic))).toEqual([
      "F♯",
      "G♯",
      "A♯",
      "B",
      "C♯",
      "D♯",
      "E♯",
    ]);
    expect(modesOfMajor(note("G", -1)).map((m) => formatNote(m.tonic))).toEqual([
      "G♭",
      "A♭",
      "B♭",
      "C♭",
      "D♭",
      "E♭",
      "F",
    ]);
  });

  it.each(CIRCLE_TONICS)("gives %s major's scale, every mode sharing its notes", (_, tonic) => {
    const modes = modesOfMajor(tonic);
    expect(modes.map((m) => m.mode)).toEqual([...MODES_BY_DEGREE]);
    expect(modes.map((m) => m.tonic)).toEqual(buildScale(tonic, SCALES.major));
    for (const m of modes) {
      expect(modeParent(m.tonic, m.mode)).toEqual(key(tonic, "major"));
    }
  });
});

describe("modes of a mode", () => {
  const describeMode = (tonic: Note, mode: ModeId) =>
    modesOfMode(tonic, mode).map(
      ({ mode: ring, tonic: t, chord }) => `${formatNote(t)} ${ring} ${chord.roman}`,
    );

  it("numbers D dorian's sector from D", () => {
    expect(describeMode(note("D"), "dorian")).toEqual([
      "F lydian ♭III",
      "C major ♭VII",
      "G mixolydian IV",
      "D dorian i",
      "A naturalMinor v",
      "E phrygian ii",
      "B locrian vi°",
    ]);
  });

  it("finds the parent key with the mode's spelling", () => {
    expect(formatNote(modeParent(note("D"), "dorian").tonic)).toBe("C");
    expect(formatNote(modeParent(note("F", -1), "lydian").tonic)).toBe("C♭");
    expect(formatNote(modeParent(note("E", 1), "locrian").tonic)).toBe("F♯");
  });

  describe.each(MODE_IDS)("%s", (mode) => {
    it.each(PITCH_CLASSES)("on every spelling of pitch class %i has its tonic as i or I", (pc) => {
      for (const position of PITCH_CLASSES) {
        for (const tonic of modesAt(position, mode)) {
          if (pitchClass(tonic) !== pc) continue;
          const modes = modesOfMode(tonic, mode);
          expect(modes.map((m) => m.mode)).toEqual([...MODE_IDS]);
          const own = modes.find((m) => m.mode === mode);
          expect(own && noteEquals(own.tonic, tonic)).toBe(true);
          expect(own?.chord.degree).toBe(1);
          expect(circlePosition(modeParent(tonic, mode))).toBe(position);
        }
      }
    });
  });
});
