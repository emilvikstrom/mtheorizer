import {
  type Chord,
  type ChordQualityId,
  type Note,
  SCALES,
  type ScaleId,
  type SpelledScale,
  chordsInScale,
  formatNote,
  scaleChordSymbol,
  scaleLabel,
  scaleToneChords,
  scalesForChord,
} from "../theory";
import { type MessageKey, t } from "../i18n";

/**
 * A line on how to choose between the scales over the chords where the choice depends on more
 * than taste. Over 7♭9 and 7♯9 it is the thirteenth: half–whole diminished has the natural 13
 * (and the perfect fifth), phrygian dominant and altered the ♭13, which pulls towards minor.
 */
const SCALE_ADVICE: Partial<Record<ChordQualityId, MessageKey>> = {
  dominant7Flat9: "scalesFit.advice.dominant7Flat9",
  dominant7Sharp9: "scalesFit.advice.dominant7Sharp9",
};

interface ScalesThatFitProps {
  chord: Chord;
  /** Opens the scale on the root of the chord in the scale view. */
  onOpen: (scaleId: ScaleId) => void;
}

/**
 * The scales that can be played over a chord, each starting on the chord's root, as buttons that
 * open the scale. Renders nothing for a chord that no scale here covers (a diminished seventh).
 */
export function ScalesThatFit({ chord, onOpen }: ScalesThatFitProps) {
  const scales = scalesForChord(chord);
  if (scales.length === 0) return null;
  const root = formatNote(chord.root);
  const adviceKey = chord.quality ? SCALE_ADVICE[chord.quality.id] : undefined;
  return (
    <section className="fit" aria-labelledby="scales-fit-title">
      <h3 id="scales-fit-title" className="fit__title">
        Scales that fit
      </h3>
      <p className="fit__text">
        Over {chord.symbol} you can play these scales, each starting on {root}.
      </p>
      <ul className="fit__list">
        {scales.map((id) => (
          <li key={id}>
            <button type="button" className="play__button" onClick={() => onOpen(id)}>
              {root} {scaleLabel(SCALES[id])}
            </button>
          </li>
        ))}
      </ul>
      {adviceKey && <p className="fit__text fit__advice">{t(adviceKey)}</p>}
    </section>
  );
}

interface ChordsThatFitProps {
  scale: SpelledScale;
  /** Opens the chord on this root in the chord view. */
  onOpen: (root: Note, quality: ChordQualityId) => void;
}

/**
 * The chords of a scale, each opening in the chord view. A seven-note scale gives the triad and the
 * seventh chord on every degree, by stacking thirds from its own tones. Any other scale (pentatonic,
 * blues, whole-tone, diminished) lists the chords on each note whose tones all lie in the scale:
 * sus, power and sixth chords as much as triads.
 */
export function ChordsThatFit({ scale, onOpen }: ChordsThatFitProps) {
  const chords = chordsInScale(scale);
  const scaleName = scale.name.replace(/ scale$/, "");
  if (chords.length === 0) return <ChordsOnEachNote scale={scale} onOpen={onOpen} />;
  return (
    <section className="fit" aria-labelledby="chords-fit-title">
      <h3 id="chords-fit-title" className="fit__title">
        Chords that fit
      </h3>
      <p className="fit__text">
        The chords you get by stacking thirds on each note of the {scaleName} scale.
      </p>
      <table className="fit__table">
        <thead>
          <tr>
            <th scope="col">Step</th>
            <th scope="col">Triad</th>
            <th scope="col">Seventh</th>
          </tr>
        </thead>
        <tbody>
          {chords.map((c) => (
            <tr key={c.degree}>
              <th scope="row">{c.degree}</th>
              {([c.triad, c.seventh] as const).map((id, i) => (
                <td key={i}>
                  {id ? (
                    <button
                      type="button"
                      className="play__button fit__chord"
                      onClick={() => onOpen(c.root, id)}
                    >
                      {scaleChordSymbol(c.root, id)}
                    </button>
                  ) : (
                    "–"
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** The chords inside a scale that does not have seven notes, note by note. */
function ChordsOnEachNote({ scale, onOpen }: ChordsThatFitProps) {
  const rows = scaleToneChords(scale);
  const scaleName = scale.name.replace(/ scale$/, "");
  return (
    <section className="fit" aria-labelledby="chords-fit-title">
      <h3 id="chords-fit-title" className="fit__title">
        Chords that fit
      </h3>
      <p className="fit__text">
        The {scaleName} scale does not have seven notes, so these are not the usual stacked thirds.
        They are the chords on each note that use only notes of the scale.
      </p>
      <table className="fit__table">
        <thead>
          <tr>
            <th scope="col">Step</th>
            <th scope="col">Note</th>
            <th scope="col">Chords</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.degree}>
              <th scope="row">{row.degree}</th>
              <td>{formatNote(row.root)}</td>
              <td>
                {row.qualities.length === 0 ? (
                  <span className="fit__none">No chord fits on {formatNote(row.root)}</span>
                ) : (
                  <ul className="fit__chords" aria-label={`Chords on ${formatNote(row.root)}`}>
                    {row.qualities.map((id) => (
                      <li key={id}>
                        <button
                          type="button"
                          className="play__button fit__chord"
                          onClick={() => onOpen(row.root, id)}
                        >
                          {scaleChordSymbol(row.root, id)}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
