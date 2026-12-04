import { describe, expect, it } from "vitest";
import {
  borrowedChords,
  borrowedOnCircle,
  circlePosition,
  diatonicBlock,
  formatKey,
  keysAt,
  secondaryDominantArrows,
  secondaryDominants,
} from "./index";

// One spelling of each of the 24 keys.
const KEYS = (["major", "minor"] as const).flatMap((mode) =>
  Array.from({ length: 12 }, (_, position) => keysAt(position, mode)[0]!),
);

const spot = (c: { ring: string; position: number }) => `${c.ring}-${c.position}`;

describe.each(KEYS.map((k) => [formatKey(k), k] as const))("the circle's topics in %s", (_, k) => {
  const own = new Set(diatonicBlock(k).chords.map((c) => spot(c.chord)));

  it("draws an arrow for every secondary dominant, into the key's block", () => {
    const arrows = secondaryDominantArrows(k);
    expect(arrows.map((a) => a.roman)).toEqual(secondaryDominants(k).map((d) => d.roman));
    for (const arrow of arrows) {
      // The root falls a fifth: one step counterclockwise to a major target, four to a minor one.
      expect(arrow.steps).toBe(arrow.toRing === "major" ? 1 : 4);
      expect(own.has(spot({ ring: arrow.toRing, position: arrow.to }))).toBe(true);
      expect(arrow.roman).toMatch(/^V7?\//);
    }
    // No two arrows start in the same sector.
    expect(new Set(arrows.map((a) => a.from)).size).toBe(arrows.length);
  });

  it("dashes the parallel key's block, three steps away, and marks the borrowed chords in it", () => {
    const { parallel, borrowed } = borrowedOnCircle(k);
    expect(parallel).toHaveLength(7);
    const shift = k.mode === "major" ? 9 : 3;
    const tonic = parallel[0]!;
    expect(tonic.position).toBe((circlePosition(k) + shift) % 12);
    const dashed = new Set(parallel.map(spot));
    expect(borrowed.map((b) => b.roman)).toEqual(borrowedChords(k).map((b) => b.roman));
    for (const mark of borrowed) {
      expect(dashed.has(spot(mark))).toBe(true);
      // A borrowed chord is not one of the key's own.
      expect(own.has(spot(mark))).toBe(false);
    }
  });
});

describe("the topics in C major", () => {
  it("are the arrows V/ii … V/vi and the chords of C minor", () => {
    const k = KEYS[0]!;
    expect(secondaryDominantArrows(k).map((a) => [a.roman, a.from, a.to, a.toRing])).toEqual([
      // Positions count in fifths: C 0, G 1, D 2, A 3, E 4, B 5 … F 11.
      ["V7/ii", 3, 11, "minor"],
      ["V7/iii", 5, 1, "minor"],
      ["V7/IV", 0, 11, "major"],
      ["V7/V", 2, 1, "major"],
      ["V7/vi", 4, 0, "minor"],
    ]);
    expect(borrowedOnCircle(k).borrowed.map((b) => `${b.roman} ${b.symbol}`)).toEqual([
      "ii° D°",
      "♭III E♭",
      "iv Fm",
      "♭VI A♭",
      "♭VII B♭",
    ]);
  });
});
