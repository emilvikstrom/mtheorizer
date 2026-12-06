import { type CSSProperties, type KeyboardEvent, useRef, useState } from "react";
import {
  type ChordQualityId,
  type ChordSize,
  type HarmonicFunction,
  type Key,
  type KeyMode,
  type KeySignature,
  type ModeId,
  type Note,
  type RingChord,
  type RingId,
  camelotAt,
  circlePosition,
  compatibleKeys,
  degreeWheel,
  diatonicBlock,
  fifthsFall,
  formatKey,
  formatNote,
  keySignature,
  keyEquals,
  keysAt,
  MODE_NAMES,
  modesAt,
  modesOfMode,
  relativeKey,
  modesOfKey,
  noteEquals,
  parallelModePositions,
  ringChords,
  type NamedDominantArrow,
  borrowedOnCircle,
  secondaryDominantArrows,
} from "../theory";

/**
 * How many rings to draw: major only, plus minor, plus diminished, or all seven modes (the circle
 * of modes, lydian outermost and locrian innermost).
 */
export type RingCount = 1 | 2 | 3 | 7;

/** What a click on a chord does: pick its key, or open it in the chord tab. */
export type ClickAction = "key" | "chord";

type Ring = "lydian" | "major" | "mixolydian" | "dorian" | "minor" | "phrygian" | "diminished";
type Radii = readonly [inner: number, outer: number];

const R_OUTER = 250;
const R_SIGNATURE = 274;

/** Inner and outer radius of each ring, per number of rings shown. */
const RING_RADII: Record<RingCount, Partial<Record<Ring, Radii>>> = {
  1: { major: [120, R_OUTER] },
  2: { major: [168, R_OUTER], minor: [100, 168] },
  3: { major: [182, R_OUTER], minor: [118, 182], diminished: [64, 118] },
  7: {
    lydian: [223, R_OUTER],
    major: [197, 223],
    mixolydian: [170, 197],
    dorian: [144, 170],
    minor: [117, 144],
    phrygian: [91, 117],
    diminished: [64, 91],
  },
};

/**
 * The rings of the circle of modes, outside in, brightest first. Ionian and aeolian are the major
 * and minor rings, and locrian sits where the diminished chords do: B locrian at C major's
 * position, like B°.
 */
const MODE_RINGS: readonly (readonly [Ring, ModeId])[] = [
  ["lydian", "lydian"],
  ["major", "major"],
  ["mixolydian", "mixolydian"],
  ["dorian", "dorian"],
  ["minor", "naturalMinor"],
  ["phrygian", "phrygian"],
  ["diminished", "locrian"],
];

const modeOfRing = (ring: Ring): ModeId => MODE_RINGS.find(([r]) => r === ring)?.[1] ?? "major";

const ringOfMode = (mode: ModeId): Ring => MODE_RINGS.find(([, m]) => m === mode)?.[0] ?? "major";

const POSITIONS = Array.from({ length: 12 }, (_, position) => position);
const MODES: readonly KeyMode[] = ["major", "minor"];

/** Angle in degrees of the middle of `position`, with C at the top. */
const angleOf = (position: number) => -90 + position * 30;

function polar(radius: number, degrees: number): [number, number] {
  const radians = (degrees * Math.PI) / 180;
  return [radius * Math.cos(radians), radius * Math.sin(radians)];
}

const point = (radius: number, degrees: number) =>
  polar(radius, degrees)
    .map((v) => v.toFixed(2))
    .join(" ");

/** Ring segment between radii r1 < r2 and angles a0 < a1. */
function sectorPath(r1: number, r2: number, a0: number, a1: number): string {
  return [
    `M ${point(r2, a0)}`,
    `A ${r2} ${r2} 0 0 1 ${point(r2, a1)}`,
    `L ${point(r1, a1)}`,
    `A ${r1} ${r1} 0 0 0 ${point(r1, a0)}`,
    "Z",
  ].join(" ");
}

const shortName = (k: Key) => formatNote(k.tonic) + (k.mode === "minor" ? "m" : "");

export function signatureLabel(signature: KeySignature): string {
  const count = signature.accidentals.length;
  if (signature.kind === "none") return "0";
  return `${count}${signature.kind === "sharps" ? "♯" : "♭"}`;
}

const segmentId = (position: number, ring: Ring) => `${ring}-${position}`;

/** One of the key's chords as it sits on the rings. */
interface BlockInfo {
  readonly roman: string;
  readonly function?: HarmonicFunction;
  /** V or vii° of harmonic minor: outside the block of seven. */
  readonly harmonic: boolean;
  readonly chord: Pick<RingChord, "root" | "quality" | "symbol">;
}

/** A mode picked on the circle of modes, other than ionian and aeolian (which are keys). */
export interface ModeChoice {
  readonly mode: ModeId;
  readonly tonic: Note;
}

const blockKey = (ring: Ring, position: number) => `${ring}-${position}`;

const FUNCTION_LETTER: Record<HarmonicFunction, string> = {
  tonic: "T",
  subdominant: "S",
  dominant: "D",
};

/** The key's chords by ring and position: the block of seven, plus V and vii° of harmonic minor. */
function blockInfo(k: Key, size: ChordSize): Map<string, BlockInfo> {
  const block = diatonicBlock(k, size);
  const info = new Map<string, BlockInfo>();
  for (const { roman, function: fn, chord } of block.chords) {
    info.set(blockKey(chord.ring, chord.position), {
      roman,
      ...(fn ? { function: fn } : {}),
      harmonic: false,
      chord,
    });
  }
  if (block.harmonicMinor) {
    const { dominant, leadingTone } = block.harmonicMinor;
    const sevenths = size === "sevenths";
    info.set(blockKey("major", dominant.position), {
      roman: sevenths ? "V7" : "V",
      harmonic: true,
      chord: dominant,
    });
    info.set(blockKey("diminished", leadingTone.position), {
      roman: sevenths ? "vii°7" : "vii°",
      harmonic: true,
      chord: leadingTone,
    });
  }
  return info;
}

/**
 * The key's column on the circle of modes: at its position the seven modes are built on the roots
 * of its seven chords (F lydian on IV, C ionian on I … B locrian on vii° in C major), so each
 * sector gets that chord and its step number.
 */
function modeColumn(k: Key, size: ChordSize): Map<string, BlockInfo> {
  const position = circlePosition(k);
  const info = new Map<string, BlockInfo>();
  for (const { mode, chord } of modesOfKey(k, size)) {
    const ring = MODE_RINGS.find(([, m]) => m === mode)?.[0];
    if (!ring) continue;
    info.set(blockKey(ring, position), {
      roman: chord.roman,
      ...(chord.function ? { function: chord.function } : {}),
      harmonic: false,
      chord: chord.chord,
    });
  }
  return info;
}

/** The selected mode's sector: each ring's tonic with the mode's chord on it (♭III, IV, v…). */
function modeChoiceColumn(choice: ModeChoice, position: number, size: ChordSize) {
  const info = new Map<string, BlockInfo>();
  for (const { mode, chord } of modesOfMode(choice.tonic, choice.mode, size)) {
    const root = chord.notes[0];
    if (!root) continue;
    info.set(blockKey(ringOfMode(mode), position), {
      roman: chord.roman,
      harmonic: false,
      chord: { root, quality: chord.quality, symbol: chord.symbol },
    });
  }
  return info;
}

/** "IV S", "ii": a step number with its function letter. */
const stepText = (info: BlockInfo) =>
  info.function ? `${info.roman} ${FUNCTION_LETTER[info.function]}` : info.roman;

/**
 * The names in a sector of the circle of modes: the mode's tonics there or, in the key's column,
 * the tonic as the key spells it with its step number below.
 */
function modeLabels(ring: Ring, position: number, info: BlockInfo | undefined): string[] {
  if (info) return [formatNote(info.chord.root), stepText(info)];
  return modesAt(position, modeOfRing(ring)).map(formatNote);
}

const blockClasses = (info: BlockInfo | undefined): string[] =>
  info
    ? [
        "is-block",
        ...(info.function ? [`is-${info.function}`] : []),
        ...(info.harmonic ? ["is-harmonic"] : []),
      ]
    : [];

/** The step number (and function letter) written near a segment's outer edge. */
function StepLabel({ info, radius, angle }: { info: BlockInfo; radius: number; angle: number }) {
  const [x, y] = polar(radius, angle);
  return (
    <text className="circle__step" x={x} y={y} textAnchor="middle" dominantBaseline="central">
      {info.roman}
      {info.function && ` ${FUNCTION_LETTER[info.function]}`}
    </text>
  );
}

/** A segment's label: the main name, and further spellings in smaller type below. */
function SegmentLabel({ names, x, y }: { names: readonly string[]; x: number; y: number }) {
  const [main, ...alternatives] = names;
  return (
    <text className="circle__label" x={x} y={y} textAnchor="middle" dominantBaseline="central">
      {alternatives.length === 0 ? (
        main
      ) : (
        <>
          <tspan x={x} dy="-0.45em">
            {main}
          </tspan>
          <tspan x={x} dy="1.15em" className="circle__alt">
            {alternatives.join(" ")}
          </tspan>
        </>
      )}
    </text>
  );
}

/**
 * The names written in a sector: the key's names for triads, or the seventh
 * chords of the ring (Cmaj7, Am7, Bm7♭5). Where the key's own chord sits in the
 * sector it replaces the ring's, so the dominant reads G7 and not Gmaj7.
 */
function chordLabels(
  ring: RingId,
  position: number,
  size: ChordSize,
  info: BlockInfo | undefined,
): string[] {
  return ringChords(position, size)[ring].map((c) =>
    info && noteEquals(c.root, info.chord.root) ? info.chord.symbol : c.symbol,
  );
}

interface SegmentProps {
  position: number;
  mode: KeyMode;
  radii: Radii;
  selected: boolean;
  size: ChordSize;
  info: BlockInfo | undefined;
  /** Part of the circle of modes: the mode's tonic only, the step number below it. */
  modes: boolean;
  onSelect: () => void;
  register: (el: SVGGElement | null) => void;
}

function Segment({
  position,
  mode,
  radii,
  selected,
  size,
  info,
  modes,
  onSelect,
  register,
}: SegmentProps) {
  const keys = keysAt(position, mode);
  const [r1, r2] = radii;
  const mid = angleOf(position);
  const [x, y] = polar((r1 + r2) / 2, mid);
  const classes = [
    "circle__segment",
    `circle__segment--${mode}`,
    ...(modes ? [`circle__segment--${mode === "major" ? "ionian" : "aeolian"}`] : []),
    ...blockClasses(info),
    selected && "is-selected",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <g
      ref={register}
      className={classes}
      role="radio"
      aria-checked={selected}
      aria-label={keys.map(formatKey).join(" / ")}
      tabIndex={selected ? 0 : -1}
      data-position={position}
      data-mode={mode}
      onClick={onSelect}
    >
      <path d={sectorPath(r1, r2, mid - 15, mid + 15)} />
      <SegmentLabel
        names={
          modes
            ? modeLabels(mode, position, info)
            : size === "sevenths"
              ? chordLabels(mode, position, size, info)
              : keys.map(shortName)
        }
        x={x}
        y={y}
      />
      {info && !modes && <StepLabel info={info} radius={r2 - 10} angle={mid} />}
    </g>
  );
}

interface ModeSegmentProps {
  ring: Ring;
  position: number;
  radii: Radii;
  selected: boolean;
  info: BlockInfo | undefined;
  onSelect: () => void;
  register: (el: SVGGElement | null) => void;
}

/**
 * A sector of the circle of modes outside the major and minor rings (lydian, mixolydian, dorian,
 * phrygian, locrian): a mode to pick, in the same radio group as the keys.
 */
function ModeSegment({
  ring,
  position,
  radii,
  selected,
  info,
  onSelect,
  register,
}: ModeSegmentProps) {
  const [r1, r2] = radii;
  const mid = angleOf(position);
  const [x, y] = polar((r1 + r2) / 2, mid);
  const mode = modeOfRing(ring);
  return (
    <g
      ref={register}
      className={[
        "circle__segment",
        `circle__segment--${mode === "locrian" ? "locrian" : ring}`,
        ...blockClasses(info),
        selected && "is-selected",
      ]
        .filter(Boolean)
        .join(" ")}
      role="radio"
      aria-checked={selected}
      aria-label={modesAt(position, mode)
        .map((t) => `${formatNote(t)} ${MODE_NAMES[mode]}`)
        .join(" / ")}
      tabIndex={selected ? 0 : -1}
      data-position={position}
      data-ring={mode}
      data-mode={ring}
      onClick={onSelect}
    >
      <path d={sectorPath(r1, r2, mid - 15, mid + 15)} />
      <SegmentLabel names={modeLabels(ring, position, info)} x={x} y={y} />
    </g>
  );
}

/**
 * The seven modes on the selected key's tonic, outlined on the circle of modes: C lydian at G,
 * C ionian at C, C mixolydian at F, one step counterclockwise per ring inward.
 */
function ParallelModes({ tonic, radii }: { tonic: Note; radii: Partial<Record<Ring, Radii>> }) {
  const positions = parallelModePositions(tonic);
  return (
    <g className="circle__parallel-modes" data-testid="parallel-modes">
      {MODE_RINGS.map(([ring, mode]) => {
        const ringRadii = radii[ring];
        if (!ringRadii) return null;
        const angle = angleOf(positions[mode]);
        return (
          <path
            key={ring}
            className="circle__parallel-mode"
            data-ring={mode}
            data-position={positions[mode]}
            d={sectorPath(ringRadii[0], ringRadii[1], angle - 15, angle + 15)}
          />
        );
      })}
    </g>
  );
}

interface DiminishedSegmentProps {
  position: number;
  radii: Radii;
  selected: boolean;
  size: ChordSize;
  info: BlockInfo | undefined;
  onSelect: () => void;
}

/**
 * The diminished chord at `position` (vii° of the major key, ii° of its
 * relative minor). It is a chord, not a key, so it is not part of the radio
 * group: a click anywhere in the sector selects the position and keeps the
 * current mode, and the keyboard uses the major and minor segments.
 */
function DiminishedSegment({
  position,
  radii,
  selected,
  size,
  info,
  onSelect,
}: DiminishedSegmentProps) {
  const [r1, r2] = radii;
  const mid = angleOf(position);
  // The ring is narrow: with a step label the chord name moves inward to make room.
  const [x, y] = polar((r1 + r2) / 2 - (info ? 7 : 0), mid);
  return (
    <g
      className={[
        "circle__segment",
        "circle__segment--diminished",
        ...blockClasses(info),
        selected && "is-selected",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-hidden="true"
      data-position={position}
      data-ring="diminished"
      onClick={onSelect}
    >
      <path d={sectorPath(r1, r2, mid - 15, mid + 15)} />
      <SegmentLabel names={chordLabels("diminished", position, size, info)} x={x} y={y} />
      {info && <StepLabel info={info} radius={r2 - 10} angle={mid} />}
    </g>
  );
}

/**
 * The step ring in the hub: IV I V ii vi iii vii° (or VI III VII iv i v ii°
 * in a minor key) on the seven circle positions where the chords' roots are.
 * It is drawn with the tonic's neighbours around the top and the whole ring is
 * turned to the key, by the shortest way round, so the step numbers glide
 * when the key changes (the transition is switched off for
 * `prefers-reduced-motion` in the stylesheet). The labels are turned back so
 * they stay upright.
 */
function StepRing({ value, outer }: { value: Key; outer: number }) {
  const { position, steps } = degreeWheel(value);
  const inner = Math.max(14, outer - 46);
  const target = position * 30;
  const [turn, setTurn] = useState(target);
  // Take the shortest way round: from 11 to 0 is a step clockwise, not 330° back.
  const delta = mod12Degrees(target - turn);
  if (delta !== 0) setTurn(turn + delta);

  return (
    <g
      className="circle__wheel"
      aria-hidden="true"
      data-position={position}
      style={{ "--turn": `${turn}deg` } as CSSProperties}
    >
      {POSITIONS.map((slot) => {
        // Slot 0 of the ring is the key's own position; the ring offsets run -6…5.
        const offset = slot > 5 ? slot - 12 : slot;
        const step = steps.find((s) => s.offset === offset);
        const mid = -90 + offset * 30;
        const [x, y] = polar(outer - 14, mid);
        return (
          <g
            key={offset}
            className={[
              "circle__wheel-slot",
              step && "is-step",
              step?.function && `is-${step.function}`,
              step?.degree === 1 && "is-tonic",
            ]
              .filter(Boolean)
              .join(" ")}
            data-step={step?.roman}
            data-slot={step ? step.slot : undefined}
          >
            <path d={sectorPath(inner, outer, mid - 15, mid + 15)} />
            {step && (
              <text
                className="circle__wheel-label"
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {step.roman}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/** Radius of the arrows of the falling fifths, outside the key signatures. */
const R_FALL = 291;
const FALL_BADGE = 8;

/**
 * The chain of falling fifths (vi ii V I, or ii° V i) as numbered badges on
 * the rim joined by arrows that run counterclockwise: down a fifth, one
 * position at a time. The numbers give the order, so the chain does not rest
 * on colour alone.
 */
function FifthsFall({ value }: { value: Key }) {
  const steps = fifthsFall(value);
  // The arrows stop short of the badges, which are about 2° wide each.
  const gap = 4;
  return (
    <g className="circle__fall" data-testid="fifths-fall">
      <defs>
        <marker
          id="circle-fall-arrowhead"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" className="circle__fall-head" />
        </marker>
      </defs>
      {steps.slice(1).map((step, i) => {
        const from = steps[i];
        if (!from) return null;
        const a0 = angleOf(from.position) - gap;
        const a1 = angleOf(step.position) + gap;
        return (
          <path
            key={`${from.position}-${step.position}`}
            className="circle__fall-arrow"
            d={`M ${point(R_FALL, a0)} A ${R_FALL} ${R_FALL} 0 0 0 ${point(R_FALL, a1)}`}
            markerEnd="url(#circle-fall-arrowhead)"
          />
        );
      })}
      {steps.map((step, i) => {
        const [x, y] = polar(R_FALL, angleOf(step.position));
        return (
          <g key={step.position} className="circle__fall-badge" data-order={i + 1}>
            <circle cx={x} cy={y} r={FALL_BADGE} />
            <text x={x} y={y} textAnchor="middle" dominantBaseline="central">
              {i + 1}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** The arrowhead the secondary dominants' arrows share. */
function DominantArrowhead() {
  return (
    <defs>
      <marker
        id="circle-dominant-arrowhead"
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto"
      >
        <path d="M 0 0 L 10 5 L 0 10 z" className="circle__dominant-head" />
      </marker>
    </defs>
  );
}

/**
 * A secondary dominant on the circle: its sector outlined with dots, a "V7/x" badge outside the
 * rim, and an arrow running counterclockwise to the chord it resolves to, on that chord's ring.
 * Outline, badge and arrow carry the meaning, not the colour. When all of the key's dominants are
 * drawn at once they are `faint`: thinner, without the outline.
 */
function DominantArrowMark({
  arrow,
  radii,
  faint = false,
}: {
  arrow: NamedDominantArrow;
  radii: Partial<Record<Ring, Radii>>;
  faint?: boolean;
}) {
  const outer = radii.major;
  if (!outer) return null;
  // Without the minor ring a minor chord is shown by its relative major, as the keys are.
  const toRadii = radii[arrow.toRing] ?? outer;
  const rFrom = (outer[0] + outer[1]) / 2;
  const rTo = (toRadii[0] + toRadii[1]) / 2;
  const gap = 9;
  const a0 = angleOf(arrow.from) - gap;
  const sweep = arrow.steps * 30 - 2 * gap;
  // A spiral from ring to ring, drawn as short straight pieces.
  const pieces = 24;
  const d = Array.from({ length: pieces + 1 }, (_, i) => {
    const t = i / pieces;
    return `${i === 0 ? "M" : "L"} ${point(rFrom + (rTo - rFrom) * t, a0 - sweep * t)}`;
  }).join(" ");
  const fromAngle = angleOf(arrow.from);
  // The badge sits beside the sector's key signature, on the side the arrow leaves from.
  const [bx, by] = polar(R_FALL, fromAngle - 13);
  return (
    <g
      className={`circle__dominant${faint ? " circle__dominant--faint" : ""}`}
      data-testid="dominant-arrow"
      data-from={arrow.from}
      data-to={arrow.to}
      data-roman={arrow.roman}
    >
      {!faint && (
        <path
          className="circle__dominant-sector"
          d={sectorPath(outer[0], outer[1], fromAngle - 15, fromAngle + 15)}
        />
      )}
      <path className="circle__dominant-arrow" d={d} markerEnd="url(#circle-dominant-arrowhead)" />
      <g className="circle__dominant-badge">
        <rect x={bx - 22} y={by - 9} width={44} height={18} rx={9} />
        <text x={bx} y={by} textAnchor="middle" dominantBaseline="central">
          {arrow.roman}
        </text>
      </g>
    </g>
  );
}

/**
 * Borrowed chords: the parallel key's block outlined with dashes, and each borrowed chord with
 * its step number in this key (♭VI) in a corner of its sector. Chords on a ring that is not shown
 * are left out.
 */
function BorrowedMarks({ value, radii }: { value: Key; radii: Partial<Record<Ring, Radii>> }) {
  const { parallel, borrowed } = borrowedOnCircle(value);
  return (
    <g className="circle__borrowed" data-testid="borrowed-marks">
      {parallel.map(({ ring, position }) => {
        const ringRadii = radii[ring];
        if (!ringRadii) return null;
        const angle = angleOf(position);
        return (
          <path
            key={`${ring}-${position}`}
            className="circle__parallel"
            data-ring={ring}
            data-position={position}
            d={sectorPath(ringRadii[0], ringRadii[1], angle - 15, angle + 15)}
          />
        );
      })}
      {borrowed.map(({ ring, position, roman }) => {
        const ringRadii = radii[ring];
        if (!ringRadii) return null;
        // In the sector's corner, so it stays clear of the chord's name on every side of the circle.
        const [x, y] = polar(ringRadii[1] - 10, angleOf(position) - 9);
        return (
          <g key={roman} className="circle__borrowed-badge" data-roman={roman}>
            <rect x={x - 14} y={y - 7} width={28} height={14} rx={3} />
            <text x={x} y={y} textAnchor="middle" dominantBaseline="central">
              {roman}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** `degrees` folded into the range -180…180. */
const mod12Degrees = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

interface CircleOfFifthsProps {
  value: Key;
  onChange: (key: Key) => void;
  rings?: RingCount;
  /** Show the rotating step ring in the hub. Default: off. */
  stepRing?: boolean;
  /** Triads (default) or seventh chords (Cmaj7, Am7, Bm7♭5, with V7) on the rings. */
  chordSize?: ChordSize;
  /** What a click on one of the key's chords does. Default: select its key. */
  clickAction?: ClickAction;
  /** Mark the chain of falling fifths (vi ii V I) with numbered badges and arrows. Default: off. */
  fifthsFall?: boolean;
  /** Number the keys 1A–12B (Camelot) and outline the keys that mix well with the selected one. Default: off. */
  camelot?: boolean;
  /** Draw the secondary dominant aimed at this degree of the key, with an arrow to its target. */
  dominantTarget?: number;
  /**
   * What the key panel shows, when it is marked on the circle: every secondary dominant's arrow,
   * or the parallel key's block and the chords borrowed from it.
   */
  topic?: "dominants" | "borrowed";
  /**
   * The mode picked on the circle of modes (dorian, say), whose major key with the same notes is
   * `value`. Without it the key itself is picked.
   */
  modeChoice?: ModeChoice;
  /** Pick a mode on the circle of modes; without it a mode's sector picks its position's key. */
  onModeChange?: (choice: ModeChoice) => void;
  onOpenChord?: (root: Note, quality: ChordQualityId) => void;
}

/**
 * The circle of fifths: major keys on the outer ring, their relative minors
 * inside it, the diminished chords innermost and the key signature outside.
 * The selected key's seven chords are marked as a block on the rings, each
 * with its step number and, for I, IV and V, its function (T, S, D). In a
 * minor key V and vii° of harmonic minor are marked outside the block. The
 * key's name and signature are shown by the panel next to the circle, so the
 * hub is left empty.
 */
export function CircleOfFifths({
  value,
  onChange,
  rings = 3,
  stepRing = false,
  chordSize = "triads",
  clickAction = "key",
  fifthsFall: showFall = false,
  camelot = false,
  dominantTarget,
  topic,
  modeChoice: modeChoiceProp,
  onModeChange,
  onOpenChord,
}: CircleOfFifthsProps) {
  // One dominant when it is picked, all of them faintly while the topic is shown.
  const arrows =
    dominantTarget !== undefined
      ? secondaryDominantArrows(value).filter((a) => a.target === dominantTarget)
      : topic === "dominants"
        ? secondaryDominantArrows(value)
        : [];
  const segments = useRef(new Map<string, SVGGElement>());
  const radii = RING_RADII[rings];
  const modes = rings === 7;
  const modeChoice = modes ? modeChoiceProp : undefined;
  const diminishedRadii = modes ? undefined : radii.diminished;
  const selectedPosition = circlePosition(value);
  // Without the minor ring a minor key is shown by its relative major.
  const shownMode: KeyMode = radii.minor ? value.mode : "major";
  const hubRadius = Math.min(...Object.values(radii).map(([inner]) => inner));
  const block = modeChoice
    ? modeChoiceColumn(modeChoice, selectedPosition, chordSize)
    : modes
      ? modeColumn(value, chordSize)
      : blockInfo(value, chordSize);
  const compatible = camelot ? compatibleKeys(value) : [];
  const compatiblePositions = new Set(compatible.map(({ position }) => position));

  /** Open the key's chord on this ring and position, if it has one. */
  function openChord(ring: Ring, position: number) {
    const info = block.get(blockKey(ring, position));
    if (info) onOpenChord?.(info.chord.root, info.chord.quality);
  }

  function select(position: number, mode: KeyMode, focus = false) {
    if (clickAction === "chord" && !focus) {
      openChord(mode, position);
      return;
    }
    const [first] = keysAt(position, mode);
    if (!first) return;
    onChange(first);
    if (focus) segments.current.get(segmentId(position, mode))?.focus();
  }

  /**
   * Pick the mode on `ring` at `position`. Where the position has two spellings the one of the
   * current key is kept (G♭ major's sector gives A♭ dorian, F♯ major's G♯ dorian).
   */
  function selectMode(position: number, ring: Ring, focus = false) {
    if (clickAction === "chord" && !focus) {
      openChord(ring, position);
      return;
    }
    if (!onModeChange) {
      select(position, shownMode, focus);
      return;
    }
    const mode = modeOfRing(ring);
    const parentNow = value.mode === "major" ? value : relativeKey(value);
    const index = keysAt(position, "major").findIndex((k) => keyEquals(k, parentNow));
    const tonics = modesAt(position, mode);
    const tonic = tonics[Math.max(0, index)] ?? tonics[0];
    if (!tonic) return;
    onModeChange({ mode, tonic });
    if (focus) segments.current.get(segmentId(position, ring))?.focus();
  }

  /** A key on the major and minor rings, a mode on the others. */
  function selectRing(position: number, ring: Ring, focus = false) {
    if (ring === "major" || ring === "minor") select(position, ring, focus);
    else selectMode(position, ring, focus);
  }

  /** Arrow keys on the circle of modes: around the ring, or out and in between the seven rings. */
  function modeMove(key: string): [number, Ring] | undefined {
    const current: Ring = modeChoice ? ringOfMode(modeChoice.mode) : shownMode;
    const index = MODE_RINGS.findIndex(([r]) => r === current);
    const ringAt = (i: number) => MODE_RINGS[Math.min(MODE_RINGS.length - 1, Math.max(0, i))]?.[0];
    const moves: Record<string, [number, Ring | undefined]> = {
      ArrowRight: [selectedPosition + 1, current],
      ArrowLeft: [selectedPosition + 11, current],
      ArrowUp: [selectedPosition, ringAt(index - 1)],
      ArrowDown: [selectedPosition, ringAt(index + 1)],
    };
    const move = moves[key];
    return move?.[1] ? [move[0] % 12, move[1]] : undefined;
  }

  function onKeyDown(event: KeyboardEvent) {
    if (modes) {
      const move = modeMove(event.key);
      if (move) {
        event.preventDefault();
        selectRing(move[0], move[1], true);
        return;
      }
    }
    const moves: Record<string, [number, KeyMode]> = {
      ArrowRight: [selectedPosition + 1, shownMode],
      ArrowLeft: [selectedPosition + 11, shownMode],
      ArrowUp: [selectedPosition, "major"],
    };
    if (radii.minor) moves.ArrowDown = [selectedPosition, "minor"];
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      select(move[0] % 12, move[1], true);
    } else if (event.key === "Enter" || event.key === " ") {
      const target = (event.target as Element).closest<SVGGElement>("[data-position]");
      if (!target) return;
      event.preventDefault();
      selectRing(Number(target.dataset.position), target.dataset.mode as Ring);
    }
  }

  return (
    <svg
      className={`circle${modes ? " circle--modes" : chordSize === "sevenths" ? " circle--sevenths" : ""}`}
      viewBox="-300 -300 600 600"
      role="radiogroup"
      aria-label={
        modes
          ? "Circle of modes. Arrow keys move around the circle and between the rings."
          : "Circle of fifths. Arrow keys move around the circle and between major and minor."
      }
      onKeyDown={onKeyDown}
    >
      {POSITIONS.flatMap((position) =>
        MODES.map((mode) => {
          const ringRadii = radii[mode];
          if (!ringRadii) return null;
          return (
            <Segment
              key={segmentId(position, mode)}
              position={position}
              mode={mode}
              radii={ringRadii}
              selected={!modeChoice && position === selectedPosition && mode === shownMode}
              size={chordSize}
              info={block.get(blockKey(mode, position))}
              modes={modes}
              onSelect={() => select(position, mode)}
              register={(el) => {
                const id = segmentId(position, mode);
                if (el) segments.current.set(id, el);
                else segments.current.delete(id);
              }}
            />
          );
        }),
      )}

      {diminishedRadii &&
        POSITIONS.map((position) => (
          <DiminishedSegment
            key={`diminished-${position}`}
            position={position}
            radii={diminishedRadii}
            selected={position === selectedPosition}
            size={chordSize}
            info={block.get(blockKey("diminished", position))}
            onSelect={() =>
              clickAction === "chord"
                ? openChord("diminished", position)
                : select(position, shownMode)
            }
          />
        ))}

      {modes &&
        MODE_RINGS.flatMap(([ring]) => {
          const ringRadii = radii[ring];
          if (ring === "major" || ring === "minor" || !ringRadii) return [];
          return POSITIONS.map((position) => (
            <ModeSegment
              key={`${ring}-${position}`}
              ring={ring}
              position={position}
              radii={ringRadii}
              selected={modeChoice?.mode === modeOfRing(ring) && position === selectedPosition}
              info={block.get(blockKey(ring, position))}
              onSelect={() => selectMode(position, ring)}
              register={(el) => {
                const id = segmentId(position, ring);
                if (el) segments.current.set(id, el);
                else segments.current.delete(id);
              }}
            />
          ));
        })}

      {modes && (
        <g aria-hidden="true">
          <ParallelModes tonic={modeChoice?.tonic ?? value.tonic} radii={radii} />
        </g>
      )}

      {camelot && (
        <g aria-hidden="true">
          {compatible.map(({ position, mode, relation }) => {
            const ringRadii = radii[mode];
            if (!ringRadii || relation === "same") return null;
            const angle = angleOf(position);
            return (
              <path
                key={`${mode}-${position}`}
                className="circle__compatible"
                d={sectorPath(ringRadii[0], ringRadii[1], angle - 15, angle + 15)}
              />
            );
          })}
        </g>
      )}

      <g aria-hidden="true">
        {POSITIONS.map((position) => {
          const [x, y] = polar(R_SIGNATURE, angleOf(position));
          const classes = [
            "circle__signature",
            ...(camelot ? ["circle__signature--camelot"] : []),
            ...(position === selectedPosition ? ["is-selected"] : []),
            ...(camelot && compatiblePositions.has(position) ? ["is-compatible"] : []),
          ];
          return (
            <text
              key={position}
              className={classes.join(" ")}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {camelot
                ? `${camelotAt(position, "minor").label} ${camelotAt(position, "major").label}`
                : keysAt(position, "major")
                    .map((k) => signatureLabel(keySignature(k)))
                    .join(" / ")}
            </text>
          );
        })}

        <circle className="circle__center" r={hubRadius} />
      </g>

      {stepRing && <StepRing value={value} outer={hubRadius - 4} />}

      {showFall && (
        <g aria-hidden="true">
          <FifthsFall value={value} />
        </g>
      )}

      {topic === "borrowed" && (
        <g aria-hidden="true">
          <BorrowedMarks value={value} radii={radii} />
        </g>
      )}

      {arrows.length > 0 && (
        <g aria-hidden="true">
          <DominantArrowhead />
          {arrows.map((arrow) => (
            <DominantArrowMark
              key={arrow.target}
              arrow={arrow}
              radii={radii}
              faint={dominantTarget === undefined}
            />
          ))}
        </g>
      )}
    </svg>
  );
}
