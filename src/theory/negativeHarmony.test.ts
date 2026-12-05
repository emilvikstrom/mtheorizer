import { describe, expect, it } from "vitest";
import { type Key, type KeyMode, key, keysAt } from "./keys";
import {
  NEGATIVE_AXES,
  type NegativeAxis,
  negativeChord,
  negativeDiatonic,
  negativeNote,
  negativeProgression,
  tonicMirror,
} from "./negativeHarmony";
import {
  PROGRESSIONS,
  PROGRESSION_IDS,
  progressionChords,
  progressionTonalityOn,
} from "./progressions";
import { type Note, formatNoteAscii, mod12, parseNote, pitchClass } from "./notes";

const k = (tonic: string, mode: KeyMode = "major") => key(parseNote(tonic), mode);
const names = (notes: readonly Note[]) => notes.map(formatNoteAscii).join(" ");

// Every spelling of every key on the circle, major and minor: 12 + 12 and the enharmonic twins.
const ALL_KEYS: Key[] = (["major", "minor"] as const).flatMap((mode) =>
  Array.from({ length: 12 }, (_, position) => keysAt(position, mode)).flat(),
);
const CHROMATIC = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"].map(parseNote);
const TWELVE_TONICS = Array.from({ length: 12 }, (_, position) => keysAt(position, "major")[0]!);

describe("negativeNote", () => {
  it("mirrors the notes of C around the axis between E and E♭", () => {
    const c = parseNote("C");
    const mirrored = ["C", "D", "E", "F", "G", "A", "B"].map((n) =>
      formatNoteAscii(negativeNote(c, parseNote(n))),
    );
    expect(mirrored).toEqual(["G", "F", "Eb", "D", "C", "Bb", "Ab"]);
  });

  it("swaps the tonic and the fifth, with the fifth spelled a fifth above", () => {
    for (const { tonic } of ALL_KEYS) {
      const fifth = negativeNote(tonic, tonic);
      expect(pitchClass(fifth)).toBe(mod12(pitchClass(tonic) + 7));
      // Letter steps: a fifth is four letters above the tonic.
      expect(fifth.letter).toBe("CDEFGAB"[("CDEFGAB".indexOf(tonic.letter) + 4) % 7]);
      expect(pitchClass(negativeNote(tonic, fifth))).toBe(pitchClass(tonic));
    }
  });

  it("is its own inverse on pitch classes, for every note in every key", () => {
    for (const { tonic } of ALL_KEYS) {
      for (const source of CHROMATIC) {
        const twice = negativeNote(tonic, negativeNote(tonic, source));
        expect(pitchClass(twice)).toBe(pitchClass(source));
      }
    }
  });

  it("moves each note to the pitch class 7 − offset above the tonic", () => {
    for (const { tonic } of ALL_KEYS) {
      for (const source of CHROMATIC) {
        const offset = mod12(pitchClass(source) - pitchClass(tonic));
        const out = negativeNote(tonic, source);
        expect(mod12(pitchClass(out) - pitchClass(tonic))).toBe(mod12(7 - offset));
      }
    }
  });
});

describe("negativeChord", () => {
  it("turns C major into C minor and G7 into Fm6 in C", () => {
    const c = k("C");
    const major = negativeChord(c, parseNote("C"), "major");
    expect(major.chord.symbol).toBe("Cm");
    expect(names(major.chord.notes)).toBe("G Eb C");

    const g7 = negativeChord(c, parseNote("G"), "dominant7");
    expect(g7.chord.symbol).toBe("Fm6");
    expect(names(g7.chord.notes)).toBe("C Ab F D");
    // The same four notes are also Dm7♭5.
    expect(g7.alsoReads).toContain("Dm7♭5");
  });

  it("turns A minor into A major in A minor", () => {
    const am = negativeChord(k("A", "minor"), parseNote("A"), "minor");
    expect(am.chord.symbol).toBe("A");
    expect(names(am.chord.notes)).toBe("E C# A");
  });
});

describe("negativeDiatonic", () => {
  it("maps the triads of C major", () => {
    const rows = negativeDiatonic(k("C")).map((m) => [m.source.symbol, m.negative.symbol]);
    expect(rows).toEqual([
      ["C", "Cm"],
      ["Dm", "B♭"],
      ["Em", "A♭"],
      ["F", "Gm"],
      ["G", "Fm"],
      ["Am", "E♭"],
      ["B°", "D°"],
    ]);
  });

  it("maps the sevenths of C major, with G7 becoming Fm6", () => {
    const rows = negativeDiatonic(k("C"), "sevenths");
    expect(rows).toHaveLength(7);
    expect(rows[4]?.source.symbol).toBe("G7");
    expect(rows[4]?.negative.symbol).toBe("Fm6");
  });

  it("is the same pattern in every key, transposed (all 12 tonics, major and minor)", () => {
    for (const mode of ["major", "minor"] as const) {
      const base = k("C", mode);
      for (const size of ["triads", "sevenths"] as const) {
        const reference = negativeDiatonic(base, size);
        for (const { tonic } of Array.from({ length: 12 }, (_, p) => keysAt(p, mode)[0]!)) {
          const shift = mod12(pitchClass(tonic) - 0);
          const rows = negativeDiatonic(key(tonic, mode), size);
          expect(rows).toHaveLength(7);
          rows.forEach((row, i) => {
            const ref = reference[i]!;
            expect(row.negative.qualityId).toBe(ref.negative.qualityId);
            expect(pitchClass(row.negative.root)).toBe(
              mod12(pitchClass(ref.negative.root) + shift),
            );
          });
        }
      }
    }
  });

  it("gives every diatonic chord of every spelling a named negative chord", () => {
    for (const keyValue of ALL_KEYS) {
      for (const size of ["triads", "sevenths"] as const) {
        for (const row of negativeDiatonic(keyValue, size)) {
          expect(row.negative.symbol).not.toBe("?");
          expect(row.negative.notes).toHaveLength(row.source.notes.length);
          expect(row.alsoReads.length).toBeLessThanOrEqual(2);
        }
      }
    }
  });

  it("mirrors each chord back onto its source when applied twice (pitch classes)", () => {
    for (const { tonic } of TWELVE_TONICS) {
      const keyValue = key(tonic, "major");
      for (const row of negativeDiatonic(keyValue)) {
        const back = row.negative.notes.map((n) => pitchClass(negativeNote(tonic, n)));
        expect(back).toEqual(row.source.notes.map(pitchClass));
      }
    }
  });

  it("spells the notes of the negative chords from the key, with a lowered third and seventh", () => {
    const rows = negativeDiatonic(k("E♭"));
    // I in E♭: E♭–G–B♭ becomes B♭–G♭–E♭ (E♭ minor, with a lowered third).
    expect(names(rows[0]!.negative.notes)).toBe("Bb Gb Eb");
    expect(rows[0]?.negative.symbol).toBe("E♭m");
  });
});

describe("mirror axes", () => {
  // The negative of I and V7 (with the root of the result above the tonic, in semitones) for
  // each axis. In C: C → Cm, Fm, Fm and G7 → Fm6, B♭m6, Cm6.
  const EXPECTED: Record<NegativeAxis, { I: [number, string]; V7: [number, string] }> = {
    fifth: { I: [0, "minor"], V7: [5, "minor6"] },
    tonic: { I: [5, "minor"], V7: [10, "minor6"] },
    root: { I: [5, "minor"], V7: [0, "minor6"] },
  };

  it("mirrors I and V7 the same way on all 12 tonics, for each axis", () => {
    for (const axis of NEGATIVE_AXES) {
      for (const { tonic } of TWELVE_TONICS) {
        const rows = negativeDiatonic(key(tonic, "major"), "sevenths", axis);
        const triad = negativeChord({ tonic }, tonic, "major", axis).chord;
        const [iShift, iQuality] = EXPECTED[axis].I;
        expect(triad.qualityId).toBe(iQuality);
        expect(mod12(pitchClass(triad.root) - pitchClass(tonic))).toBe(iShift);
        const v7 = rows[4]!.negative;
        const [vShift, vQuality] = EXPECTED[axis].V7;
        expect(v7.qualityId, `${axis} ${formatNoteAscii(tonic)}`).toBe(vQuality);
        expect(mod12(pitchClass(v7.root) - pitchClass(tonic))).toBe(vShift);
      }
    }
  });

  it("mirrors around the tonic: C ↔ C, E ↔ A♭, G ↔ F", () => {
    const c = parseNote("C");
    const mirrored = ["C", "D", "E", "F", "G", "A", "B"].map((n) =>
      formatNoteAscii(negativeNote(c, parseNote(n), "tonic")),
    );
    expect(mirrored).toEqual(["C", "Bb", "Ab", "G", "F", "Eb", "Db"]);
  });

  it("mirrors each chord around its own root, wherever it stands", () => {
    const g = negativeChord(k("C"), parseNote("G"), "major", "root").chord;
    expect(g.symbol).toBe("Cm");
    expect(names(g.notes)).toBe("G Eb C");
    // The key does not matter for this axis.
    const inA = negativeChord(k("A", "minor"), parseNote("G"), "major", "root").chord;
    expect(inA.symbol).toBe("Cm");
  });

  it("gives back the source when applied twice, for every axis, key and diatonic chord", () => {
    for (const axis of NEGATIVE_AXES) {
      for (const keyValue of ALL_KEYS) {
        for (const row of negativeDiatonic(keyValue, "sevenths", axis)) {
          expect(row.negative.symbol).not.toBe("?");
          const centre = axis === "root" ? row.source.root : keyValue.tonic;
          const back = negativeChord(
            { tonic: centre },
            row.negative.root,
            row.negative.qualityId,
            axis === "root" ? "tonic" : axis,
          ).chord.notes.map(pitchClass);
          // Mirroring the mirror (around the same centre) lands on the source's notes.
          expect([...back].sort()).toEqual([...row.source.notes.map(pitchClass)].sort());
        }
      }
    }
  });

  it("says what the tonic turns into", () => {
    const c = parseNote("C");
    expect(formatNoteAscii(tonicMirror(c, "fifth"))).toBe("G");
    expect(formatNoteAscii(tonicMirror(c, "tonic"))).toBe("C");
  });
});

describe("negativeProgression", () => {
  it("mirrors Dm7–G7–Cmaj7 in C into B♭6–Fm6–A♭maj7", () => {
    const chords = [
      { root: parseNote("D"), qualityId: "minor7" as const },
      { root: parseNote("G"), qualityId: "dominant7" as const },
      { root: parseNote("C"), qualityId: "major7" as const },
    ];
    const steps = negativeProgression({ tonic: parseNote("C") }, chords);
    expect(steps.map((s) => s.source.symbol)).toEqual(["Dm7", "G7", "Cmaj7"]);
    expect(steps.map((s) => s.negative.symbol)).toEqual(["B♭6", "Fm6", "A♭maj7"]);
    expect(steps.map((s) => s.chord.symbol)).toEqual(["B♭6", "Fm6", "A♭maj7"]);
  });

  it("names every chord of every ready-made progression, on all 12 tonics and every axis", () => {
    for (const id of PROGRESSION_IDS) {
      for (const { tonic } of TWELVE_TONICS) {
        const t = progressionTonalityOn(PROGRESSIONS[id], tonic);
        const chords = progressionChords(PROGRESSIONS[id], t).map(({ step, chord }) => ({
          root: chord.root,
          qualityId: step.quality,
        }));
        for (const axis of NEGATIVE_AXES) {
          const steps = negativeProgression(t, chords, axis);
          expect(steps).toHaveLength(chords.length);
          for (const step of steps) {
            expect(step.negative.symbol, `${id} ${formatNoteAscii(tonic)} ${axis}`).not.toBe("?");
            expect(step.chord.tones.map((x) => pitchClass(x.note)).sort()).toEqual(
              [...step.negative.notes.map(pitchClass)].sort(),
            );
          }
        }
      }
    }
  });
});
