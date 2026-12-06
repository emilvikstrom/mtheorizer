import { buildChord } from "./chords";
import type { ProgressionChord } from "./progressions";
import {
  type Tonality,
  type TonalityId,
  chordSource,
  isPentatonicTonality,
  tonalityTriads,
} from "./tonality";

/**
 * Cadences of the modes and the other tonalities. A mode has no leading tone (or no major V), so
 * its endings come from the chords that hold its colour instead: ♭VII–i in dorian, ♭II–i in
 * phrygian, II–I in lydian. Each is a list of scale degrees, built from the tonality's own triads,
 * so it is spelled right on every tonic. Major has the four classical cadences (`CADENCES`) and
 * none of these.
 */

export interface ModalCadence {
  /** E.g. "Phrygian". */
  readonly name: string;
  /** Scale degrees of the tonality's own triads, ending on the tonic. */
  readonly degrees: readonly number[];
  /** One line on what the ending sounds like. */
  readonly description: string;
}

const cadence = (name: string, degrees: number[], description: string): ModalCadence => ({
  name,
  degrees,
  description,
});

const MODAL_CADENCES: Record<
  Exclude<
    TonalityId,
    "major" | "majorPentatonic" | "minorPentatonic" | "majorBlues" | "minorBlues"
  >,
  readonly ModalCadence[]
> = {
  naturalMinor: [
    cadence(
      "Aeolian",
      [6, 7, 1],
      "♭VI–♭VII–i: two major chords climb a step at a time to the tonic, the rock and film-score ending without a leading tone.",
    ),
    cadence(
      "Minor v",
      [5, 1],
      "v–i: the natural minor dominant, softer than V–i since nothing leads up a half step.",
    ),
  ],
  harmonicMinor: [
    cadence("Authentic", [5, 1], "V–i: the major dominant and its leading tone pull hard to i."),
    cadence(
      "Leading-tone",
      [7, 1],
      "vii°–i: the diminished chord on the raised seventh resolves up a half step.",
    ),
  ],
  melodicMinor: [
    cadence("Authentic", [5, 1], "V–i: the raised seventh gives a major V, as in harmonic minor."),
    cadence(
      "Major plagal",
      [4, 1],
      "IV–i: the raised sixth makes IV major, a brighter Amen into a minor tonic.",
    ),
  ],
  dorian: [
    cadence(
      "Dorian plagal",
      [4, 1],
      "IV–i: the major IV holds the ♮6 that makes dorian dorian; the classic soul and funk vamp.",
    ),
    cadence(
      "Subtonic",
      [7, 1],
      "♭VII–i: a whole step up to the tonic with no leading tone, plain and modal.",
    ),
  ],
  phrygian: [
    cadence(
      "Phrygian",
      [2, 1],
      "♭II–i: the root falls a half step to the tonic, dark and Spanish-sounding.",
    ),
    cadence(
      "Subtonic",
      [7, 1],
      "♭vii–i: a minor chord a whole step below the tonic, sombre and still.",
    ),
  ],
  lydian: [
    cadence(
      "Lydian",
      [2, 1],
      "II–I: the major II holds the ♯4 and floats down a step to the tonic.",
    ),
    cadence(
      "Leading-tone",
      [7, 1],
      "vii–I: a minor chord on the leading tone, which lydian keeps, rises a half step home.",
    ),
  ],
  mixolydian: [
    cadence(
      "Mixolydian",
      [7, 1],
      "♭VII–I: the major chord a whole step down resolves up to the tonic, the rock ending.",
    ),
    cadence(
      "Minor v",
      [5, 1],
      "v–I: the ♭7 makes the dominant minor, so it eases rather than pulls.",
    ),
  ],
  locrian: [
    cadence(
      "Locrian",
      [2, 1],
      "♭II–i°: the half step down lands on a diminished tonic, which never sounds like home.",
    ),
    cadence(
      "Locrian plagal",
      [4, 1],
      "iv–i°: the minor iv to the diminished tonic, more an unsettled pause than an ending.",
    ),
  ],
  phrygianDominant: [
    cadence(
      "Flamenco",
      [2, 1],
      "♭II–I: the half step down onto a major tonic, the end of every flamenco phrase.",
    ),
    cadence(
      "Andalusian",
      [4, 2, 1],
      "iv–♭II–I: the minor iv steps down through ♭II to the major tonic.",
    ),
  ],
  lydianDominant: [
    cadence("Lydian", [2, 1], "II–I: the major II with the ♯4 falls a step to the tonic."),
    cadence("Minor v", [5, 1], "v–I: the ♭7 makes the dominant minor, so the ending is gentle."),
  ],
  mixolydianFlat6: [
    cadence(
      "Subtonic",
      [7, 1],
      "♭VII–I: the major chord a whole step down climbs to the tonic, as in mixolydian.",
    ),
    cadence("Minor plagal", [4, 1], "iv–I: the ♭6 makes iv minor, a bittersweet Amen into major."),
  ],
};

/**
 * The cadences of a tonality besides the four classical ones; none for major. A pentatonic or
 * blues tonality has its parent key's.
 */
export function modalCadences(id: TonalityId): readonly ModalCadence[] {
  const source = chordSource(id);
  return source === "major" || isPentatonicTonality(source) ? [] : MODAL_CADENCES[source];
}

/** The chords of `c` in `t`, with their step numbers. */
export function modalCadenceChords(c: ModalCadence, t: Tonality): ProgressionChord[] {
  const triads = tonalityTriads(t);
  return c.degrees.map((degree) => {
    const triad = triads[degree - 1];
    const root = triad?.notes[0];
    if (!triad || !root) throw new Error(`No scale degree ${degree}`);
    return {
      step: { degree, quality: triad.quality, roman: triad.roman },
      chord: buildChord(root, triad.quality),
    };
  });
}
