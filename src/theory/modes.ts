import {
  type Interval,
  MAJOR_SECOND,
  MAJOR_SEVENTH,
  MAJOR_SIXTH,
  MAJOR_THIRD,
  MINOR_SECOND,
  MINOR_SEVENTH,
  MINOR_SIXTH,
  MINOR_THIRD,
  PERFECT_FIFTH,
  PERFECT_FOURTH,
  PERFECT_UNISON,
  transpose,
} from "./intervals";
import {
  type BlockChord,
  type ChordSize,
  type Key,
  type KeySignature,
  circlePosition,
  diatonicBlock,
  key,
  keySignature,
  keysAt,
} from "./keys";
import { type Note, noteEquals, pitchClass } from "./notes";
import { SCALES, type ScaleId, preferredTonicSpelling } from "./scales";
import { type TonalityChord, tonality, tonalitySevenths, tonalityTriads } from "./tonality";

/**
 * The seven modes of the major scale, brightest first: each is the major scale
 * started on another degree, so each one lowers a note of the one before it
 * (lydian ♯4 → ionian → mixolydian ♭7 → dorian ♭3 → aeolian ♭6 → phrygian ♭2 → locrian ♭5).
 * Aeolian is the natural minor scale.
 */
export const MODE_IDS = [
  "lydian",
  "major",
  "mixolydian",
  "dorian",
  "naturalMinor",
  "phrygian",
  "locrian",
] as const satisfies readonly ScaleId[];

export type ModeId = (typeof MODE_IDS)[number];

/** The modes' own names, as the circle of modes writes them: ionian and aeolian, not major and minor. */
export const MODE_NAMES: Record<ModeId, string> = {
  lydian: "lydian",
  major: "ionian",
  mixolydian: "mixolydian",
  dorian: "dorian",
  naturalMinor: "aeolian",
  phrygian: "phrygian",
  locrian: "locrian",
};

/** How far up from a mode's tonic the major key with the same notes starts. */
const PARENT_OFFSET: Record<ModeId, Interval> = {
  lydian: PERFECT_FIFTH, // C lydian = G major
  major: PERFECT_UNISON, // C ionian = C major
  mixolydian: PERFECT_FOURTH, // C mixolydian = F major
  dorian: MINOR_SEVENTH, // C dorian = B♭ major
  naturalMinor: MINOR_THIRD, // C aeolian = E♭ major
  phrygian: MINOR_SIXTH, // C phrygian = A♭ major
  locrian: MINOR_SECOND, // C locrian = D♭ major
};

export interface ModeOnTonic {
  readonly mode: ModeId;
  /** The tonic, spelled the usual way for the mode. */
  readonly tonic: Note;
  /** The major key that has the same notes, so the same key signature. */
  readonly parent: Key;
  readonly signature: KeySignature;
}

/**
 * Which key signature `mode` on pitch class `pc` (0 = C … 11 = B) has: the one of the
 * major key with the same notes. C lydian → G major (one sharp), C mixolydian → F major
 * (one flat). The tonic is spelled as the scale picker does, so D♭ dorian, not C♯ dorian.
 */
export function modeKeySignature(pc: number, mode: ModeId): ModeOnTonic {
  const tonic = preferredTonicSpelling(pc, SCALES[mode]);
  const parent = key(transpose(tonic, PARENT_OFFSET[mode]), "major");
  return { mode, tonic, parent, signature: keySignature(parent) };
}

/** How far up from the major key's tonic each mode with the same notes starts. */
const DEGREE_OFFSET: Record<ModeId, Interval> = {
  lydian: PERFECT_FOURTH, // F lydian in C major
  major: PERFECT_UNISON, // C ionian
  mixolydian: PERFECT_FIFTH, // G mixolydian
  dorian: MAJOR_SECOND, // D dorian
  naturalMinor: MAJOR_SIXTH, // A aeolian
  phrygian: MAJOR_THIRD, // E phrygian
  locrian: MAJOR_SEVENTH, // B locrian
};

/** The modes in the order of the major scale's steps: ionian on 1, dorian on 2 … locrian on 7. */
export const MODES_BY_DEGREE = [
  "major",
  "dorian",
  "phrygian",
  "lydian",
  "mixolydian",
  "naturalMinor",
  "locrian",
] as const satisfies readonly ModeId[];

export interface ModeInMajor {
  readonly mode: ModeId;
  /** The step of the major scale the mode starts on, 1–7. */
  readonly degree: number;
  /** The mode's tonic, spelled as the major key spells it. */
  readonly tonic: Note;
}

/**
 * The seven modes with the notes of the major key on `tonic`, one per step of its scale:
 * F major → F ionian, G dorian, A phrygian, B♭ lydian, C mixolydian, D aeolian, E locrian.
 */
export function modesOfMajor(tonic: Note): ModeInMajor[] {
  return MODES_BY_DEGREE.map((mode, i) => ({
    mode,
    degree: i + 1,
    tonic: transpose(tonic, DEGREE_OFFSET[mode]),
  }));
}

/**
 * The circle of modes: the tonics of `mode` at a position on the circle of fifths (0 = C major,
 * no sharps or flats). All seven modes at one position share the key signature, so at 0 they are
 * F lydian, C ionian, G mixolydian, D dorian, A aeolian, E phrygian and B locrian. Spelled from
 * the major keys there, so a position with two major keys (B / C♭) has two tonics (E / F♭ lydian).
 */
export function modesAt(position: number, mode: ModeId): Note[] {
  return keysAt(position, "major").map((k) => transpose(k.tonic, DEGREE_OFFSET[mode]));
}

/**
 * Where each mode on `tonic` sits on the circle of modes: the position of the major key with the
 * same notes. Each mode is one step counterclockwise from the brighter one before it, so C lydian
 * is at G (1), C ionian at C (0) and C locrian at D♭ (7).
 */
export function parallelModePositions(tonic: Note): Record<ModeId, number> {
  const pc = pitchClass(tonic);
  return Object.fromEntries(
    MODE_IDS.map((mode) => [mode, circlePosition(modeKeySignature(pc, mode).parent)]),
  ) as Record<ModeId, number>;
}

export interface ModeOfKey {
  readonly mode: ModeId;
  /** The mode's tonic, spelled as the key spells it. */
  readonly tonic: Note;
  /** The key's chord on that tonic, with its step number. */
  readonly chord: BlockChord;
}

/**
 * The seven modes with the key's notes, brightest first, each on the root of one of its chords:
 * F lydian (IV), C ionian (I), G mixolydian (V), D dorian (ii), A aeolian (vi), E phrygian (iii)
 * and B locrian (vii°) in C major. They sit together at the key's position on the circle of modes.
 */
export function modesOfKey(k: Key, size: ChordSize = "triads"): ModeOfKey[] {
  const position = circlePosition(k);
  const chords = diatonicBlock(k, size).chords;
  return MODE_IDS.flatMap((mode) =>
    modesAt(position, mode).flatMap((tonic) => {
      const chord = chords.find((c) => noteEquals(c.chord.root, tonic));
      return chord ? [{ mode, tonic, chord }] : [];
    }),
  );
}

/**
 * The major key with the same notes as `mode` on `tonic`, spelled from the tonic: D dorian → C
 * major, F♭ lydian → C♭ major. Its position is where the mode sits on the circle of modes.
 */
export const modeParent = (tonic: Note, mode: ModeId): Key =>
  key(transpose(tonic, PARENT_OFFSET[mode]), "major");

export interface ModeOfMode {
  readonly mode: ModeId;
  /** The mode's tonic, spelled as the selected mode spells it. */
  readonly tonic: Note;
  /** The selected mode's chord on that tonic, with its step number against the major scale. */
  readonly chord: TonalityChord;
}

/**
 * `modesOfKey` for a mode: the seven modes in its sector, each on the root of one of its chords.
 * For D dorian: F lydian (♭III), C ionian (♭VII), G mixolydian (IV), D dorian (i), A aeolian (v),
 * E phrygian (ii) and B locrian (vi°).
 */
export function modesOfMode(tonic: Note, mode: ModeId, size: ChordSize = "triads"): ModeOfMode[] {
  const t = tonality(tonic, mode);
  const chords = size === "sevenths" ? tonalitySevenths(t) : tonalityTriads(t);
  const position = circlePosition(modeParent(tonic, mode));
  return MODE_IDS.flatMap((ring) =>
    modesAt(position, ring).flatMap((ringTonic) => {
      const chord = chords.find((c) => c.notes[0] && noteEquals(c.notes[0], ringTonic));
      return chord ? [{ mode: ring, tonic: ringTonic, chord }] : [];
    }),
  );
}
