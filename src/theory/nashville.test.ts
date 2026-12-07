import { describe, expect, it } from "vitest";
import { type Note, note } from "./notes";
import { nashvilleDegree, nashvilleNumber } from "./nashville";
import {
  PROGRESSIONS,
  PROGRESSION_IDS,
  type Progression,
  type ProgressionChord,
  progressionChords,
} from "./progressions";
import {
  type BuilderChord,
  builderChord,
  borrowedDegrees,
  leadingToneChord,
  secondaryTargets,
} from "./progressionBuilder";
import { type Tonality, tonality, tonalitySpellings } from "./tonality";

const C = note("C");

const numberOf = (t: Tonality, { step, chord }: ProgressionChord) =>
  nashvilleNumber(t.tonic, chord.root, step.quality, step.roman);

const numbers = (p: Progression, t: Tonality) =>
  progressionChords(p, t)
    .map((c) => numberOf(t, c))
    .join(" ");

/** Every spelling of every one of the 12 tonics the tonality offers (C♯ and D♭ both). */
const allTonics = (p: Progression): Note[] =>
  Array.from({ length: 12 }, (_, pc) => tonalitySpellings(pc, p.tonality)).flat();

describe("nashvilleDegree", () => {
  it.each([
    ["C", "C", "1"],
    ["C", "A♭", "♭6"],
    ["C", "B♭", "♭7"],
    ["C", "F♯", "♯4"],
    ["C", "D♭", "♭2"],
    ["E♭", "D♭", "♭7"],
    ["F♯", "E♯", "7"],
    ["G♭", "C♭", "4"],
    ["B", "C", "♭2"],
    ["D", "C♯", "7"],
  ])("in %s, %s is %s", (tonic, root, expected) => {
    const n = (name: string) =>
      note(name[0] as "C", name[1] === "♯" ? 1 : name[1] === "♭" ? -1 : 0);
    expect(nashvilleDegree(n(tonic), n(root))).toBe(expected);
  });
});

describe("Nashville numbers of the ready-made progressions", () => {
  it.each([
    ["pop", "1 5 6m 4"],
    ["fifties", "1 6m 4 5"],
    ["aeolian", "1m ♭6 ♭3 ♭7"],
    ["andalusian", "1m ♭7 ♭6 5"],
    ["mixolydianLoop", "1 ♭7 4 1"],
    ["backdoor", "4m7 ♭7⁷ 1maj7"],
    ["twoFiveOne", "2m7 5⁷ 1maj7"],
  ] as const)("%s is %s", (id, expected) => {
    const p = PROGRESSIONS[id];
    expect(numbers(p, tonality(C, p.tonality))).toBe(expected);
  });

  it.each(PROGRESSION_IDS.map((id) => [id]))("%s has the same numbers on every tonic", (id) => {
    const p = PROGRESSIONS[id];
    const inC = numbers(p, tonality(C, p.tonality));
    for (const tonic of allTonics(p)) expect(numbers(p, tonality(tonic, p.tonality))).toBe(inC);
  });

  it.each(PROGRESSION_IDS.map((id) => [id]))(
    "%s has the accidentals and degrees of its roman numerals",
    (id) => {
      const p = PROGRESSIONS[id];
      const t = tonality(C, p.tonality);
      for (const { step, chord } of progressionChords(p, t)) {
        const roman = /^([♭♯]*)(VII|VI|IV|V|III|II|I)/i.exec(step.roman);
        const degree = ["I", "II", "III", "IV", "V", "VI", "VII"].indexOf(
          roman?.[2]?.toUpperCase() ?? "",
        );
        expect(nashvilleDegree(t.tonic, chord.root)).toBe(`${roman?.[1] ?? ""}${degree + 1}`);
      }
    },
  );
});

describe("Nashville numbers in the builder", () => {
  const major = tonality(C, "major");
  const number = (t: Tonality, item: BuilderChord) => numberOf(t, builderChord(t, item));

  it("writes borrowed chords with a flat", () => {
    expect(
      borrowedDegrees(major).map((degree) =>
        number(major, { degree, size: "triad", from: "borrowed" }),
      ),
    ).toEqual(["2°", "♭3", "4m", "♭6", "♭7"]);
  });

  it("writes secondary dominants and leading-tone chords against their target", () => {
    expect(
      secondaryTargets(major).map((degree) =>
        number(major, { degree, size: "seventh", from: "secondary" }),
      ),
    ).toEqual(["5⁷/2", "5⁷/3", "5⁷/4", "5⁷/5", "5⁷/6"]);
    expect(number(major, leadingToneChord(major, 5))).toBe("7°7/5");
    expect(number(major, leadingToneChord(major, 5, true))).toBe("7ø7/5");
    const minor = tonality(C, "naturalMinor");
    expect(number(minor, { degree: 3, size: "seventh", from: "secondary" })).toBe("5⁷/♭3");
  });

  it.each(Array.from({ length: 12 }, (_, pc) => [pc]))(
    "gives the same numbers on every spelling of pitch class %i",
    (pc) => {
      for (const id of ["major", "naturalMinor", "dorian", "mixolydian"] as const) {
        const inC = tonality(C, id);
        const items: BuilderChord[] = [
          ...[1, 2, 3, 4, 5, 6, 7].flatMap((degree) => [
            { degree, size: "triad" as const },
            { degree, size: "seventh" as const },
          ]),
          ...borrowedDegrees(inC).map((degree) => ({
            degree,
            size: "triad" as const,
            from: "borrowed" as const,
          })),
          ...secondaryTargets(inC).map((degree) => ({
            degree,
            size: "seventh" as const,
            from: "secondary" as const,
          })),
          ...secondaryTargets(inC).map((degree) => leadingToneChord(inC, degree)),
        ];
        const expected = items.map((item) => number(inC, item));
        for (const tonic of tonalitySpellings(pc, id)) {
          const t = tonality(tonic, id);
          expect(items.map((item) => number(t, item))).toEqual(expected);
        }
      }
    },
  );
});
