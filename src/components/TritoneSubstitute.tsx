import { useState } from "react";
import { audioSupported, planProgression, playNotes, progressionVoices } from "../audio/playback";
import {
  type Chord,
  type ChordQualityId,
  type Note,
  chordOnKeyboard,
  formatNote,
  tritoneSubstitutes,
} from "../theory";
import { OptionPicker } from "./OptionPicker";

interface TritoneSubstituteProps {
  chord: Chord;
  /** Opens the substitute in the chord view: its root and its quality. */
  onOpen: (root: Note, quality: ChordQualityId) => void;
}

const keys = (notes: readonly Note[]) => notes.map(formatNote).join("–");

/**
 * For a dominant chord (7, 9, 11, 13, 7♭9, 7♯9, 7♭13, 7♯5♯9 and the sus chords): the dominant
 * chords a tritone away that can replace it, a choice between them when there is more than one,
 * why the chosen one works (the keys the two share, and the reason), and a way to hear both.
 * Renders nothing for any other chord.
 */
export function TritoneSubstitute({ chord, onOpen }: TritoneSubstituteProps) {
  const options = tritoneSubstitutes(chord);
  // The choice belongs to one chord: another chord starts from its usual substitute.
  const [choice, setChoice] = useState<{ chord: string; index: number } | undefined>(undefined);
  const index = choice?.chord === chord.symbol ? choice.index : 0;
  const result = options[index] ?? options[0];
  if (!result) return null;
  const { original, substitute, shared, reason } = result;
  const midis = (c: Chord) => chordOnKeyboard(c, 4).map((k) => k.midi);
  return (
    <section className="tritone" aria-labelledby="tritone-title">
      <h3 id="tritone-title" className="tritone__title">
        Tritone substitute
      </h3>
      {options.length > 1 && (
        <OptionPicker
          legend="Substitute"
          name="tritone-substitute"
          options={options.map((o, i) => ({ value: String(i), label: o.substitute.symbol }))}
          value={String(index)}
          onChange={(value) => setChoice({ chord: chord.symbol, index: Number(value) })}
        />
      )}
      <p className="tritone__text">
        <strong>{substitute.symbol}</strong> can stand in for {original.symbol}.{" "}
        {shared.original.length === 0 ? (
          <>
            The two have no key in common, and {substitute.symbol} resolves down a half step instead
            of down a fifth.
          </>
        ) : (
          <>
            Both chords contain the same keys: in {original.symbol} they are{" "}
            <span className="tritone__notes">{keys(shared.original)}</span>, and in{" "}
            {substitute.symbol} they are{" "}
            <span className="tritone__notes">{keys(shared.substitute)}</span>. {substitute.symbol}{" "}
            then resolves down a half step instead of down a fifth.
          </>
        )}
      </p>
      <p className="tritone__reason">
        <span className="tritone__reason-label">Why {substitute.symbol}: </span>
        {reason}
      </p>
      <div className="tritone__actions">
        <button
          type="button"
          className="play__button"
          onClick={() => substitute.quality && onOpen(substitute.root, substitute.quality.id)}
        >
          Open {substitute.symbol}
        </button>
        {audioSupported() && (
          <button
            type="button"
            className="play__button"
            aria-label={`Play ${original.symbol} then ${substitute.symbol}`}
            onClick={() => {
              const chords = [midis(original), midis(substitute)];
              playNotes(planProgression(chords), undefined, progressionVoices(chords));
            }}
          >
            ▶ Play {original.symbol} then {substitute.symbol}
          </button>
        )}
      </div>
    </section>
  );
}
