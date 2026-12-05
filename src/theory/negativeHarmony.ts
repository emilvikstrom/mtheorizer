import { type Chord, type ChordQualityId, buildChord, chordSymbol } from "./chords";
import { identifyChords } from "./identify";
import {
  AUGMENTED_FOURTH,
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
import { type Key, diatonicSevenths, diatonicTriads } from "./keys";
import { type Note, mod12, pitchClass } from "./notes";

/**
 * Negative harmony (Ernst Levy, popularised by Jacob Collier): mirror every note of a
 * chord around the axis that lies halfway between the tonic and the dominant of the key.
 * In C the axis sits between E and E♭, so C ↔ G, D ↔ F, E ↔ E♭, A ↔ B♭, B ↔ A♭ and so on.
 * C major (C–E–G) becomes G–E♭–C, which is C minor, and G7 becomes Fm6.
 *
 * This is one convention among several, so the results are suggestions, not rules. The
 * others offered here put the axis at the tonic itself (C ↔ C, E ↔ A♭, G ↔ F), or mirror
 * each chord around its own root (C–E–G becomes C–A♭–F wherever it stands). The first two
 * are built on the key's tonic, so a key and its relative key mirror differently.
 */

/** Where the mirror stands: between tonic and fifth, at the tonic, or at each chord's root. */
export const NEGATIVE_AXES = ["fifth", "tonic", "root"] as const;

export type NegativeAxis = (typeof NEGATIVE_AXES)[number];

export const isNegativeAxis = (value: unknown): value is NegativeAxis =>
  (NEGATIVE_AXES as readonly unknown[]).includes(value);

/** A short label for each axis, for a choice in the view. */
export const NEGATIVE_AXIS_LABELS: Record<NegativeAxis, string> = {
  fifth: "Between tonic and fifth",
  tonic: "At the tonic",
  root: "Around each chord's root",
};

/** Offsets from the centre that add up to this many semitones swap places. */
const AXIS_SUM: Record<NegativeAxis, number> = { fifth: 7, tonic: 0, root: 0 };

/** Tonic-relative spelling of each semitone offset: lowered second, third, sixth and seventh, raised fourth. */
const OFFSET_INTERVALS: readonly Interval[] = [
  PERFECT_UNISON,
  MINOR_SECOND,
  MAJOR_SECOND,
  MINOR_THIRD,
  MAJOR_THIRD,
  PERFECT_FOURTH,
  AUGMENTED_FOURTH,
  PERFECT_FIFTH,
  MINOR_SIXTH,
  MAJOR_SIXTH,
  MINOR_SEVENTH,
  MAJOR_SEVENTH,
];

/**
 * The note `sum − offset` semitones above `centre`, where `offset` is the distance of `n`
 * above it. Spelled from the centre with ♭2, ♭3, ♯4, ♭6 and ♭7, so the spelling follows it.
 */
function mirrorNote(centre: Note, n: Note, sum: number): Note {
  const offset = mod12(pitchClass(n) - pitchClass(centre));
  return transpose(centre, OFFSET_INTERVALS[mod12(sum - offset)] ?? PERFECT_UNISON);
}

/**
 * The mirror image of a note in a key. Around the axis between tonic and fifth (the default)
 * that is the pitch class `7 − offset` above the tonic, where `offset` is the note's distance
 * from the tonic; at the tonic it is `−offset`. Spelled from the tonic with ♭2, ♭3, ♯4, ♭6
 * and ♭7, so the spelling follows the key.
 */
export function negativeNote(
  tonic: Note,
  n: Note,
  axis: Exclude<NegativeAxis, "root"> = "fifth",
): Note {
  return mirrorNote(tonic, n, AXIS_SUM[axis]);
}

/** A chord with its symbol and notes. */
export interface NegativeChord {
  readonly symbol: string;
  /** The tones of the chord, in the order the chord lists them. */
  readonly notes: readonly Note[];
  readonly root: Note;
  readonly qualityId: ChordQualityId;
}

export interface NegativeMapping {
  /** Scale degree, 1–7. */
  readonly degree: number;
  readonly roman: string;
  readonly source: NegativeChord;
  /** The mirrored chord. Its notes are listed in the same order as the source's. */
  readonly negative: NegativeChord;
  /** Other names for the same notes (Dm7♭5 for Fm6 in C), simplest first. At most two. */
  readonly alsoReads: readonly string[];
}

/**
 * Mirror a chord in a key, or in any tonality: only the tonic matters, and with the `root`
 * axis not even that.
 */
export function negativeChord(
  k: { readonly tonic: Note },
  root: Note,
  qualityId: ChordQualityId,
  axis: NegativeAxis = "fifth",
): { chord: NegativeChord; alsoReads: string[] } {
  const source = buildChord(root, qualityId).tones.map((tone) => tone.note);
  const centre = axis === "root" ? root : k.tonic;
  const mirrored = source.map((n) => mirrorNote(centre, n, AXIS_SUM[axis]));
  const matches = identifyChords(mirrored.map(pitchClass)).filter((m) => m.omitted.length === 0);
  const best = matches[0];
  if (!best) {
    // Cannot happen for the chords of the library, but fall back to the plain notes.
    const first = mirrored[0] ?? k.tonic;
    return { chord: { symbol: "?", notes: mirrored, root: first, qualityId }, alsoReads: [] };
  }
  const spelled = (pc: number, fallback: Note) =>
    mirrored.find((n) => pitchClass(n) === pc) ?? fallback;
  const rootPc = pitchClass(best.chord.root);
  const negativeRoot = spelled(rootPc, best.chord.root);
  const id = best.chord.quality.id;
  const alsoReads = matches
    .slice(1)
    .filter((m) => pitchClass(m.chord.root) !== rootPc || m.chord.quality.id !== id)
    .slice(0, 2)
    .map((m) => chordSymbol(spelled(pitchClass(m.chord.root), m.chord.root), m.chord.quality.id));
  return {
    chord: {
      symbol: chordSymbol(negativeRoot, id),
      notes: mirrored,
      root: negativeRoot,
      qualityId: id,
    },
    alsoReads,
  };
}

/** The negative of each diatonic chord of a key, triads or seventh chords. */
export function negativeDiatonic(
  k: Key,
  size: "triads" | "sevenths" = "triads",
  axis: NegativeAxis = "fifth",
): NegativeMapping[] {
  const entries = size === "sevenths" ? diatonicSevenths(k) : diatonicTriads(k);
  return entries.map((entry) => {
    const root = entry.notes[0] ?? k.tonic;
    const quality: ChordQualityId = entry.quality;
    const { chord, alsoReads } = negativeChord(k, root, quality, axis);
    return {
      degree: entry.degree,
      roman: entry.roman,
      source: {
        symbol: entry.symbol,
        notes: buildChord(root, quality).tones.map((tone) => tone.note),
        root,
        qualityId: quality,
      },
      negative: chord,
      alsoReads,
    };
  });
}

/** A chord of a progression and its mirror image, both ready to be played. */
export interface NegativeStep {
  readonly source: Chord;
  readonly negative: NegativeChord;
  /** The mirror image built as a chord, for voicing and playing. */
  readonly chord: Chord;
  readonly alsoReads: readonly string[];
}

/** Mirror every chord of a progression in its tonality (only the tonic is needed). */
export function negativeProgression(
  t: { readonly tonic: Note },
  chords: readonly { readonly root: Note; readonly qualityId: ChordQualityId }[],
  axis: NegativeAxis = "fifth",
): NegativeStep[] {
  return chords.map(({ root, qualityId }) => {
    const { chord, alsoReads } = negativeChord(t, root, qualityId, axis);
    return {
      source: buildChord(root, qualityId),
      negative: chord,
      chord: buildChord(chord.root, chord.qualityId),
      alsoReads,
    };
  });
}

/** The note that the tonic turns into: the fifth, the tonic itself, or (per chord) nothing fixed. */
export const tonicMirror = (tonic: Note, axis: NegativeAxis): Note =>
  axis === "fifth" ? negativeNote(tonic, tonic) : tonic;
