import { type Chord, type ChordQualityId, buildChord, preferredRootSpelling } from "./chords";
import { type Note, mod12, pitchClass } from "./notes";

/** One way to substitute a dominant chord: the substitute's quality, and why it works. */
export interface SubstituteOption {
  readonly quality: ChordQualityId;
  /** Why this substitute: what the two chords share and what the change brings. */
  readonly reason: string;
  /** How many keys (pitch classes) the two chords have in common, from any root. */
  readonly shares: number;
}

const option = (quality: ChordQualityId, shares: number, reason: string): SubstituteOption => ({
  quality,
  shares,
  reason,
});

const SAME_TYPE =
  "Same chord type: the third and seventh are the same two keys with their roles swapped.";
const SUSPENDED =
  "Keeps the suspension. The two suspended chords have no key in common, but the substitute still resolves down a half step instead of down a fifth.";

/**
 * The substitutes of each dominant chord, the usual one first. A substitute keeps the colour of the
 * original where it can: a ninth stays a ninth and the altered ninths stay altered. A thirteenth
 * becomes a seventh with a sharp eleven (G13 → D♭7♯11), since G13's root is the ♯11 of D♭. A
 * suspended chord stays suspended, though the two sus chords have no key in common. The altered
 * 7♭13 and 7♯5♯9 become plain extended chords, since their altered tones are the substitute's own
 * ninth and thirteenth. `shares` is documented here and checked from every root in the tests.
 */
export const TRITONE_SUBSTITUTES: Readonly<
  Partial<Record<ChordQualityId, readonly SubstituteOption[]>>
> = {
  dominant7: [
    option("dominant7", 2, SAME_TYPE),
    option(
      "dominant9",
      2,
      "Adds a ninth on top of the substitute; the third and seventh still swap roles.",
    ),
  ],
  dominant9: [
    option(
      "dominant9",
      2,
      "Keeps the ninth: the third and seventh swap roles, and both chords have a ninth on top.",
    ),
    option(
      "dominant7Sharp11",
      3,
      "The original root becomes the ♯11 of the substitute, so it can stay on top while the bass moves down a half step.",
    ),
  ],
  dominant11: [
    option(
      "dominant11",
      2,
      "Same chord type: an eleventh over the third and seventh, which swap roles.",
    ),
  ],
  dominant13: [
    option(
      "dominant7Sharp11",
      3,
      "The original root becomes the ♯11 of the substitute, so the lydian dominant keeps the most keys.",
    ),
    option(
      "dominant13",
      2,
      "Same chord type: only the third and seventh are shared, but the thirteenth sound stays.",
    ),
  ],
  dominant7Flat9: [
    option(
      "dominant7Flat9",
      4,
      "Same chord type: both hold the same diminished seventh chord over their roots, so four keys are shared.",
    ),
    option(
      "dominant7Sharp11",
      4,
      "The original root becomes the ♯11 and the ♭9 the fifth: a lighter sound that still shares four keys.",
    ),
  ],
  dominant7Sharp9: [
    option("dominant7Sharp9", 2, SAME_TYPE),
    option(
      "dominant13",
      3,
      "The ♯9 of the original is the thirteenth of the substitute, so it stays as a softer colour.",
    ),
  ],
  dominant7Flat13: [
    option(
      "dominant9",
      3,
      "The ♭13 of the original is the ninth of the substitute, so the colour note is kept along with the third and seventh.",
    ),
    option(
      "dominant7",
      2,
      "A plain dominant seventh: only the third and seventh are shared, with their roles swapped.",
    ),
  ],
  dominant7Sharp5Sharp9: [
    option(
      "dominant13",
      4,
      "The ♯5 and ♯9 of the original are the ninth and thirteenth of the substitute: four keys in common, the altered sound as a plain thirteenth.",
    ),
    option(
      "dominant9",
      3,
      "The ♯5 of the original is the ninth of the substitute; the ♯9 is left out for a lighter chord.",
    ),
  ],
  dominant7Sus4: [option("dominant7Sus4", 0, SUSPENDED)],
  dominant9Sus4: [option("dominant9Sus4", 0, SUSPENDED)],
  dominant13Sus4: [option("dominant13Sus4", 0, SUSPENDED)],
};

/** A dominant chord and the dominant chord a tritone away that can stand in for it. */
export interface TritoneSubstitution {
  readonly original: Chord;
  readonly substitute: Chord;
  /** Why this substitute works. */
  readonly reason: string;
  /**
   * The keys the two chords have in common (by pitch class), each as its own chord spells them and
   * lowest first. For G7 and D♭7 they are the third and seventh, B–F and F–C♭, which swap roles;
   * longer chords can share more (G13 and D♭7♯11 also share G). Empty for sus chords.
   */
  readonly shared: {
    readonly original: readonly Note[];
    readonly substitute: readonly Note[];
  };
}

/** Whether a chord is a plain dominant seventh. */
export function isDominantSeventh(chord: { readonly quality?: { readonly id: string } }): boolean {
  return chord.quality?.id === "dominant7";
}

/**
 * Whether a chord has a tritone substitute: the dominant seventh and its 9, 11, 13, 7♭9, 7♯9,
 * 7♭13, 7♯5♯9, 7sus4, 9sus4 and 13sus4 variants.
 */
export function hasTritoneSubstitute(chord: {
  readonly quality?: { readonly id: string };
}): boolean {
  return chord.quality !== undefined && chord.quality.id in TRITONE_SUBSTITUTES;
}

/**
 * The tritone substitutes of a dominant chord, the usual one first: dominant chords whose root lies
 * a tritone above (G7 → D♭7, G13 → D♭7♯11 or D♭13), each with the reason it works (see
 * `TRITONE_SUBSTITUTES`). The chords share their third and seventh, which only swap roles, and the
 * substitute resolves down a half step (D♭7 → C) instead of down a fifth (G7 → C). The root is
 * spelled for the fewest accidentals, as for every other chord. Anything that is not such a
 * dominant chord has none.
 */
export function tritoneSubstitutes(chord: Chord): TritoneSubstitution[] {
  const options = chord.quality ? TRITONE_SUBSTITUTES[chord.quality.id] : undefined;
  if (!options) return [];
  const pcs = (c: Chord) => new Set(c.tones.map((t) => pitchClass(t.note)));
  const common = (c: Chord, other: Set<number>) =>
    c.tones.filter((t) => other.has(pitchClass(t.note))).map((t) => t.note);
  const inOriginal = pcs(chord);
  return options.map(({ quality, reason }) => {
    const root = preferredRootSpelling(mod12(pitchClass(chord.root) + 6), quality);
    const substitute = buildChord(root, quality);
    return {
      original: chord,
      substitute,
      reason,
      shared: {
        original: common(chord, pcs(substitute)),
        substitute: common(substitute, inOriginal),
      },
    };
  });
}

/** The usual tritone substitute of a dominant chord (the first of `tritoneSubstitutes`). */
export const tritoneSubstitute = (chord: Chord): TritoneSubstitution | undefined =>
  tritoneSubstitutes(chord)[0];
