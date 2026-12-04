import { useSounding } from "../audio/sounding";
import {
  type ChordQualityId,
  type ChromaticChord,
  type Key,
  type Note,
  chromaticChords,
  chromaticOnKeyboard,
  formatKey,
  formatNote,
  noteEquals,
} from "../theory";

import { Piano } from "./Piano";
import { PlayButtons } from "./PlayButtons";

interface ChromaticChordsProps {
  value: Key;
  onOpenChord: (root: Note, quality: ChordQualityId) => void;
}

const tones = (notes: readonly Note[]) => notes.map((n) => formatNote(n)).join("–");

/** One chord on the piano with its bass lowest, and buttons to hear it like that. */
function ChromaticPiano({ chord, keyName }: { chord: ChromaticChord; keyName: string }) {
  const sounding = useSounding();
  const keys = chromaticOnKeyboard(chord);
  const name = `${chord.name} in ${keyName}`;
  return (
    <details className="chromatic__piano">
      <summary>Show and play on the piano: {chord.roman}</summary>
      <Piano
        tones={keys}
        name={name}
        legend={{ root: chord.root ? "Root" : "", tone: "Chord tone" }}
        sounding={sounding}
      />
      <PlayButtons midis={keys.map((t) => t.midi)} kind="chord" name={name} />
    </details>
  );
}

/** The Neapolitan sixth and the Italian, French and German sixths of the selected key. */
export function ChromaticChords({ value, onOpenChord }: ChromaticChordsProps) {
  const chords = chromaticChords(value);

  return (
    <div className="key-details__section chromatic">
      <h3 className="key-details__heading">Chromatic chords</h3>
      <p className="key-details__text">
        Classical chords from outside the scale that lead to the dominant in {formatKey(value)}.
        Notes are listed from the bass up.
      </p>
      <ol className="chromatic__list" aria-label="Chromatic chords">
        {chords.map((chord) => {
          const open = chord.open;
          const label = chord.soundsLike?.symbol ?? chord.symbol?.split("/")[0];
          return (
            <li key={chord.id} className="chromatic__item">
              <div className="chromatic__head">
                <span className="chromatic__roman">{chord.roman}</span>
                <h4 className="chromatic__name">{chord.name}</h4>
                {chord.symbol && <span className="chromatic__symbol">{chord.symbol}</span>}
              </div>
              <p className="chromatic__notes">{tones(chord.notes)}</p>
              <p className="chromatic__text">{chord.description}</p>
              {chord.soundsLike && (
                <p className="chromatic__text">
                  Sounds like <strong>{chord.soundsLike.symbol}</strong> (
                  {tones(chord.soundsLike.notes)})
                  {noteEquals(chord.soundsLike.respelled.here, chord.soundsLike.respelled.there)
                    ? ", spelled the same way."
                    : `, where ${formatNote(chord.soundsLike.respelled.here)} is spelled ${formatNote(chord.soundsLike.respelled.there)}.`}
                </p>
              )}
              <ChromaticPiano chord={chord} keyName={formatKey(value)} />
              {open && (
                <button
                  type="button"
                  className="play__button"
                  onClick={() => onOpenChord(open.root, open.qualityId)}
                >
                  {`Open ${label} in Chords`}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
