import { useState } from "react";
import {
  type ChordQualityId,
  type Key,
  type NamedChord,
  type Note,
  type SymmetricQuality,
  formatNote,
  pitchClass,
  symmetricGroups,
} from "../theory";

const OPTIONS: readonly { quality: SymmetricQuality; label: string; text: string }[] = [
  {
    quality: "diminished7",
    label: "Diminished sevenths",
    text: "Twelve diminished seventh chords share three sets of four keys. On the circle each set is a square, because its roots are three steps apart.",
  },
  {
    quality: "augmented",
    label: "Augmented triads",
    text: "Twelve augmented triads share four sets of three keys. On the circle each set is a triangle, because its roots are four steps apart.",
  },
];

const RADIUS = 100;
const SIZE = 142;

/** Where a pitch class sits on the circle of fifths, with C at the top. */
function spot(pc: number, radius: number): [number, number] {
  // Twelve keys of the circle, a fifth (seven semitones) apart.
  const angle = ((((pc * 7) % 12) * 30 - 90) * Math.PI) / 180;
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
}

const at = (pc: number, radius: number) =>
  spot(pc, radius)
    .map((v) => v.toFixed(1))
    .join(",");

/** The roots of a group in the order they come around the circle. */
const around = (group: readonly NamedChord[]) =>
  group.map((chord) => pitchClass(chord.root)).sort((a, b) => ((a * 7) % 12) - ((b * 7) % 12));

interface SymmetryCircleProps {
  /** The selected key: the group on its tonic is drawn strongest. */
  selected: Key;
  onOpenChord: (root: Note, quality: ChordQualityId) => void;
}

/**
 * The chords that divide the octave evenly, as shapes on the circle of fifths: all chords in one
 * shape are played on the same keys. Every note carries its group's number, so colour is not
 * needed to tell the groups apart.
 */
export function SymmetryCircle({ selected, onOpenChord }: SymmetryCircleProps) {
  const [quality, setQuality] = useState<SymmetricQuality>("diminished7");
  const option = OPTIONS.find((o) => o.quality === quality) ?? OPTIONS[0];
  const groups = symmetricGroups(quality);
  const tonicPc = pitchClass(selected.tonic);
  const isHere = (group: readonly NamedChord[]) =>
    group.some((chord) => pitchClass(chord.root) === tonicPc);
  const described = groups
    .map((group, i) => `group ${i + 1}: ${group.map((c) => c.symbol).join(", ")}`)
    .join("; ");

  return (
    <section className="symmetry" aria-labelledby="symmetry-title">
      <h3 id="symmetry-title" className="mode-map__title">
        Chords that repeat on the circle
      </h3>
      <div className="circle-view__rings" role="group" aria-label="Chords to group">
        {OPTIONS.map((o) => (
          <button
            key={o.quality}
            type="button"
            className="toggle"
            aria-pressed={o.quality === quality}
            onClick={() => setQuality(o.quality)}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className="mode-map__intro">{option?.text}</p>
      <div className="symmetry__body">
        <svg
          className="symmetry__svg"
          viewBox={`${-SIZE} ${-SIZE} ${2 * SIZE} ${2 * SIZE}`}
          role="img"
          aria-label={`${option?.label} on the circle of fifths, ${described}`}
        >
          <circle className="symmetry__ring" r={RADIUS} />
          {groups.map((group, i) => (
            <polygon
              key={i}
              className="symmetry__shape"
              data-group={i + 1}
              data-selected={isHere(group) ? "true" : undefined}
              points={around(group)
                .map((pc) => at(pc, RADIUS))
                .join(" ")}
            />
          ))}
          {groups.flatMap((group, i) =>
            group.map((chord) => {
              const pc = pitchClass(chord.root);
              const [x, y] = spot(pc, RADIUS);
              const [lx, ly] = spot(pc, RADIUS + 26);
              return (
                <g
                  key={pc}
                  className="symmetry__note"
                  data-selected={isHere(group) ? "true" : undefined}
                >
                  <circle cx={x} cy={y} r={11} />
                  <text x={x} y={y + 4} textAnchor="middle">
                    {i + 1}
                  </text>
                  <text className="symmetry__name" x={lx} y={ly + 5} textAnchor="middle">
                    {formatNote(chord.root)}
                  </text>
                </g>
              );
            }),
          )}
        </svg>
        <ol className="symmetry__groups" aria-label={`${option?.label} in groups`}>
          {groups.map((group, i) => (
            <li key={i} className="symmetry__group">
              <span className="symmetry__number">
                Group {i + 1}
                {isHere(group) ? ` (has ${formatNote(selected.tonic)})` : ""}
              </span>
              <span className="same__list">
                {group.map((chord) => (
                  <button
                    key={chord.symbol}
                    type="button"
                    className="play__button"
                    aria-label={`Open ${chord.symbol} in Chords`}
                    onClick={() => onOpenChord(chord.root, quality)}
                  >
                    {chord.symbol}
                  </button>
                ))}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
