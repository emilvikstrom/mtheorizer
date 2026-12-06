import { useState } from "react";
import {
  type BuilderChord,
  type BuilderSize,
  type ChordQualityId,
  type DiatonicSeventh,
  type Key,
  type ModulationStep,
  type Note,
  circleDistance,
  dominantKey,
  formatKey,
  keyEquals,
  keysAt,
  modulationPath,
} from "../theory";

const ALL_KEYS: Key[] = (["major", "minor"] as const).flatMap((mode) =>
  Array.from({ length: 12 }, (_, position) => keysAt(position, mode)).flat(),
);

interface PivotChordsProps {
  value: Key;
  onOpenChord: (root: Note, quality: ChordQualityId) => void;
  /** Add a chord of the key to the progression in the builder. */
  onBuild?: (key: Key, chord: BuilderChord) => void;
}

function distanceText(from: Key, to: Key, between: number): string {
  const distance = circleDistance(from, to);
  if (distance === 0) return `${formatKey(from)} and ${formatKey(to)} have the same key signature.`;
  const steps = `${distance} step${distance === 1 ? "" : "s"} apart on the circle of fifths.`;
  if (between === 0) return steps;
  return `${steps} The route goes through ${between} key${between === 1 ? "" : "s"} in between.`;
}

/** Pick a second key and see the chords the two share, with a route along the circle. */
export function PivotChords({ value, onOpenChord, onBuild }: PivotChordsProps) {
  const [target, setTarget] = useState<Key>(() => dominantKey(value));
  const same = keyEquals(value, target);
  const path = modulationPath(value, target);

  return (
    <div className="key-details__section pivots">
      <h3 className="key-details__heading">Modulating to another key</h3>
      <p className="key-details__text">
        A pivot chord belongs to both keys, so it can be heard in {formatKey(value)} and then
        reinterpreted in the new key. Click one to open it
        {onBuild && ", or add it to your progression in the builder"}.
      </p>
      <label className="pivots__pick">
        <span className="related__label">Modulate to</span>
        <select
          className="pivots__select"
          value={formatKey(target)}
          onChange={(event) => {
            const next = ALL_KEYS.find((k) => formatKey(k) === event.target.value);
            if (next) setTarget(next);
          }}
        >
          {ALL_KEYS.map((k) => (
            <option key={formatKey(k)} value={formatKey(k)}>
              {formatKey(k)}
            </option>
          ))}
        </select>
      </label>

      {same ? (
        <p className="key-details__note">Pick a different key to see the chords they share.</p>
      ) : (
        <>
          <p className="key-details__note">
            {distanceText(value, target, Math.max(0, path.length - 1))}
          </p>
          <ol className="pivots__steps" aria-label="Route between the keys">
            {path.map((step) => (
              <li key={`${formatKey(step.from)}-${formatKey(step.to)}`} className="pivots__step">
                <p className="pivots__route">
                  <strong>{formatKey(step.from)}</strong> → <strong>{formatKey(step.to)}</strong>
                </p>
                {step.pivots.length === 0 ? (
                  <p className="key-details__note">No chord in common</p>
                ) : (
                  <PivotList
                    step={step}
                    kind="Pivot chords"
                    size="triad"
                    chords={step.pivots.map(({ triad, inTarget }) => ({ chord: triad, inTarget }))}
                    onOpenChord={onOpenChord}
                    onBuild={onBuild}
                  />
                )}
                {step.sevenths.length > 0 && (
                  <>
                    <p className="pivots__kind">Seventh chords in common</p>
                    <PivotList
                      step={step}
                      kind="Pivot seventh chords"
                      size="seventh"
                      chords={step.sevenths.map(({ seventh, inTarget }) => ({
                        chord: seventh,
                        inTarget,
                      }))}
                      onOpenChord={onOpenChord}
                      onBuild={onBuild}
                    />
                  </>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

interface PivotListProps extends Pick<PivotChordsProps, "onOpenChord" | "onBuild"> {
  step: ModulationStep;
  /** The start of the list's name. */
  kind: string;
  size: BuilderSize;
  chords: readonly {
    readonly chord: Pick<DiatonicSeventh, "degree" | "roman" | "symbol" | "quality" | "notes">;
    readonly inTarget: { readonly roman: string };
  }[];
}

/** The chords two neighbouring keys share, each with its step number in both. */
function PivotList({ step, kind, size, chords, onOpenChord, onBuild }: PivotListProps) {
  const from = formatKey(step.from);
  const to = formatKey(step.to);
  return (
    <ul className="triads" aria-label={`${kind}, ${from} to ${to}`}>
      {chords.map(({ chord, inTarget }) => (
        <li key={chord.symbol}>
          <button
            type="button"
            className={`triad triad--${chord.quality}`}
            aria-label={`${chord.roman} → ${inTarget.roman} ${chord.symbol}: open ${chord.symbol} in Chords, ${chord.roman} in ${from} and ${inTarget.roman} in ${to}`}
            onClick={() => {
              const root = chord.notes[0];
              if (root) onOpenChord(root, chord.quality);
            }}
          >
            <span className="triad__roman">
              {chord.roman} → {inTarget.roman}
            </span>{" "}
            <span className="triad__symbol">{chord.symbol}</span>
          </button>
          {onBuild && (
            <button
              type="button"
              className="toggle dominant-show"
              aria-label={`+ Builder: add ${chord.symbol} to the progression in ${from}`}
              onClick={() => onBuild(step.from, { degree: chord.degree, size })}
            >
              + Builder
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
