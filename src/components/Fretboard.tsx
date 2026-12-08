import { useEffect, useRef, useState } from "react";
import { swipeStep } from "../swipe";
import {
  viewPitches,
  STRING_INSTRUMENTS,
  type HighlightTone,
  type NeckTone,
  type NeckView,
  type Tuning,
  formatFingering,
  formatNote,
  formatShape,
  lastFret,
  omittedTones,
  roleName,
} from "../theory";
import { type ToneDisplay, toneLabel } from "../toneLabels";
import { type ToneMarks, marksText } from "../toneMarks";
import { ToneLegend } from "./ToneLegend";
import { t } from "../i18n";

const NAME_COLUMN = 24; // string names
const OPEN_COLUMN = 36; // open strings and muted-string marks, left of the nut
const FRET_WIDTH = 72;
const STRING_GAP = 30;
const BOARD_PADDING = 14; // board edge above the top string and below the bottom one
const DOT_RADIUS = 12;

/** A square on its point, centred on (x, y), reaching `r` out from the centre. */
const diamond = (x: number, y: number, r: number) =>
  `M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`;
const NUT_WIDTH = 5;

const NECK_START = NAME_COLUMN + OPEN_COLUMN;
const OPEN_X = NAME_COLUMN + OPEN_COLUMN / 2;
const boardHeight = (strings: number) => (strings - 1) * STRING_GAP + 2 * BOARD_PADDING;

const SINGLE_INLAYS = new Set([3, 5, 7, 9, 15]);
const DOUBLE_INLAY = 12;

const stringY = (string: number) => BOARD_PADDING + (string - 1) * STRING_GAP;
/** A height on the board as a share of the way from the first string to the last. */
const shareY = (strings: number, share: number) =>
  BOARD_PADDING + (strings - 1) * STRING_GAP * share;

/** Where the player is on the neck: a fret, and which of the views starting there. */
interface Wanted {
  readonly fret: number;
  /** Tells apart views with the same first fret (variants of one grip). */
  readonly key: string;
}

const viewKey = (view: NeckView) => formatShape(view);

/**
 * Nearest view to the wanted fret, so a new chord or scale opens where the hand
 * already is. Among views at the same distance the one with the wanted key wins.
 */
function nearestIndex(views: readonly NeckView[], wanted: Wanted): number {
  let best = 0;
  views.forEach((view, i) => {
    const bestView = views[best];
    if (!bestView) return;
    const distance = Math.abs(view.firstFret - wanted.fret);
    const bestDistance = Math.abs(bestView.firstFret - wanted.fret);
    if (
      distance < bestDistance ||
      (distance === bestDistance &&
        viewKey(view) === wanted.key &&
        viewKey(bestView) !== wanted.key)
    ) {
      best = i;
    }
  });
  return best;
}

function whereOnNeck(view: NeckView): string {
  return view.positions.some((p) => p.fret === 0)
    ? t("neck.open")
    : t("neck.frets", { from: view.firstFret, to: lastFret(view) });
}

function ToneDot({
  position,
  x,
  finger,
  display,
  sounding,
  shared,
  mark,
}: {
  position: NeckTone;
  x: number;
  finger?: number;
  display: ToneDisplay;
  /** The tone sounds now: a dashed ring around the dot, besides the colour. */
  sounding: boolean;
  /** A common tone of two compared chords: a small mark on the dot, besides the colour. */
  shared: boolean;
  /** What the tone is in the chord marked over the scale: a square frame and a badge. */
  mark?: string;
}) {
  const y = stringY(position.string);
  const label = toneLabel(display, position);
  return (
    <>
      <g
        className={`fret-dot ${position.isRoot ? "fret-dot--root" : "fret-dot--tone"}`}
        data-highlighted="true"
        data-string={position.string}
        data-fret={position.fret}
        data-role={position.role}
        data-sounding={sounding ? "true" : undefined}
        data-shared={shared ? "true" : undefined}
        data-mark={mark}
      >
        {sounding && <circle className="fret-dot__sounding" cx={x} cy={y} r={DOT_RADIUS + 5} />}
        {position.isRoot ? (
          // The root is a diamond as well as another colour, so it is found without seeing colour.
          <path className="fret-dot__body" d={diamond(x, y, DOT_RADIUS + 3)} />
        ) : (
          <circle className="fret-dot__body" cx={x} cy={y} r={DOT_RADIUS} />
        )}
        <text
          className="fret-dot__label"
          x={x}
          y={y}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {label}
        </text>
        {mark !== undefined && (
          <g className="fret-dot__mark" aria-hidden="true">
            <rect
              className="fret-dot__mark-frame"
              x={x - DOT_RADIUS - 2}
              y={y - DOT_RADIUS - 2}
              width={2 * DOT_RADIUS + 4}
              height={2 * DOT_RADIUS + 4}
              rx={2}
            />
            {display !== "none" && (
              <>
                <rect
                  className="fret-dot__mark-badge"
                  x={x + DOT_RADIUS - 2}
                  y={y - DOT_RADIUS - 3}
                  width={20}
                  height={14}
                  rx={2}
                />
                <text
                  className="fret-dot__mark-label"
                  x={x + DOT_RADIUS + 8}
                  y={y - DOT_RADIUS + 4}
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {mark}
                </text>
              </>
            )}
          </g>
        )}
        {shared && (
          <circle
            className="fret-dot__shared"
            cx={x + DOT_RADIUS - 2}
            cy={y - DOT_RADIUS + 2}
            r={4}
          />
        )}
      </g>
      {finger !== undefined && (
        <g className="fret-dot__finger" aria-hidden="true" data-finger={finger}>
          <circle cx={x + DOT_RADIUS - 2} cy={y + DOT_RADIUS - 2} r={7} />
          <text
            x={x + DOT_RADIUS - 2}
            y={y + DOT_RADIUS - 2}
            textAnchor="middle"
            dominantBaseline="central"
          >
            {finger}
          </text>
        </g>
      )}
    </>
  );
}

function NeckDiagram({
  view,
  description,
  tuning,
  left,
  display,
  sounding,
  shared,
  marks,
}: {
  view: NeckView;
  description: string;
  tuning: Tuning;
  left: boolean;
  display: ToneDisplay;
  sounding?: ReadonlySet<number>;
  shared?: ReadonlySet<number>;
  marks?: ToneMarks;
}) {
  // When the neck plays its own shape, exactly the places that sound are ringed. A sound voiced
  // for the keyboard (a comparison, a progression) matches a dot by its pitch class instead.
  const ownSound = view.positions.some((p) => sounding?.has(p.midi) === true);
  const soundingClasses = new Set([...(sounding ?? [])].map((midi) => midi % 12));
  const isSounding = (midi: number) =>
    ownSound ? sounding?.has(midi) === true : soundingClasses.has(midi % 12);
  const frets = Array.from({ length: view.frets }, (_, i) => view.firstFret + i);
  const neckEnd = NECK_START + view.frets * FRET_WIDTH;
  // A left-handed neck is the mirror image: the nut on the right, frets counting leftwards.
  const mx = (x: number) => (left ? neckEnd - x : x);
  const fretCentreX = (fret: number) =>
    mx(fret === 0 ? OPEN_X : NECK_START + (fret - view.firstFret + 0.5) * FRET_WIDTH);
  const muted = new Set(view.muted);
  const strings = tuning.strings.length;
  const BOARD_HEIGHT = boardHeight(strings);
  const FRET_NUMBER_Y = BOARD_HEIGHT + 18;
  const HEIGHT = FRET_NUMBER_Y + 6;

  return (
    <svg
      className="fretboard__svg"
      role="img"
      aria-label={description}
      viewBox={`0 0 ${neckEnd + 4} ${HEIGHT}`}
    >
      <title>{description}</title>
      <rect
        className="fretboard__board"
        x={left ? 0 : NECK_START}
        y={0}
        width={neckEnd - NECK_START}
        height={BOARD_HEIGHT}
      />

      {frets
        .filter((f) => SINGLE_INLAYS.has(f))
        .map((fret) => (
          <circle
            key={fret}
            className="fretboard__inlay"
            cx={fretCentreX(fret)}
            cy={shareY(strings, 0.5)}
            r={6}
          />
        ))}
      {frets.includes(DOUBLE_INLAY) && (
        <>
          <circle
            className="fretboard__inlay"
            cx={fretCentreX(DOUBLE_INLAY)}
            cy={shareY(strings, 0.3)}
            r={6}
          />
          <circle
            className="fretboard__inlay"
            cx={fretCentreX(DOUBLE_INLAY)}
            cy={shareY(strings, 0.7)}
            r={6}
          />
        </>
      )}

      {frets.map((fret, i) => {
        const x = mx(NECK_START + (i + 1) * FRET_WIDTH);
        return (
          <line key={fret} className="fretboard__fret" x1={x} y1={0} x2={x} y2={BOARD_HEIGHT} />
        );
      })}
      {view.firstFret === 1 ? (
        <rect
          className="fretboard__nut"
          x={mx(NECK_START) - NUT_WIDTH / 2}
          y={0}
          width={NUT_WIDTH}
          height={BOARD_HEIGHT}
        />
      ) : (
        <line
          className="fretboard__fret"
          x1={mx(NECK_START)}
          y1={0}
          x2={mx(NECK_START)}
          y2={BOARD_HEIGHT}
        />
      )}

      {tuning.strings.map((open, index) => {
        const string = index + 1;
        const y = stringY(string);
        // A short string (the banjo's fifth) begins at the fret it starts at, with a peg there (at
        // the edge when it starts past the window, so the way it is shortened still shows).
        const startsAt =
          open.firstFret === undefined
            ? 0
            : Math.max(0, Math.min(view.frets, open.firstFret - view.firstFret + 1));
        const startX = NECK_START + startsAt * FRET_WIDTH;
        return (
          <g key={string}>
            {startsAt > 0 && startsAt <= view.frets && (
              <circle className="fretboard__peg" cx={mx(startX)} cy={y} r={3.5} />
            )}
            <line
              className="fretboard__string"
              x1={mx(startX)}
              y1={y}
              x2={mx(neckEnd)}
              y2={y}
              // Lower strings are thicker.
              strokeWidth={1 + index * 0.35}
            />
            <text
              className="fretboard__string-name"
              x={mx(NAME_COLUMN / 2)}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {formatNote(open.note)}
            </text>
            {muted.has(string) && (
              <text
                className="fretboard__muted"
                data-muted={string}
                x={mx(OPEN_X)}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
              >
                ×
              </text>
            )}
          </g>
        );
      })}

      {frets.map((fret) => (
        <text
          key={fret}
          className="fretboard__fret-number"
          x={fretCentreX(fret)}
          y={FRET_NUMBER_Y}
          textAnchor="middle"
        >
          {fret}
        </text>
      ))}

      {view.fingering?.barre && (
        <rect
          className="fretboard__barre"
          data-barre-fret={view.fingering.barre.fret}
          x={fretCentreX(view.fingering.barre.fret) - DOT_RADIUS}
          y={stringY(view.fingering.barre.toString) - DOT_RADIUS}
          width={2 * DOT_RADIUS}
          height={
            stringY(view.fingering.barre.fromString) -
            stringY(view.fingering.barre.toString) +
            2 * DOT_RADIUS
          }
          rx={DOT_RADIUS}
        />
      )}

      {view.positions.map((position) => (
        <ToneDot
          display={display}
          sounding={isSounding(position.midi)}
          shared={shared?.has(position.midi % 12) === true}
          mark={marks?.labels.get(position.midi % 12)}
          key={`${position.string}-${position.fret}`}
          position={position}
          finger={view.fingering?.fingerOn.get(position.string)}
          x={fretCentreX(position.fret)}
        />
      ))}
    </svg>
  );
}

interface FretboardProps {
  /** The stretches of the neck to step through, lowest first. */
  views: readonly NeckView[];
  /** Chord shapes are described fret by fret; scale positions by their notes. */
  kind: "shape" | "position";
  /** The tones shown, each once, for the description. */
  tones: readonly HighlightTone[];
  /** What is shown, e.g. "C major" or "C major scale". */
  name: string;
  /** Legend for the marked positions: root/tonic, and the others. */
  legend: { root: string; tone: string };
  tuning: Tuning;
  /** Mirror the neck for a left-handed player. */
  left: boolean;
  /** What the marked positions say: names (the default), intervals, steps, or nothing. */
  display?: ToneDisplay;
  /** MIDI numbers that sound right now (see `useSounding`): the marked positions with these pitch classes are ringed. */
  sounding?: ReadonlySet<number>;
  /** Pitch classes (0–11) shared with another chord: the positions with these get a mark. */
  shared?: ReadonlySet<number>;
  /** A chord whose tones get a frame and a badge among the marked positions. */
  marks?: ToneMarks;
  /** The view to open on, one of `views`; the one nearest the nut when left out. */
  start?: NeckView;
  /**
   * Told the pitches of the view on show (`viewPitches`, lowest first) whenever they change, so
   * the neck's own shape can be played. Pass a stable function, such as a state setter.
   */
  onPitches?: (midis: readonly number[]) => void;
}

/** A few frets of a guitar neck at a time, with arrows to step along it. */
export function Fretboard({
  views,
  kind,
  tones,
  name,
  legend,
  tuning,
  left,
  display = "names",
  sounding,
  shared,
  marks,
  start,
  onPitches,
}: FretboardProps) {
  // Remember where on the neck the player is rather than an index, so changing
  // the chord keeps the hand in the same area.
  const [wanted, setWanted] = useState<Wanted>(
    start ? { fret: start.firstFret, key: viewKey(start) } : { fret: 1, key: "" },
  );
  const swipeFrom = useRef<{ x: number; y: number } | null>(null);
  const index = nearestIndex(views, wanted);
  const view = views[index];
  const pitches = view ? viewPitches(view).join(",") : "";
  useEffect(() => {
    onPitches?.(pitches === "" ? [] : pitches.split(",").map(Number));
  }, [pitches, onPitches]);

  if (!view) {
    return (
      <p className="fretboard__empty" role="status">
        {kind === "shape" ? t("neck.noShape") : t("neck.noPosition")}
      </p>
    );
  }

  const where = whereOnNeck(view);
  const status = t(kind === "shape" ? "neck.shape" : "neck.position", {
    number: index + 1,
    count: views.length,
  });
  const detail =
    kind === "shape"
      ? formatShape(view, tuning.strings.length)
      : display === "none"
        ? t("neck.hidden")
        : tones.map((tone) => formatNote(tone.note)).join(", ");
  const omitted = kind === "shape" ? omittedTones(view, tones) : [];
  const without = omitted.length
    ? t("neck.without", {
        tones: omitted
          .map((o) =>
            display === "none" ? roleName(o.role) : `${roleName(o.role)} (${formatNote(o.note)})`,
          )
          .join(", "),
      })
    : "";
  const fingers = view.fingering
    ? t("neck.fingers", { fingers: formatFingering(view, tuning.strings.length) })
    : "";
  const instrument = STRING_INSTRUMENTS[tuning.instrument].label;
  const inTuning =
    tuning.instrument === "guitar" && tuning.id !== "standard"
      ? t("neck.inTuning", { tuning: tuning.label })
      : "";
  const neck = left
    ? t("neck.leftInstrument", { instrument: instrument.toLowerCase() })
    : t("neck.instrument", { instrument });
  const description = `${t("neck.description", {
    neck,
    name,
    tuning: inTuning,
    status: status.toLowerCase(),
    where: where.toLowerCase(),
    detail,
  })}${fingers}${without ? `. ${without}` : ""}${marksText(marks, display === "none")}`;
  const step = (delta: number) => {
    const next = views[index + delta];
    if (next) setWanted({ fret: next.firstFret, key: viewKey(next) });
  };
  // A finger swiped sideways across the neck steps along it, like the arrows.
  const onPointerDown = (e: React.PointerEvent) => {
    swipeFrom.current = e.pointerType === "mouse" ? null : { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const from = swipeFrom.current;
    swipeFrom.current = null;
    if (from) step(swipeStep(e.clientX - from.x, e.clientY - from.y, left));
  };

  return (
    <figure className="fretboard">
      <div className="fretboard__nav">
        <button
          type="button"
          className="fretboard__arrow"
          aria-label={t(kind === "shape" ? "neck.previousShape" : "neck.previousPosition")}
          disabled={index === 0}
          onClick={() => step(-1)}
        >
          ←
        </button>
        <p className="fretboard__status" aria-live="polite">
          <span className="fretboard__status-count">{status}</span>
          <span className="fretboard__status-where">{where}</span>
        </p>
        <button
          type="button"
          className="fretboard__arrow"
          aria-label={t(kind === "shape" ? "neck.nextShape" : "neck.nextPosition")}
          disabled={index === views.length - 1}
          onClick={() => step(1)}
        >
          →
        </button>
      </div>
      <div
        className="fretboard__swipe"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipeFrom.current = null)}
      >
        <NeckDiagram
          view={view}
          description={description}
          tuning={tuning}
          left={left}
          display={display}
          sounding={sounding}
          shared={shared}
          marks={marks}
        />
      </div>
      {without && <p className="fretboard__omitted">{without}</p>}
      <ToneLegend
        {...legend}
        shared={shared !== undefined && shared.size > 0}
        over={marks && marks.labels.size > 0 ? marks.chord : undefined}
      />
    </figure>
  );
}
