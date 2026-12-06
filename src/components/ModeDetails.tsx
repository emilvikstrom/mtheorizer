import { formatRoute, storedInstrument } from "../route";
import {
  type ChordQualityId,
  type Key,
  MODE_NAMES,
  type Note,
  characteristic,
  formatKey,
  formatNote,
  keySignature,
  modeParent,
  tonality,
  tonalityNotes,
  tonalityTriads,
} from "../theory";
import type { ModeChoice } from "./CircleOfFifths";
import { signatureText } from "./KeyDetails";

/**
 * The mode picked on the circle of modes: its notes, the major key it shares them with, what sets
 * it apart from plain major or minor, and its seven chords numbered from its own tonic.
 */
export function ModeDetails({
  choice,
  onShowKey,
  onOpenChord,
}: {
  choice: ModeChoice;
  /** Go back to the major key with the same notes. */
  onShowKey: (key: Key) => void;
  onOpenChord: (root: Note, quality: ChordQualityId) => void;
}) {
  const { mode, tonic } = choice;
  const t = tonality(tonic, mode);
  const name = `${formatNote(tonic)} ${MODE_NAMES[mode]}`;
  const parent = modeParent(tonic, mode);
  const { accidentals } = keySignature(parent);
  const notes = tonalityNotes(t);
  const colour = characteristic(mode);
  const colourNotes = colour.degrees.map((d, i) => {
    const n = notes[d - 1];
    return `${colour.labels[i] ?? ""}${n ? ` (${formatNote(n)})` : ""}`;
  });
  const reference = colour.reference === "major" ? "major" : "minor";

  return (
    <section className="key-details" aria-labelledby="key-name">
      <header className="key-details__header">
        <p className="key-details__eyebrow">Mode · same notes as {formatKey(parent)}</p>
        <h2 id="key-name" className="key-details__name" aria-live="polite">
          {name}
        </h2>
        <div className="key-details__signature">
          <span className="key-details__text">{signatureText(parent)}</span>
          {accidentals.length > 0 && (
            <ol className="pills" aria-label="Accidentals in the key signature">
              {accidentals.map((n) => (
                <li key={formatNote(n)} className="pill">
                  {formatNote(n)}
                </li>
              ))}
            </ol>
          )}
        </div>
      </header>

      <p className="key-details__circle">
        <span className="key-details__circle-label">On the circle: </span>
        {name} is on the {MODE_NAMES[mode]} ring in {formatKey(parent)}&apos;s sector, with the six
        other modes that have its notes. The dotted outlines are the other modes on{" "}
        {formatNote(tonic)}.
      </p>

      {colourNotes.length > 0 && (
        <p className="key-details__text">
          Against {formatNote(tonic)} {reference} it has {colourNotes.join(" and ")}: that is the
          note that gives {MODE_NAMES[mode]} its sound.
        </p>
      )}

      <div className="key-details__section">
        <h3 className="key-details__heading">Scale</h3>
        <ol className="pills" aria-label="Notes in the scale">
          {notes.map((n, i) => (
            <li key={formatNote(n)} className={`pill${i === 0 ? " pill--tonic" : ""}`}>
              {formatNote(n)}
            </li>
          ))}
        </ol>
      </div>

      <div className="key-details__section">
        <h3 className="key-details__heading">Chords in the mode</h3>
        <p className="key-details__text">Click a chord to open it in Chords.</p>
        <ol className="triads" aria-label="Chords in the mode">
          {tonalityTriads(t).map((triad) => (
            <li key={triad.degree}>
              <button
                type="button"
                className={`triad triad--${triad.quality}`}
                aria-label={`${triad.roman} ${triad.symbol}: open ${triad.symbol} in Chords`}
                onClick={() => {
                  const root = triad.notes[0];
                  if (root) onOpenChord(root, triad.quality);
                }}
              >
                <span className="triad__roman">{triad.roman}</span>{" "}
                <span className="triad__symbol">{triad.symbol}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      <div className="mode-details__links">
        <a
          className="toggle"
          href={formatRoute({
            page: "scale",
            root: tonic,
            scaleId: mode,
            instrument: storedInstrument(),
          })}
        >
          Open {name} in Scales
        </a>
        <button type="button" className="toggle" onClick={() => onShowKey(parent)}>
          Show {formatKey(parent)}
        </button>
      </div>
    </section>
  );
}
