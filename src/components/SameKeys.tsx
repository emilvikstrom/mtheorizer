import { type ChordMatch, formatNote, symmetricMatches } from "../theory";

interface SameKeysProps {
  /** Every chord the pressed keys form. */
  matches: readonly ChordMatch[];
  onOpen: (match: ChordMatch) => void;
}

/**
 * For keys in a pattern that repeats inside the octave (a diminished seventh, an augmented triad, a
 * 7♭5): every root the chord can be named after. The keys alone cannot say which one is meant. Renders
 * nothing for other chords.
 */
export function SameKeys({ matches, onOpen }: SameKeysProps) {
  const same = symmetricMatches(matches);
  const first = same[0];
  if (!first) return null;
  return (
    <section className="same" aria-label="Names for the same keys">
      <p className="same__text">
        {same.map((m) => m.chord.symbol).join(" = ")}: the same {first.chord.tones.length} keys have{" "}
        {same.length} names, because their pattern repeats inside the octave. Only the music around
        the chord tells which name is right.
      </p>
      <ul className="same__list">
        {same.map((m) => (
          <li key={m.chord.symbol}>
            <button type="button" className="play__button" onClick={() => onOpen(m)}>
              {m.chord.symbol} ({m.chord.tones.map((t) => formatNote(t.note)).join("–")})
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
