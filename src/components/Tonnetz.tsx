import { type KeyboardEvent, useState } from "react";
import { audioSupported, planPlayback, playNotes } from "../audio/playback";
import { useSounding } from "../audio/sounding";
import {
  CYCLE_IDS,
  type ChordQualityId,
  type Key,
  type LatticePoint,
  MAX_CHAIN,
  type Note,
  TRANSFORMATIONS,
  TRANSFORMATION_NAMES,
  type Transformation,
  type Triad,
  buildChord,
  chainCloses,
  chainPoints,
  chordOnKeyboard,
  cycleSteps,
  diminishedLine,
  formatKey,
  inKeyArea,
  keyArea,
  keysAt,
  pitchClass,
  transformationPath,
  voiceProgression,
  formatNote,
  neighborPoint,
  noteAtPoint,
  tonnetzNeighbors,
  triadTones,
  triangleAt,
} from "../theory";
import { Piano } from "./Piano";
import { PlayButtons } from "./PlayButtons";
import { SmoothVoicing } from "./SmoothVoicing";
import { usePlayChain } from "./usePlayChain";

/** The part of the lattice that is drawn, around the selected triad's root at (0, 0). */
const I_RANGE = [-2, 2] as const;
const J_RANGE = [-2, 2] as const;

const S = 56;
const HEIGHT = S * Math.sqrt(3) * 0.5;
const xOf = ({ i, j }: LatticePoint) => i * S + (j * S) / 2;
const yOf = ({ j }: LatticePoint) => -j * HEIGHT;

const PAD = 22;
const VIEW = {
  x: xOf({ i: I_RANGE[0], j: J_RANGE[0] }) - PAD,
  y: yOf({ i: 0, j: J_RANGE[1] }) - PAD,
  width: xOf({ i: I_RANGE[1], j: J_RANGE[1] }) - xOf({ i: I_RANGE[0], j: J_RANGE[0] }) + 2 * PAD,
  height: yOf({ i: 0, j: J_RANGE[0] }) - yOf({ i: 0, j: J_RANGE[1] }) + 2 * PAD,
};

const inRange = ({ i, j }: LatticePoint) =>
  i >= I_RANGE[0] && i <= I_RANGE[1] && j >= J_RANGE[0] && j <= J_RANGE[1];

const triadName = (t: Triad) => `${formatNote(t.root)}${t.mode === "minor" ? "m" : ""}`;
const triadWords = (t: Triad) => `${formatNote(t.root)} ${t.mode}`;
const sameSpot = (a: LatticePoint, b: LatticePoint) => a.i === b.i && a.j === b.j;

interface Cell {
  readonly at: LatticePoint;
  readonly mode: Triad["mode"];
  readonly triad: Triad;
  /** Set for the three neighbours of the selected triad. */
  readonly by?: Transformation;
  readonly selected: boolean;
}

/** The triangles of the window, with the selected triad and its neighbours named by the theory. */
function cellsAround(triad: Triad): Cell[] {
  const neighbors = tonnetzNeighbors(triad);
  const here: LatticePoint = { i: 0, j: 0 };
  const cells: Cell[] = [];
  for (let i = I_RANGE[0]; i <= I_RANGE[1]; i++) {
    for (let j = J_RANGE[0]; j <= J_RANGE[1]; j++) {
      for (const mode of ["major", "minor"] as const) {
        const at = { i, j };
        if (!triangleAt(at, mode).every(inRange)) continue;
        const selected = mode === triad.mode && sameSpot(at, here);
        const by =
          mode === triad.mode
            ? undefined
            : TRANSFORMATIONS.find((t) => sameSpot(neighborPoint(here, triad.mode, t), at));
        cells.push({
          at,
          mode,
          selected,
          ...(by ? { by } : {}),
          triad: selected
            ? triad
            : by
              ? neighbors[by]
              : { root: noteAtPoint(triad.root, at), mode },
        });
      }
    }
  }
  return cells;
}

const centroid = (points: readonly LatticePoint[]): [number, number] => [
  points.reduce((sum, p) => sum + xOf(p), 0) / points.length,
  points.reduce((sum, p) => sum + yOf(p), 0) / points.length,
];

const polygon = (points: readonly LatticePoint[]) =>
  points.map((p) => `${xOf(p).toFixed(1)},${yOf(p).toFixed(1)}`).join(" ");

const keyName = (n: Note) => formatNote(n);

/** Every key on the circle, major first. */
const AREA_KEYS: readonly Key[] = (["major", "minor"] as const).flatMap((mode) =>
  Array.from({ length: 12 }, (_, position) => keysAt(position, mode)).flat(),
);

const NO_CHAIN: readonly Transformation[] = [];

interface TonnetzProps {
  triad: Triad;
  /** A chain of moves that starts on `triad`. */
  chain?: readonly Transformation[];
  /** A key whose triads are marked. */
  area?: Key;
  onChange: (triad: Triad) => void;
  onChain?: (chain: readonly Transformation[]) => void;
  onArea?: (area: Key | undefined) => void;
  onOpenChord: (root: Note, quality: ChordQualityId) => void;
}

/**
 * The Tonnetz: notes on a lattice (a fifth to the right, a major third up and to the right) where
 * every triad is a triangle. The three triangles across its edges are the triad's P, L and R
 * neighbours; a click on one moves there.
 */
export function Tonnetz({
  triad,
  chain = NO_CHAIN,
  area,
  onChange,
  onChain,
  onArea,
  onOpenChord,
}: TonnetzProps) {
  const [playOnMove, setPlayOnMove] = useState(false);
  const [smooth, setSmooth] = useState(true);
  const sounding = useSounding();
  const marked = area && keyArea(area);

  // The chain as chords: which triangles it visits, and how the voices move.
  const path = transformationPath(triad, chain);
  const pathChords = path.map((t) => buildChord(t.root, t.mode));
  const voiced = smooth ? voiceProgression(pathChords) : undefined;
  const player = usePlayChain(
    voiced
      ? voiced.voicings.map((tones) => tones.map((x) => x.midi))
      : pathChords.map((chord) => chordOnKeyboard(chord).map((x) => x.midi)),
  );
  const pathPoints = chainPoints({ i: 0, j: 0 }, triad.mode, chain);
  /** Which steps of the chain a triangle is, 1 for the first chord. */
  const stepsAt = (at: LatticePoint, mode: Triad["mode"]) =>
    chain.length === 0
      ? []
      : pathPoints.flatMap((p, n) => (sameSpot(p, at) && path[n]?.mode === mode ? [n + 1] : []));
  const cells = cellsAround(triad);
  const neighbors = tonnetzNeighbors(triad);
  const tones = triadTones(triad);

  const midisOf = (t: Triad) =>
    chordOnKeyboard(buildChord(t.root, t.mode)).map((tone) => tone.midi);

  function moveTo(next: Triad) {
    onChange(next);
    if (playOnMove && audioSupported()) playNotes(planPlayback(midisOf(next), "together"));
  }

  const onKey = (event: KeyboardEvent, next: Triad) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    moveTo(next);
  };

  // The notes at the corners of the drawn triangles.
  const corners: LatticePoint[] = [];
  for (let i = I_RANGE[0]; i <= I_RANGE[1]; i++) {
    for (let j = J_RANGE[0]; j <= J_RANGE[1]; j++) corners.push({ i, j });
  }
  // The key's diminished triad is a straight line, drawn where all of it fits.
  const diminishedRoot = marked?.diminished[0];
  const lines = diminishedRoot
    ? corners
        .filter((p) => pitchClass(noteAtPoint(triad.root, p)) === pitchClass(diminishedRoot))
        .map(diminishedLine)
        .filter((points) => points.every(inRange))
    : [];
  const chosen = triangleAt({ i: 0, j: 0 }, triad.mode);

  return (
    <section className="tonnetz" aria-labelledby="tonnetz-heading">
      <h2 className="tonnetz__heading" id="tonnetz-heading">
        Tonnetz
      </h2>
      <p className="tonnetz__text">
        Notes sit on a grid: a perfect fifth to the right, a major third up and to the right. Three
        notes next to each other form a triad, a triangle that points up for a major chord and down
        for a minor one. Each edge leads to a neighbour that changes one tone: <b>P</b> (parallel, C
        → Cm), <b>L</b> (leading tone, C → Em) and <b>R</b> (relative, C → Am).
      </p>

      <svg
        className="tonnetz__grid"
        viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`}
        role="group"
        aria-label={`Tonnetz around ${triadWords(triad)}`}
      >
        {cells.map((cell) => {
          const points = triangleAt(cell.at, cell.mode);
          const [cx, cy] = centroid(points);
          const steps = stepsAt(cell.at, cell.mode);
          const className = [
            "tonnetz__triangle",
            `tonnetz__triangle--${cell.mode}`,
            cell.selected ? "tonnetz__triangle--selected" : "",
            cell.by ? "tonnetz__triangle--neighbor" : "",
            steps.length > 0 ? "tonnetz__triangle--chain" : "",
            player.index !== undefined && steps.includes(player.index + 1)
              ? "tonnetz__triangle--playing"
              : "",
          ]
            .filter(Boolean)
            .join(" ");
          const label = (
            <>
              <text
                className="tonnetz__chord"
                x={cx}
                y={cell.by ? cy - 2 : cy + 4}
                textAnchor="middle"
              >
                {steps.length > 0 ? (
                  <tspan className="tonnetz__step">{steps.join(",")} </tspan>
                ) : null}
                <tspan>{triadName(cell.triad)}</tspan>
              </text>
              {cell.by ? " " : null}
              {cell.by ? (
                <text className="tonnetz__move" x={cx} y={cy + 13} textAnchor="middle">
                  {cell.by}
                </text>
              ) : null}
            </>
          );
          return cell.by ? (
            <g
              key={`${cell.mode}-${cell.at.i}-${cell.at.j}`}
              className={className}
              role="button"
              tabIndex={0}
              aria-label={`${steps.length > 0 ? `${steps.join(",")} ` : ""}${triadName(cell.triad)} ${cell.by}, ${TRANSFORMATION_NAMES[cell.by].toLowerCase()}: ${triadWords(cell.triad)}`}
              onClick={() => moveTo(cell.triad)}
              onKeyDown={(event) => onKey(event, cell.triad)}
            >
              <polygon points={polygon(points)} />
              {label}
            </g>
          ) : (
            <g key={`${cell.mode}-${cell.at.i}-${cell.at.j}`} className={className}>
              <polygon points={polygon(points)} />
              {label}
            </g>
          );
        })}
        {/* Over the triangles, so that no neighbour covers an edge. */}
        {marked
          ? cells
              .filter((cell) => inKeyArea(marked, cell.triad))
              .map((cell) => (
                <polygon
                  key={`area-${cell.mode}-${cell.at.i}-${cell.at.j}`}
                  className="tonnetz__area-edge"
                  data-chord={triadName(cell.triad)}
                  points={polygon(triangleAt(cell.at, cell.mode))}
                />
              ))
          : null}
        {lines.map(([first, , last]) => (
          <line
            key={`${first.i}-${first.j}`}
            className="tonnetz__line"
            x1={xOf(first)}
            y1={yOf(first)}
            x2={xOf(last)}
            y2={yOf(last)}
          />
        ))}
        {corners.map((p) => {
          const inTriad = chosen.some((c) => sameSpot(c, p));
          return (
            <g
              key={`${p.i}-${p.j}`}
              className={inTriad ? "tonnetz__note tonnetz__note--in" : "tonnetz__note"}
            >
              <circle cx={xOf(p)} cy={yOf(p)} r={inTriad ? 4.5 : 3} />
              <text x={xOf(p)} y={yOf(p) - 7} textAnchor="middle">
                {keyName(noteAtPoint(triad.root, p))}
              </text>
            </g>
          );
        })}
      </svg>

      {onArea ? (
        <div className="tonnetz__area">
          <label className="tonnetz__toggle">
            Mark the chords of a key{" "}
            <select
              className="pivots__select"
              value={area ? formatKey(area) : ""}
              onChange={(event) =>
                onArea(AREA_KEYS.find((k) => formatKey(k) === event.target.value))
              }
            >
              <option value="">None</option>
              {AREA_KEYS.map((k) => (
                <option key={formatKey(k)} value={formatKey(k)}>
                  {formatKey(k)}
                </option>
              ))}
            </select>
          </label>
          {area && marked ? (
            <p className="tonnetz__text">
              Thick dashed edges: {marked.triads.map(triadName).join(", ")}, six of the seven chords
              in {formatKey(area)}. The seventh, {formatNote(marked.diminished[0])}°, is not a
              triangle: its notes {marked.diminished.map(formatNote).join(", ")} lie on a straight
              line, drawn where it fits. The grid repeats, so a chord can be marked in more than one
              place, even with another spelling.
            </p>
          ) : null}
        </div>
      ) : null}

      <p className="tonnetz__now" aria-live="polite">
        <b>{triadWords(triad)}</b>: {tones.map(keyName).join(" ")}
      </p>
      <ul className="tonnetz__moves">
        {TRANSFORMATIONS.map((by) => (
          <li key={by}>
            <b>{by}</b> {TRANSFORMATION_NAMES[by].toLowerCase()} → {triadWords(neighbors[by])}
          </li>
        ))}
      </ul>

      <div className="tonnetz__actions">
        <button
          type="button"
          className="tonnetz__open"
          onClick={() => onOpenChord(triad.root, triad.mode)}
        >
          Open {triadName(triad)} as a chord
        </button>
        {audioSupported() ? (
          <label className="tonnetz__toggle">
            <input
              type="checkbox"
              checked={playOnMove}
              onChange={(event) => setPlayOnMove(event.target.checked)}
            />{" "}
            Play each chord as you move
          </label>
        ) : null}
      </div>
      <Piano
        tones={chordOnKeyboard(buildChord(triad.root, triad.mode))}
        name={triadWords(triad)}
        legend={{ root: "Root", tone: "Chord tone" }}
        sounding={sounding}
      />
      <PlayButtons midis={midisOf(triad)} kind="chord" name={triadWords(triad)} />

      {onChain ? (
        <section className="tonnetz__chain" aria-labelledby="tonnetz-chain-title">
          <h3 id="tonnetz-chain-title" className="tonnetz__heading">
            Chain of moves from {triadName(triad)}
          </h3>
          <p className="tonnetz__text">
            Repeat moves to travel over the grid. Each triangle on the way shows its number. A chain
            can leave the part that is drawn.
          </p>
          <div className="tonnetz__actions" role="group" aria-label="Ready-made chains">
            {CYCLE_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className="toggle tonnetz__button"
                aria-pressed={cycleSteps(id).join("") === chain.join("")}
                onClick={() => onChain(cycleSteps(id))}
              >
                {id} cycle ({cycleSteps(id).length} moves)
              </button>
            ))}
          </div>
          <div className="tonnetz__actions" role="group" aria-label="Build a chain">
            {TRANSFORMATIONS.map((by) => (
              <button
                key={by}
                type="button"
                className="toggle tonnetz__button"
                disabled={chain.length >= MAX_CHAIN}
                aria-label={`Add ${by} to the chain`}
                onClick={() => onChain([...chain, by])}
              >
                + {by}
              </button>
            ))}
            <button
              type="button"
              className="toggle tonnetz__button"
              disabled={chain.length === 0}
              onClick={() => onChain(chain.slice(0, -1))}
            >
              Undo last move
            </button>
            <button
              type="button"
              className="toggle tonnetz__button"
              disabled={chain.length === 0}
              onClick={() => onChain([])}
            >
              Clear chain
            </button>
          </div>
          {chain.length > 0 ? (
            <>
              <ol className="tonnetz__path" aria-label="Chords of the chain">
                {path.map((t, n) => (
                  <li key={n} data-playing={player.index === n ? "true" : undefined}>
                    {n > 0 ? <span className="tonnetz__by">{chain[n - 1]} →</span> : null}
                    <button
                      type="button"
                      className="play__button"
                      aria-label={`Open chord ${n + 1}, ${triadName(t)}, in Chords`}
                      onClick={() => onOpenChord(t.root, t.mode)}
                    >
                      {triadName(t)}
                    </button>
                  </li>
                ))}
              </ol>
              {chainCloses(triad, chain) ? (
                <p className="tonnetz__text">
                  After {chain.length} moves the chain is back where it began.
                </p>
              ) : null}
              {audioSupported() ? (
                <button
                  type="button"
                  className="play__button tonnetz__play"
                  aria-label={`Play chain: from ${triadWords(triad)}`}
                  onClick={player.play}
                >
                  ▶ Play chain
                </button>
              ) : null}
              <SmoothVoicing
                names={path.map(triadName)}
                smooth={smooth}
                onToggle={() => setSmooth((on) => !on)}
                voiced={voiced}
                playing={player.index}
              />
            </>
          ) : null}
        </section>
      ) : null}
    </section>
  );
}
