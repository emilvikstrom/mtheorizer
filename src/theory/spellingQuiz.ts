import {
  CHORD_GROUPS,
  CHORD_QUALITIES,
  CHORD_QUALITY_IDS,
  type ChordGroupId,
  type ChordQualityId,
  buildChord,
} from "./chords";
import { seededRandom, shuffled } from "./keyQuiz";
import {
  LETTERS,
  type Note,
  formatNote,
  formatNoteAscii,
  mod12,
  naturalPitchClass,
  note,
  noteEquals,
  parseNote,
} from "./notes";
import { SCALES, type ScaleId, buildScale, scaleLabel } from "./scales";
import { inversionCount, inversionName } from "./voicing";

/** What a spelling question can be about: a chord family, or the scales. */
export type SpellingGroupId = ChordGroupId | "scales";

export const SPELLING_GROUPS: readonly { readonly id: SpellingGroupId; readonly name: string }[] = [
  ...CHORD_GROUPS,
  { id: "scales", name: "Scales" },
];

export const ALL_SPELLING_GROUPS: readonly SpellingGroupId[] = SPELLING_GROUPS.map((g) => g.id);

export const isSpellingGroup = (text: string): text is SpellingGroupId =>
  (ALL_SPELLING_GROUPS as readonly string[]).includes(text);

/**
 * How hard the drill is about the order of the notes: any order, in order from the root (or the
 * tonic of a scale), or in order from the bass of a chord turned over to an inversion.
 */
export type SpellingOrder = "any" | "root" | "inversions";

export const SPELLING_ORDERS: readonly { readonly id: SpellingOrder; readonly name: string }[] = [
  { id: "any", name: "Any order" },
  { id: "root", name: "In order from the root" },
  { id: "inversions", name: "In order, with inversions" },
];

export const isSpellingOrder = (text: string): text is SpellingOrder =>
  SPELLING_ORDERS.some((o) => o.id === text);

/** "Spell the chord `qualityId` on `root`", turned over to `inversion` when there is one. */
export interface ChordSpelling {
  readonly kind: "chord";
  readonly group: ChordGroupId;
  readonly root: Note;
  readonly qualityId: ChordQualityId;
  /** 1 for the first inversion and so on; left out for root position. */
  readonly inversion?: number;
}

/** "Spell the `scaleId` scale on `tonic`." */
export interface ScaleSpelling {
  readonly kind: "scale";
  readonly group: "scales";
  readonly tonic: Note;
  readonly scaleId: ScaleId;
}

export type SpellingQuestion = ChordSpelling | ScaleSpelling;

const WHITE_KEYS = new Set([0, 2, 4, 5, 7, 9, 11]);

/** The roots asked about: the seven white keys, five sharps (C♯ … A♯) and five flats (D♭ … B♭). */
export function spellingRoots(): Note[] {
  return LETTERS.flatMap((letter) =>
    [0, 1, -1]
      .filter(
        (accidental) =>
          accidental === 0 || !WHITE_KEYS.has(mod12(naturalPitchClass(letter) + accidental)),
      )
      .map((accidental) => note(letter, accidental)),
  );
}

/** The tones the answer has to contain, and those it may also contain (a dropped fifth, say). */
export function expectedNotes(q: SpellingQuestion): { required: Note[]; optional: Note[] } {
  if (q.kind === "scale") {
    return { required: buildScale(q.tonic, SCALES[q.scaleId]), optional: [] };
  }
  const { tones } = buildChord(q.root, q.qualityId);
  return {
    required: tones.filter((t) => !t.optional).map((t) => t.note),
    optional: tones.filter((t) => t.optional).map((t) => t.note),
  };
}

/** A triple sharp or flat can neither be chosen nor typed in this drill, so such questions are left out. */
function askable(q: SpellingQuestion): boolean {
  const { required, optional } = expectedNotes(q);
  return [...required, ...optional].every((n) => Math.abs(n.accidental) <= 2);
}

/** Every question of the `groups` (all of them by default), in a fixed order. */
export function spellingQuestions(
  groups: readonly SpellingGroupId[] = ALL_SPELLING_GROUPS,
): SpellingQuestion[] {
  const roots = spellingRoots();
  const questions: SpellingQuestion[] = [];
  for (const qualityId of CHORD_QUALITY_IDS) {
    const group = CHORD_QUALITIES[qualityId].group;
    if (!groups.includes(group)) continue;
    for (const root of roots) questions.push({ kind: "chord", group, root, qualityId });
  }
  if (groups.includes("scales")) {
    for (const scaleId of Object.keys(SCALES) as ScaleId[]) {
      for (const tonic of roots) questions.push({ kind: "scale", group: "scales", tonic, scaleId });
    }
  }
  return questions.filter(askable);
}

/** The question as it is asked: "E♭m7", "E♭m7, 1st inversion" or "E♭ Dorian scale". */
export function spellingTitle(q: SpellingQuestion): string {
  if (q.kind === "scale") return `${formatNote(q.tonic)} ${scaleLabel(SCALES[q.scaleId])} scale`;
  const symbol = `${formatNote(q.root)}${CHORD_QUALITIES[q.qualityId].symbol}`;
  return q.inversion ? `${symbol}, ${inversionName(q.inversion).toLowerCase()}` : symbol;
}

/**
 * The question without its inversion, for the log of questions answered wrong:
 * "chord:Eb:minor7" or "scale:F#:dorian".
 */
export function spellingId(q: SpellingQuestion): string {
  return q.kind === "chord"
    ? `chord:${formatNoteAscii(q.root)}:${q.qualityId}`
    : `scale:${formatNoteAscii(q.tonic)}:${q.scaleId}`;
}

/**
 * The notes in the order they are asked for: a scale from its tonic, a chord from its bass (the
 * root, unless it is turned over). The tones within the octave are turned over and the
 * extensions (9, 11, 13) stay on top.
 */
export function spellingSequence(q: SpellingQuestion): Note[] {
  if (q.kind === "scale") return buildScale(q.tonic, SCALES[q.scaleId]);
  const { tones } = buildChord(q.root, q.qualityId);
  const inOctave = tones.filter((t) => t.interval.semitones < 12);
  const above = tones.filter((t) => t.interval.semitones >= 12);
  const turn = q.inversion ?? 0;
  return [...inOctave.slice(turn), ...inOctave.slice(0, turn), ...above].map((t) => t.note);
}

/** How an answer fared against the spelling the theory module gives. */
export interface SpellingGrade {
  readonly right: boolean;
  /** Tones that had to be there and are not. */
  readonly missing: Note[];
  /** Answered tones that do not belong, among them right pitch classes with the wrong spelling. */
  readonly wrong: Note[];
  /** The notes are the right ones but not in the order asked for. */
  readonly outOfOrder: boolean;
}

/**
 * Grades a spelled answer. The order does not matter and a tone given twice counts once, but
 * the spelling does: D♯ for E♭ is wrong. A chord's optional tones may be left out.
 */
export function gradeSpelling(
  q: SpellingQuestion,
  answer: readonly Note[],
  ordered = false,
): SpellingGrade {
  const { required, optional } = expectedNotes(q);
  const given = answer.filter((n, i) => answer.findIndex((m) => noteEquals(m, n)) === i);
  const has = (list: readonly Note[], n: Note) => list.some((m) => noteEquals(m, n));
  const missing = required.filter((n) => !has(given, n));
  const wrong = given.filter((n) => !has(required, n) && !has(optional, n));
  const notes = missing.length === 0 && wrong.length === 0;
  // In order: the sequence asked for, without the optional tones that were left out.
  const sequence = spellingSequence(q).filter((n) => has(required, n) || has(given, n));
  const outOfOrder =
    notes && ordered && !sequence.every((n, i) => given[i] && noteEquals(given[i], n));
  return { right: notes && !outOfOrder, missing, wrong, outOfOrder };
}

/** The spellings of a pitch class with up to two accidentals, naturals first: E, E♯ … F♭, D𝄫 for pitch class 4. */
export function allSpellings(pc: number): Note[] {
  const target = mod12(pc);
  const spellings: Note[] = [];
  for (const letter of LETTERS) {
    let offset = mod12(target - naturalPitchClass(letter));
    if (offset > 6) offset -= 12;
    if (Math.abs(offset) <= 2) spellings.push(note(letter, offset));
  }
  // 0, +1, -1, +2, -2
  const rank = (n: Note) => Math.abs(n.accidental) * 2 - (n.accidental > 0 ? 1 : 0);
  return spellings.sort((a, b) => rank(a) - rank(b));
}

/** The notes of a typed answer ("Eb G Bb", "E♭, G, B♭"), or undefined when it holds no note or a word that is none. */
export function parseSpelledNotes(text: string): Note[] | undefined {
  const words = text
    .replace(/𝄪/gu, "##")
    .replace(/𝄫/gu, "bb")
    .split(/[\s,;]+/u)
    .filter(Boolean);
  if (words.length === 0) return undefined;
  try {
    return words.map(parseNote);
  } catch {
    return undefined;
  }
}

/**
 * The questions in the order a seed gives, so a link can repeat a set. With `inversions` each
 * chord is also turned over, again decided by the seed, but never so that a tone that may be left
 * out ends up in the bass. `only` keeps the questions with these ids (`spellingId`).
 */
export function spellingDeck(
  seed: number,
  groups: readonly SpellingGroupId[] = ALL_SPELLING_GROUPS,
  order: SpellingOrder = "any",
  only?: readonly string[],
): SpellingQuestion[] {
  const kept = only ? new Set(only) : undefined;
  const deck = shuffled(spellingQuestions(groups), seededRandom(seed)).filter(
    (q) => !kept || kept.has(spellingId(q)),
  );
  if (order !== "inversions") return deck;
  const random = seededRandom(seed ^ 0x9e3779b9);
  return deck.map((q) => {
    if (q.kind === "scale") return q;
    const chord = buildChord(q.root, q.qualityId);
    const inversion = Math.floor(random() * (inversionCount(chord) + 1));
    const bass = chord.tones.filter((t) => t.interval.semitones < 12)[inversion];
    return inversion > 0 && bass && !bass.optional ? { ...q, inversion } : q;
  });
}

/**
 * The questions answered wrong, as ids (`spellingId`), oldest first. A question stays in the log
 * until it is answered right.
 */
export type SpellingMissLog = readonly string[];

/** The log after `q` was answered, right or wrong. */
export function recordSpelling(
  log: SpellingMissLog,
  q: SpellingQuestion,
  right: boolean,
): string[] {
  const id = spellingId(q);
  const rest = log.filter((entry) => entry !== id);
  return right ? rest : [...rest, id];
}

/** The questions of the log that can still be asked, in the log's order; unknown ids are dropped. */
export function missedSpellings(log: SpellingMissLog): SpellingQuestion[] {
  const all = new Map(spellingQuestions().map((q) => [spellingId(q), q]));
  return log.flatMap((id) => {
    const q = all.get(id);
    return q ? [q] : [];
  });
}
