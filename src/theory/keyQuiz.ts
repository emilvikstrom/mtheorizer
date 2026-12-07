import {
  CIRCLE_OF_FIFTHS,
  type Key,
  type KeyMode,
  type SignatureKind,
  key,
  formatKey,
  keySignature,
  relativeKey,
} from "./keys";
import { type Note } from "./notes";

/** A key signature as an answer: how many sharps or flats (`none` means zero). */
export interface SignatureAnswer {
  readonly kind: SignatureKind;
  readonly count: number;
}

/** "How many sharps or flats does `key` have?" */
export interface CountQuestion {
  readonly type: "count";
  readonly key: Key;
}

/** "Which `mode` key has `signature`?" The signature is that of `key`, the intended answer. */
export interface FindQuestion {
  readonly type: "find";
  readonly key: Key;
  readonly mode: KeyMode;
  readonly signature: SignatureAnswer;
}

export type KeyQuestion = CountQuestion | FindQuestion;

/** The signature of `k` as an answer, as `keys.ts` works it out. */
export function signatureOf(k: Key): SignatureAnswer {
  const { kind, accidentals } = keySignature(k);
  return { kind, count: accidentals.length };
}

export function sameSignature(a: SignatureAnswer, b: SignatureAnswer): boolean {
  return a.count === b.count && (a.count === 0 || a.kind === b.kind);
}

/** Every signature there is: none, one to seven sharps and one to seven flats. */
export const SIGNATURES: readonly SignatureAnswer[] = [
  { kind: "none", count: 0 },
  ...[1, 2, 3, 4, 5, 6, 7].map((count) => ({ kind: "sharps" as const, count })),
  ...[1, 2, 3, 4, 5, 6, 7].map((count) => ({ kind: "flats" as const, count })),
];

/**
 * The keys that have a signature of seven accidentals or fewer: 15 majors and their 15
 * relative minors. They cover all 12 + 12 keys, and B, F♯ and D♭ (and their minors) also
 * come with their other spelling (C♭, G♭ and C♯), which has a signature of its own.
 */
export function allKeys(): Key[] {
  const majors = CIRCLE_OF_FIFTHS.flat().map((tonic) => key(tonic, "major"));
  return [...majors, ...majors.map(relativeKey)];
}

/** The most accidentals a key signature has; asking for up to this many is no limit at all. */
export const MAX_ACCIDENTALS = 7;

/** What to practise: only major or only minor keys, and only signatures of up to so many accidentals. */
export interface KeyQuizOptions {
  readonly mode?: KeyMode;
  readonly maxAccidentals?: number;
  /** Only these keys, for practising the ones that went wrong. */
  readonly only?: readonly Key[];
  /** Ask the keys that went wrong most often first; the seed orders the rest and the ties. */
  readonly worstFirst?: MissLog;
}

/** The keys that match `options` (all of them with no options). */
export function keysFor(options: KeyQuizOptions = {}): Key[] {
  const { mode, maxAccidentals = MAX_ACCIDENTALS, only } = options;
  const wanted = only && new Set(only.map(formatKey));
  return allKeys().filter(
    (k) =>
      (mode === undefined || k.mode === mode) &&
      signatureOf(k).count <= maxAccidentals &&
      (wanted === undefined || wanted.has(formatKey(k))),
  );
}

/** Whether `signature` has more accidentals than the set allows, so it cannot be the answer. */
export function overLimit(signature: SignatureAnswer, maxAccidentals = MAX_ACCIDENTALS): boolean {
  return signature.count > maxAccidentals;
}

/** Whether the key on `tonic` in `mode` has more accidentals than the set allows. */
export function tonicOverLimit(
  tonic: Note,
  mode: KeyMode,
  maxAccidentals = MAX_ACCIDENTALS,
): boolean {
  return overLimit(signatureOf(key(tonic, mode)), maxAccidentals);
}

/** A key that has been answered wrong: how many times more than right, and when it last went wrong. */
export interface KeyMiss {
  /** The key's name, "D♭ major". */
  readonly key: string;
  readonly misses: number;
  /** When it last went wrong, in milliseconds since 1970; 0 when that is not known. */
  readonly last: number;
}

/**
 * The log of keys answered wrong, oldest first. A wrong answer counts one up and a right one
 * one down, so a key leaves the log once it has been answered right as often as wrong.
 */
export type MissLog = readonly KeyMiss[];

/** The log after `k` was answered, right or wrong, at `time` (milliseconds since 1970). */
export function recordResult(log: MissLog, k: Key, correct: boolean, time = 0): KeyMiss[] {
  const name = formatKey(k);
  const found = log.find((entry) => entry.key === name);
  if (correct) {
    return log
      .map((entry) => (entry === found ? { ...entry, misses: entry.misses - 1 } : entry))
      .filter((entry) => entry.misses > 0);
  }
  if (!found) return [...log, { key: name, misses: 1, last: time }];
  return log.map((entry) =>
    entry === found ? { ...entry, misses: entry.misses + 1, last: time } : entry,
  );
}

/** The keys in the log, in the order of `allKeys()`; names that are not keys are dropped. */
export function missedKeys(log: MissLog): Key[] {
  const names = new Set(log.map((entry) => entry.key));
  return allKeys().filter((k) => names.has(formatKey(k)));
}

/** The log's entries for real keys, most misses first, then the latest first. */
export function worstKeys(log: MissLog): KeyMiss[] {
  const known = new Set(allKeys().map(formatKey));
  return log
    .filter((entry) => known.has(entry.key))
    .map((entry, i) => ({ entry, i }))
    .sort((a, b) => b.entry.misses - a.entry.misses || b.entry.last - a.entry.last || a.i - b.i)
    .map(({ entry }) => entry);
}

/**
 * A stored log read back. The first version stored only names, each counted as one miss at an
 * unknown time. Entries that are broken, not keys or repeated are dropped.
 */
export function parseMissLog(value: unknown): KeyMiss[] {
  if (!Array.isArray(value)) return [];
  const known = new Set(allKeys().map(formatKey));
  const log: KeyMiss[] = [];
  for (const item of value) {
    const entry: Partial<KeyMiss> | undefined =
      typeof item === "string"
        ? { key: item, misses: 1, last: 0 }
        : typeof item === "object" && item !== null
          ? (item as Partial<KeyMiss>)
          : undefined;
    if (!entry || typeof entry.key !== "string" || !known.has(entry.key)) continue;
    if (log.some((e) => e.key === entry.key)) continue;
    const misses = Number.isInteger(entry.misses) && (entry.misses ?? 0) > 0 ? entry.misses! : 1;
    const last = typeof entry.last === "number" && entry.last > 0 ? entry.last : 0;
    log.push({ key: entry.key, misses, last });
  }
  return log;
}

/** Every question once: each key asked both ways, "how many?" and "which key?". */
export function allQuestions(options: KeyQuizOptions = {}): KeyQuestion[] {
  const keys = keysFor(options);
  return [
    ...keys.map((k): KeyQuestion => ({ type: "count", key: k })),
    ...keys.map(
      (k): KeyQuestion => ({
        type: "find",
        key: k,
        mode: k.mode,
        signature: signatureOf(k),
      }),
    ),
  ];
}

/** The tonics a "which key?" answer can be chosen from, in circle order. */
export function answerTonics(mode: KeyMode): Note[] {
  return allKeys()
    .filter((k) => k.mode === mode)
    .map((k) => k.tonic);
}

/** Right or wrong, worked out by `keys.ts` and not by comparing with the intended key. */
export function isCorrect(question: KeyQuestion, answer: SignatureAnswer | Note): boolean {
  if (question.type === "count") {
    return "kind" in answer && sameSignature(signatureOf(question.key), answer);
  }
  if ("kind" in answer) return false;
  return sameSignature(signatureOf(key(answer, question.mode)), question.signature);
}

/** Uniform random numbers in [0, 1), as `Math.random`. Pass a seeded one for repeatable sessions. */
export type Random = () => number;

/** A small seeded generator (mulberry32), so a session can be repeated. */
export function seededRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The items in a random order (Fisher–Yates). */
export function shuffled<T>(items: readonly T[], random: Random = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = result[i] as T;
    result[i] = result[j] as T;
    result[j] = a;
  }
  return result;
}

/** A deck of every question in random order. Draw from the front; build a new deck when it is empty. */
export function newDeck(random: Random = Math.random, options: KeyQuizOptions = {}): KeyQuestion[] {
  const deck = shuffled(allQuestions(options), random);
  if (!options.worstFirst) return deck;
  const misses = new Map(options.worstFirst.map((entry) => [entry.key, entry.misses]));
  const count = (q: KeyQuestion) => misses.get(formatKey(q.key)) ?? 0;
  // Stable, so the seed still orders the keys that went wrong equally often.
  return deck
    .map((q, i) => ({ q, i }))
    .sort((a, b) => count(b.q) - count(a.q) || a.i - b.i)
    .map(({ q }) => q);
}

/**
 * The deck of round `round` (0 is the first pass through the questions) of the session that
 * `seed` gives. The same seed and options always give the same questions in the same order.
 */
export function keyDeck(seed: number, round = 0, options: KeyQuizOptions = {}): KeyQuestion[] {
  const mixed = (seed + Math.imul(round, 0x9e3779b1)) >>> 0;
  return newDeck(seededRandom(mixed), options);
}
