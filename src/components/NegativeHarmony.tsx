import { useState } from "react";
import {
  type ChordQualityId,
  type Key,
  NEGATIVE_AXES,
  NEGATIVE_AXIS_LABELS,
  type NegativeAxis,
  type Note,
  formatKey,
  formatNote,
  PERFECT_FIFTH,
  PERFECT_FOURTH,
  negativeDiatonic,
  transpose,
} from "../theory";

interface NegativeHarmonyProps {
  value: Key;
  onOpenChord: (root: Note, quality: ChordQualityId) => void;
  /** The mirror axis, when the link holds it; otherwise the panel keeps it. */
  axis?: NegativeAxis;
  onAxis?: (axis: NegativeAxis) => void;
}

/** The choice of mirror axis, shared by the key panel and the progressions. */
export function NegativeAxisPicker({
  value,
  onChange,
}: {
  value: NegativeAxis;
  onChange: (axis: NegativeAxis) => void;
}) {
  return (
    <div className="negative__size" role="group" aria-label="Mirror axis">
      {NEGATIVE_AXES.map((option) => (
        <button
          key={option}
          type="button"
          className="toggle"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
        >
          {NEGATIVE_AXIS_LABELS[option]}
        </button>
      ))}
    </div>
  );
}

/** One sentence on how the chosen axis mirrors, with the tonic of `where` as the example. */
export function axisText(tonic: Note, axis: NegativeAxis, where: string): string {
  const t = formatNote(tonic);
  const fifth = formatNote(transpose(tonic, PERFECT_FIFTH));
  switch (axis) {
    case "fifth":
      return `Every note is mirrored around the axis halfway between the tonic and the dominant of ${where}, so ${t} swaps with ${fifth}, and the major and minor colours are flipped.`;
    case "tonic":
      return `Every note is mirrored around the tonic of ${where}: ${t} stays where it is, and the fifth above (${fifth}) swaps with the fifth below (${formatNote(transpose(tonic, PERFECT_FOURTH))}), so the dominant and the subdominant change places.`;
    case "root":
      return "Every chord is mirrored around its own root, wherever it stands: the root stays, the third above becomes the third below, and the fifth above becomes the fifth below. A major chord turns into the minor chord a fifth below it.";
  }
}

const tones = (notes: readonly Note[]) => notes.map((n) => formatNote(n)).join("–");

/** Each diatonic chord of the selected key next to its mirror image (experimental). */
export function NegativeHarmony({
  value,
  onOpenChord,
  axis: axisProp,
  onAxis,
}: NegativeHarmonyProps) {
  const [size, setSize] = useState<"triads" | "sevenths">("triads");
  const [ownAxis, setOwnAxis] = useState<NegativeAxis>("fifth");
  const axis = axisProp ?? ownAxis;
  const rows = negativeDiatonic(value, size, axis);

  return (
    <div className="key-details__section negative">
      <h3 className="key-details__heading">
        Negative harmony <span className="negative__badge">Experimental</span>
      </h3>
      <p className="key-details__text">
        {axisText(value.tonic, axis, formatKey(value))} These are three conventions among several,
        so treat the result as an idea to try, not a rule.
      </p>
      <NegativeAxisPicker value={axis} onChange={onAxis ?? setOwnAxis} />
      <div className="negative__size" role="group" aria-label="Chord size">
        {(["triads", "sevenths"] as const).map((option) => (
          <button
            key={option}
            type="button"
            className="toggle"
            aria-pressed={size === option}
            onClick={() => setSize(option)}
          >
            {option === "triads" ? "Triads" : "Seventh chords"}
          </button>
        ))}
      </div>
      <ol className="negative__list" aria-label="Negative chords">
        {rows.map((row) => (
          <li key={row.degree} className="negative__item">
            <div className="negative__head">
              <span className="negative__roman">{row.roman}</span>
              <span className="negative__pair">
                <span className="negative__symbol">{row.source.symbol}</span>
                <span> → </span>
                <strong className="negative__symbol">{row.negative.symbol}</strong>
              </span>
            </div>
            <p className="negative__notes">
              {tones(row.source.notes)} → {tones(row.negative.notes)}
            </p>
            {row.alsoReads.length > 0 && (
              <p className="negative__text">Also reads as {row.alsoReads.join(" or ")}.</p>
            )}
            <button
              type="button"
              className="play__button"
              onClick={() => onOpenChord(row.negative.root, row.negative.qualityId)}
            >
              {`Open ${row.negative.symbol} in Chords`}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
