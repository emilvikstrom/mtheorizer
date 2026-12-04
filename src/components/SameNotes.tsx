import {
  type Chord,
  type Note,
  type ScaleId,
  SCALES,
  enharmonicChords,
  enharmonicTonics,
  formatNote,
  scaleLabel,
  scaleTranspositions,
  spellScale,
  twinScales,
} from "../theory";

const SPELLING_NOTE =
  "The keys are the same but the spelling is not. Which spelling is right depends on what the chord does in the key, not on how it sounds.";

interface SameNotesChordProps {
  chord: Chord;
  /** Opens the same quality on another root. */
  onOpen: (root: Note) => void;
}

/**
 * For a chord that divides the octave into equal parts (a diminished seventh, an augmented
 * triad): the chords on other roots that use exactly the same keys, spelled differently. Renders
 * nothing for every other chord.
 */
export function SameNotesAsChord({ chord, onOpen }: SameNotesChordProps) {
  const chords = enharmonicChords(chord);
  const [, ...others] = chords;
  if (others.length === 0) return null;
  return (
    <section className="same" aria-labelledby="same-chord-title">
      <h3 id="same-chord-title" className="same__title">
        Same notes as
      </h3>
      <p className="same__text">
        {chords.map((c) => c.symbol).join(" = ")}: they all use the same {chord.tones.length} keys
        on the piano. {SPELLING_NOTE}
      </p>
      <ul className="same__list">
        {others.map((c) => (
          <li key={c.symbol}>
            <button type="button" className="play__button" onClick={() => onOpen(c.root)}>
              {c.symbol} ({c.tones.map((t) => formatNote(t.note)).join("–")})
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface SameNotesScaleProps {
  tonic: Note;
  scaleId: ScaleId;
  /** Opens the same scale, or its twin, on another tonic. */
  onOpen: (tonic: Note, scaleId: ScaleId) => void;
}

/** A button for a scale on the same keys, with its notes as that scale spells them. */
function ScaleButton({
  tonic,
  scaleId,
  onOpen,
}: {
  tonic: Note;
  scaleId: ScaleId;
  onOpen: SameNotesScaleProps["onOpen"];
}) {
  return (
    <button type="button" className="play__button" onClick={() => onOpen(tonic, scaleId)}>
      {formatNote(tonic)} {scaleLabel(SCALES[scaleId]).toLowerCase()} (
      {spellScale(tonic, scaleId)
        .tones.map((x) => formatNote(x.note))
        .join(" ")}
      )
    </button>
  );
}

/**
 * For a scale that repeats inside the octave (whole tone, the diminished scales): the tonics that
 * give the same scale on the same keys, and the other diminished scale when it has those keys too
 * (C whole–half = D half–whole). Renders nothing for every other scale.
 */
export function SameNotesAsScale({ tonic, scaleId, onOpen }: SameNotesScaleProps) {
  const tonics = enharmonicTonics(tonic, scaleId);
  const [, ...others] = tonics;
  if (others.length === 0) return null;
  const label = scaleLabel(SCALES[scaleId]).toLowerCase();
  const twins = twinScales(tonic, scaleId);
  const twin = twins[0];
  return (
    <section className="same" aria-labelledby="same-scale-title">
      <h3 id="same-scale-title" className="same__title">
        Same notes as
      </h3>
      <p className="same__text">
        The {label} scale repeats itself, so there are only {scaleTranspositions(scaleId)} different
        sets of keys: {tonics.map(formatNote).join(", ")} {label} all use the same keys.{" "}
        {SPELLING_NOTE}
      </p>
      <ul className="same__list">
        {others.map((t) => (
          <li key={formatNote(t)}>
            <ScaleButton tonic={t} scaleId={scaleId} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      {twin && (
        <>
          <p className="same__text">
            {formatNote(tonic)} {label} also has the same keys as {formatNote(twin.tonic)}{" "}
            {scaleLabel(SCALES[twin.scaleId]).toLowerCase()}: the steps come in the same order, but
            you start one step later.
          </p>
          <ul className="same__list" aria-label="The other diminished scale on the same keys">
            {twins.map((t) => (
              <li key={`${t.scaleId}-${formatNote(t.tonic)}`}>
                <ScaleButton {...t} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
