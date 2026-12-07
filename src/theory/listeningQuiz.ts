import { CHORD_QUALITIES, type ChordQualityId, type NamedChord, chordOnPitchClass } from "./chords";
import { seededRandom, shuffled } from "./keyQuiz";
import { type KeyboardTone, chordOnKeyboard, inversionCount } from "./voicing";

/**
 * How many chord qualities the listening drill chooses between. "mixups" is the qualities that
 * have been mixed up before, so it has no fixed list.
 */
export type ListeningLevelId =
  | "basic"
  | "triads"
  | "sevenths"
  | "colours"
  | "mixed"
  | "everything"
  | "mixups";

export interface ListeningLevel {
  readonly id: ListeningLevelId;
  readonly name: string;
  readonly qualities: readonly ChordQualityId[];
}

const TRIADS: readonly ChordQualityId[] = ["major", "minor", "diminished", "augmented"];
const SEVENTHS: readonly ChordQualityId[] = [
  "major7",
  "dominant7",
  "minor7",
  "halfDiminished7",
  "diminished7",
  "minorMajor7",
];

const COLOURS: readonly ChordQualityId[] = ["sus2", "sus4", "major6", "minor6"];

export const LISTENING_LEVELS: readonly ListeningLevel[] = [
  { id: "basic", name: "Major or minor", qualities: ["major", "minor"] },
  { id: "triads", name: "Triads", qualities: TRIADS },
  { id: "sevenths", name: "Seventh chords", qualities: SEVENTHS },
  { id: "colours", name: "Sus and sixth chords", qualities: ["major", "minor", ...COLOURS] },
  { id: "mixed", name: "Triads and sevenths", qualities: [...TRIADS, ...SEVENTHS] },
  { id: "everything", name: "Everything", qualities: [...TRIADS, ...COLOURS, ...SEVENTHS] },
  { id: "mixups", name: "My mix-ups", qualities: [] },
];

/** Every quality the drill can ask about, in the order the levels list them. */
const ALL_QUALITIES: readonly ChordQualityId[] = [...TRIADS, ...COLOURS, ...SEVENTHS];

export const DEFAULT_LISTENING_LEVEL: ListeningLevelId = "triads";

export const isListeningLevel = (text: string): text is ListeningLevelId =>
  LISTENING_LEVELS.some((level) => level.id === text);

/** The level, with the qualities of `mixups` for the level of mix-ups. */
export function listeningLevel(
  id: ListeningLevelId,
  mixups: readonly ChordQualityId[] = [],
): ListeningLevel {
  const level = LISTENING_LEVELS.find((l) => l.id === id) ?? LISTENING_LEVELS[1]!;
  return id === "mixups" ? { ...level, qualities: mixups } : level;
}

/** "Which quality is this chord?": a chord to play, in an inversion (0 is root position). */
export interface ListeningQuestion {
  readonly pitchClass: number;
  readonly qualityId: ChordQualityId;
  readonly inversion: number;
}

/** The chord of the question, spelled the usual way for its root. */
export function listeningChord(q: ListeningQuestion): NamedChord {
  return chordOnPitchClass(q.pitchClass, q.qualityId);
}

/** The keys to play and show for the question, from the octave starting at middle C. */
export function listeningKeys(q: ListeningQuestion): KeyboardTone[] {
  return chordOnKeyboard(listeningChord(q), 4, q.inversion);
}

/** Every chord of the level on every root, in root position, in a fixed order. */
export function listeningQuestions(
  level: ListeningLevelId,
  mixups: readonly ChordQualityId[] = [],
): ListeningQuestion[] {
  return listeningLevel(level, mixups).qualities.flatMap((qualityId) =>
    Array.from({ length: 12 }, (_, pitchClass) => ({ pitchClass, qualityId, inversion: 0 })),
  );
}

/**
 * The questions in the order a seed gives, so a link can repeat a set. With `inversions` each
 * chord is also turned over to a random inversion, again decided by the seed.
 */
export function listeningDeck(
  seed: number,
  level: ListeningLevelId = DEFAULT_LISTENING_LEVEL,
  inversions = false,
  mixups: readonly ChordQualityId[] = [],
): ListeningQuestion[] {
  const deck = shuffled(listeningQuestions(level, mixups), seededRandom(seed));
  if (!inversions) return deck;
  const random = seededRandom(seed ^ 0x9e3779b9);
  return deck.map((q) => ({
    ...q,
    inversion: Math.floor(random() * (inversionCount(listeningChord(q)) + 1)),
  }));
}

/** Whether `answer` is the quality that was played. */
export function gradeListening(q: ListeningQuestion, answer: ChordQualityId): boolean {
  return q.qualityId === answer;
}

/** The names the answer buttons carry, in the level's order: "major", "minor", "diminished" … */
export function listeningChoices(
  level: ListeningLevelId,
  mixups: readonly ChordQualityId[] = [],
): { id: ChordQualityId; name: string; symbol: string }[] {
  return listeningLevel(level, mixups).qualities.map((id) => ({
    id,
    name: CHORD_QUALITIES[id].name,
    symbol: CHORD_QUALITIES[id].symbol,
  }));
}

/** A chord quality that was heard as another, and how many times. */
export interface ListeningMixup {
  readonly played: ChordQualityId;
  readonly heard: ChordQualityId;
  readonly count: number;
}

/** The mix-ups so far, the most frequent first. */
export type MixupLog = readonly ListeningMixup[];

const isQuality = (value: unknown): value is ChordQualityId =>
  (ALL_QUALITIES as readonly unknown[]).includes(value);

/** The log with one more time that `played` was heard as `heard`. A right answer changes nothing. */
export function recordMixup(
  log: MixupLog,
  played: ChordQualityId,
  heard: ChordQualityId,
): ListeningMixup[] {
  if (played === heard) return [...log];
  const found = log.find((m) => m.played === played && m.heard === heard);
  const next = found
    ? log.map((m) => (m === found ? { ...m, count: m.count + 1 } : m))
    : [...log, { played, heard, count: 1 }];
  // Stable: ties keep the order they were first made in.
  return next
    .map((m, i) => ({ m, i }))
    .sort((a, b) => b.m.count - a.m.count || a.i - b.i)
    .map(({ m }) => m);
}

/** The qualities of the mix-ups, for the level that practises them, in the levels' order. */
export function mixupQualities(log: MixupLog): ChordQualityId[] {
  const used = new Set(log.flatMap((m) => [m.played, m.heard]));
  return ALL_QUALITIES.filter((id) => used.has(id));
}

/** A stored log read back. Anything that is not a mix-up of two known qualities is dropped. */
export function parseMixupLog(value: unknown): ListeningMixup[] {
  if (!Array.isArray(value)) return [];
  let log: ListeningMixup[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const { played, heard, count } = item as Record<string, unknown>;
    if (!isQuality(played) || !isQuality(heard) || played === heard) continue;
    const times = typeof count === "number" && Number.isInteger(count) && count > 0 ? count : 1;
    for (let i = 0; i < Math.min(times, 999); i++) log = recordMixup(log, played, heard);
  }
  return log;
}
