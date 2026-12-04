import { type ChordQualityId, type ChordRole, buildChord, chordSymbol } from "./chords";
import {
  AUGMENTED_FOURTH,
  AUGMENTED_SIXTH,
  MAJOR_SEVENTH,
  MAJOR_THIRD,
  PERFECT_FIFTH,
  PERFECT_FOURTH,
  PERFECT_UNISON,
  type Interval,
  MAJOR_SECOND,
  MINOR_SECOND,
  MINOR_SIXTH,
  MINOR_THIRD,
  transpose,
} from "./intervals";
import { type Key } from "./keys";
import { type Note, formatNote, mod12, noteEquals, pitchClass } from "./notes";
import { type VoicedProgression, linkVoicings } from "./voiceLeading";
import { type KeyboardTone, type VoicedTone, midiOf } from "./voicing";

/**
 * Classical chromatic chords: the Neapolitan sixth and the three augmented
 * sixth chords. They are built from the tonic by interval, so the spelling is
 * the one the voice leading asks for: F♯ (never G♭) in the German sixth in C.
 */

export type ChromaticChordId = "neapolitan" | "italian" | "french" | "german";

/** A dominant-type chord that sounds the same as an augmented sixth chord. */
export interface SoundsLike {
  /** Chord symbol, e.g. "A♭7" for the German sixth in C. */
  readonly symbol: string;
  readonly root: Note;
  readonly qualityId: ChordQualityId;
  /** The notes of that chord, as it spells them: A♭–C–E♭–G♭. */
  readonly notes: readonly Note[];
  /** The one key that is spelled two ways: F♯ in the augmented sixth, G♭ in the dominant chord. */
  readonly respelled: { readonly here: Note; readonly there: Note };
}

export interface ChromaticChord {
  readonly id: ChromaticChordId;
  readonly name: string;
  /** Short label as written in analysis: ♭II6, It+6, Fr+6, Ger+6. */
  readonly roman: string;
  /** Lowest note first: F–A♭–D♭ for the Neapolitan sixth in C (first inversion). */
  readonly notes: readonly Note[];
  readonly bass: Note;
  /** The root, where the chord has one: the Neapolitan has ♭II, augmented sixths have none. */
  readonly root?: Note;
  /** Chord symbol where the chord has one: D♭/F. Augmented sixths have none. */
  readonly symbol?: string;
  /** A chord to open in the chord view: the Neapolitan triad, or the dominant seventh it sounds like. */
  readonly open?: { readonly root: Note; readonly qualityId: ChordQualityId };
  readonly soundsLike?: SoundsLike;
  /** One sentence on what the chord is and where it goes. */
  readonly description: string;
}

function soundsLike(root: Note, qualityId: ChordQualityId, sharp4: Note): SoundsLike {
  const notes = buildChord(root, qualityId).tones.map((tone) => tone.note);
  const there = notes.find((n) => pitchClass(n) === pitchClass(sharp4));
  return {
    symbol: chordSymbol(root, qualityId),
    root,
    qualityId,
    notes,
    respelled: { here: sharp4, there: there ?? sharp4 },
  };
}

/**
 * The Neapolitan sixth and the Italian, French and German sixths of a key.
 * They are spelled the same in a major key and its parallel minor, since all
 * four use the lowered second or lowered sixth degree.
 *
 * - Neapolitan sixth: the major triad on ♭II in first inversion, so the third is in the bass
 *   (D♭/F in C: F–A♭–D♭).
 * - Augmented sixth chords share ♭6 in the bass and ♯4 above, which open out to an octave on
 *   the dominant. Italian adds the tonic (A♭–C–F♯); French adds 2 as well (A♭–C–D–F♯);
 *   German adds ♭3 instead (A♭–C–E♭–F♯).
 */
export function chromaticChords(k: Key): ChromaticChord[] {
  const tonic = k.tonic;
  const flat2 = transpose(tonic, MINOR_SECOND);
  const flat6 = transpose(tonic, MINOR_SIXTH);
  const sharp4 = transpose(tonic, AUGMENTED_FOURTH);
  const flat3 = transpose(tonic, MINOR_THIRD);
  const two = transpose(tonic, MAJOR_SECOND);

  const triad = buildChord(flat2, "major").tones.map((tone) => tone.note);
  const third = triad[1] ?? flat2;
  const fifth = triad[2] ?? flat2;

  return [
    {
      id: "neapolitan",
      name: "Neapolitan sixth",
      roman: "♭II6",
      notes: [third, fifth, flat2],
      bass: third,
      root: flat2,
      symbol: `${chordSymbol(flat2, "major")}/${formatNote(third)}`,
      open: { root: flat2, qualityId: "major" },
      description:
        "A major triad on the lowered second degree with its third in the bass. It stands in for the subdominant and leads to the dominant.",
    },
    {
      id: "italian",
      name: "Italian sixth",
      roman: "It+6",
      notes: [flat6, tonic, sharp4],
      bass: flat6,
      description:
        "Lowered sixth in the bass, the tonic and the raised fourth. The outer notes are an augmented sixth that opens out to an octave on the dominant.",
    },
    {
      id: "french",
      name: "French sixth",
      roman: "Fr+6",
      notes: [flat6, tonic, two, sharp4],
      bass: flat6,
      soundsLike: soundsLike(two, "dominant7Flat5", sharp4),
      open: { root: two, qualityId: "dominant7Flat5" },
      description:
        "The Italian sixth with the second degree added. It sounds like a dominant seventh with a flattened fifth on the second degree.",
    },
    {
      id: "german",
      name: "German sixth",
      roman: "Ger+6",
      notes: [flat6, tonic, flat3, sharp4],
      bass: flat6,
      soundsLike: soundsLike(flat6, "dominant7", sharp4),
      open: { root: flat6, qualityId: "dominant7" },
      description:
        "The Italian sixth with the lowered third added. It sounds like a dominant seventh on the lowered sixth, but the seventh is spelled as a raised fourth because it moves up to the dominant.",
    },
  ];
}

/**
 * The chord on the keyboard with its bass lowest, in `octave`, and the other tones stacked close
 * above it: F4–A♭4–D♭5 for the Neapolitan sixth in C.
 */
export function chromaticOnKeyboard(chord: ChromaticChord, octave = 4): KeyboardTone[] {
  let midi = midiOf(pitchClass(chord.bass), octave);
  return chord.notes.map((note, i) => {
    midi += mod12(pitchClass(note) - midi);
    return {
      note,
      midi,
      isRoot: chord.root !== undefined && noteEquals(note, chord.root),
      isBass: i === 0,
      role: i === 0 ? "bass" : "tone",
    };
  });
}

// --- Cadences ---------------------------------------------------------------

/** One chord of a chromatic cadence, as it is voiced. */
export interface ChromaticCadenceChord {
  /** "♭II6", "Ger+6", "I⁶₄" or "V". */
  readonly roman: string;
  /** Chord symbol where the chord has one ("D♭/F", "C/G", "G"), otherwise the short name. */
  readonly symbol: string;
}

export interface ChromaticCadence {
  readonly name: string;
  readonly description: string;
  readonly chords: readonly ChromaticCadenceChord[];
  /** Four voices, bass lowest, and how each moves on. */
  readonly voiced: VoicedProgression;
}

/** A voice: the interval from the tonic (which spells it), an octave, and its part in the chord. */
type Voice = readonly [interval: Interval, octaves: number, role: ChordRole, inChord: Interval];

/** The dominant triad spelled on the tonic: 5, 7 and 2. */
const V_ROOT = (octaves: number): Voice => [PERFECT_FIFTH, octaves, "root", PERFECT_UNISON];
const V_THIRD = (octaves: number): Voice => [MAJOR_SEVENTH, octaves, "third", MAJOR_THIRD];
const V_FIFTH = (octaves: number): Voice => [MAJOR_SECOND, octaves, "fifth", PERFECT_FIFTH];

/**
 * The two classical cadences with a chromatic chord before the dominant, in four voices:
 *
 * - ♭II6 → V: in C, F–F–A♭–D♭ to G–D–G–B. The bass rises and the upper voices fall; D♭ goes
 *   down to the leading tone.
 * - Ger+6 → I⁶₄ → V: A♭–C–E♭–F♯ to G–C–E–G to G–B–D–G. The outer voices of the augmented sixth
 *   open to an octave on the dominant, and the tonic chord over it delays V, which hides the
 *   parallel fifths of going there straight away.
 */
export function chromaticCadences(k: Key): ChromaticCadence[] {
  const { tonic } = k;
  const tonicMidi = midiOf(pitchClass(tonic), 4);
  const tonicThird = k.mode === "major" ? MAJOR_THIRD : MINOR_THIRD;
  const voice = ([by, octaves, role, inChord]: Voice): VoicedTone => ({
    note: transpose(tonic, by),
    midi: tonicMidi + by.semitones + 12 * octaves,
    role,
    interval: inChord,
    optional: false,
  });
  const voicedAs = (...chords: readonly (readonly Voice[])[]) =>
    linkVoicings(chords.map((voices) => voices.map(voice)));

  const neapolitan = chromaticChords(k).find((c) => c.id === "neapolitan");
  const five = transpose(tonic, PERFECT_FIFTH);
  const dominant: ChromaticCadenceChord = { roman: "V", symbol: chordSymbol(five, "major") };
  const i64: ChromaticCadenceChord = {
    roman: k.mode === "major" ? "I⁶₄" : "i⁶₄",
    symbol: `${chordSymbol(tonic, k.mode)}/${formatNote(five)}`,
  };

  return [
    {
      name: "Neapolitan",
      description:
        "♭II6–V: the Neapolitan sixth takes the subdominant's place. The bass goes up a step while ♭2 falls to the leading tone.",
      chords: [{ roman: "♭II6", symbol: neapolitan?.symbol ?? "♭II6" }, dominant],
      voiced: voicedAs(
        [
          [PERFECT_FOURTH, -1, "third", MAJOR_THIRD],
          [PERFECT_FOURTH, 0, "third", MAJOR_THIRD],
          [MINOR_SIXTH, 0, "fifth", PERFECT_FIFTH],
          [MINOR_SECOND, 1, "root", PERFECT_UNISON],
        ],
        [V_ROOT(-1), V_FIFTH(0), V_ROOT(0), V_THIRD(0)],
      ),
    },
    {
      name: "German sixth",
      description: `Ger+6–${i64.roman}–V: the outer voices, ♭6 and ♯4, open out to the dominant note. The tonic chord over that bass then settles on V.`,
      chords: [{ roman: "Ger+6", symbol: "Ger+6" }, i64, dominant],
      voiced: voicedAs(
        [
          [MINOR_SIXTH, -1, "bass", PERFECT_UNISON],
          [PERFECT_UNISON, 0, "third", MAJOR_THIRD],
          [MINOR_THIRD, 0, "fifth", PERFECT_FIFTH],
          [AUGMENTED_FOURTH, 0, "sixth", AUGMENTED_SIXTH],
        ],
        [
          [PERFECT_FIFTH, -1, "fifth", PERFECT_FIFTH],
          [PERFECT_UNISON, 0, "root", PERFECT_UNISON],
          [tonicThird, 0, "third", tonicThird],
          [PERFECT_FIFTH, 0, "fifth", PERFECT_FIFTH],
        ],
        [V_ROOT(-1), V_THIRD(-1), V_FIFTH(0), V_ROOT(0)],
      ),
    },
  ];
}
