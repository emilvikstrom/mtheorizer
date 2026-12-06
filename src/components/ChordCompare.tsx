import { useMemo } from "react";
import { audioSupported } from "../audio/playback";
import type { ChordVs, ChordVsScale } from "../route";
import type { ToneDisplay } from "../toneLabels";
import {
  type Chord,
  type ChordSpec,
  type NeckView,
  type Note,
  type ScaleId,
  type SpelledScale,
  type Tuning,
  SCALE_GROUPS,
  SCALES,
  chordFromSpec,
  chordHighlights,
  chordOnKeyboard,
  chordShapes,
  compareChordWithScale,
  compareChords,
  formatCommonTone,
  formatNote,
  matchingShapes,
  nearestQuality,
  openStringMidi,
  pitchClass,
  preferredRootSpelling,
  scaleHighlights,
  scaleLabel,
  scaleOnKeyboard,
  scaleOnPitchClass,
  scalePositions,
  scalesForChord,
  spellScale,
} from "../theory";
import { ChordSymbolField } from "./ChordSymbolField";
import { Fretboard } from "./Fretboard";
import { Piano } from "./Piano";
import { ProgressionStaff } from "./Staff";
import { usePlayChain } from "./usePlayChain";
import { useSounding } from "../audio/sounding";

interface ChordCompareProps {
  /** The chord that is open. */
  root: Note;
  spec: ChordSpec;
  inversion: number;
  /** The chord compared with it, or undefined while nothing is compared. */
  vs: ChordVs | undefined;
  onChange: (vs: ChordVs | undefined) => void;
  display: ToneDisplay;
  /** A string instrument to show the chords on instead of the keyboard (the piano when absent). */
  neck?: { tuning: Tuning; left: boolean };
}

const LEGEND = { root: "Root", tone: "Chord tone" };

/** The `sounding` prop, or nothing. */
const lit = (sounding: ReadonlySet<number> | undefined) => (sounding ? { sounding } : {});

/** The chord a fifth up (C → G), the starting point when a comparison is opened. */
function startingChord(root: Note, spec: ChordSpec): ChordVs {
  return {
    root: preferredRootSpelling((pitchClass(root) + 7) % 12, nearestQuality(spec)),
    spec,
  };
}

function ToneList({
  chord,
  shared,
  label,
}: {
  chord: Chord;
  shared: ReadonlySet<number>;
  label: string;
}) {
  return (
    <li className="compare__chord">
      <span className="compare__name">{label}</span>
      <ul className="compare__tones" aria-label={`Tones of ${chord.name}`}>
        {chord.tones.map((tone) => {
          const common = shared.has(pitchClass(tone.note));
          return (
            <li
              key={tone.role}
              className={`compare__tone${common ? " compare__tone--common" : ""}`}
              data-common={common ? "true" : undefined}
            >
              {formatNote(tone.note)}
              {common && <span className="compare__mark"> (common)</span>}
            </li>
          );
        })}
      </ul>
    </li>
  );
}

const shapesOf = (chord: Chord, tuning: Tuning) =>
  chordShapes(chordHighlights(chord), tuning.strings, {
    rootInBass: tuning.rootInBass,
    openChordMaxFret: tuning.openChordMaxFret,
  });

/**
 * Both chords on the neck, with their common tones marked. Each opens on the shape that keeps
 * the most fingers in place from the other's (`matchingShapes`), and stepping along one neck
 * leaves the other where it is.
 */
function NecksOf({
  first,
  second,
  shared,
  neck,
  display,
  sounding,
}: {
  first: Chord;
  second: Chord;
  shared: ReadonlySet<number>;
  neck: { tuning: Tuning; left: boolean };
  display: ToneDisplay;
  /** What sounds on each neck: only the chord being played lights up. */
  sounding: readonly [ReadonlySet<number> | undefined, ReadonlySet<number> | undefined];
}) {
  const { tuning } = neck;
  const firstShapes = useMemo(() => shapesOf(first, tuning), [first, tuning]);
  const secondShapes = useMemo(() => shapesOf(second, tuning), [second, tuning]);
  const pair = matchingShapes(firstShapes, secondShapes);
  // A new pair of chords opens on their new matching shapes.
  const key = `${first.name}|${second.name}|${tuning.strings.map(openStringMidi).join(",")}`;
  const one = (
    chord: Chord,
    shapes: readonly NeckView[],
    start: NeckView | undefined,
    lit: ReadonlySet<number> | undefined,
  ) => (
    <Fretboard
      key={`${chord === first ? "first" : "second"}|${key}`}
      views={shapes}
      kind="shape"
      tones={chordHighlights(chord)}
      name={chord.name}
      legend={LEGEND}
      tuning={tuning}
      left={neck.left}
      display={display}
      shared={shared}
      {...(start ? { start } : {})}
      {...(lit ? { sounding: lit } : {})}
    />
  );
  return (
    <>
      {one(first, firstShapes, pair?.[0], sounding[0])}
      {one(second, secondShapes, pair?.[1], sounding[1])}
    </>
  );
}

/**
 * Compare the open chord with a second one: which tones they share (matched on the key they
 * press, so E♭ and D♯ count as the same, and said so), as a list and as dots on two keyboards.
 */
export function ChordCompare({
  root,
  spec,
  inversion,
  vs,
  onChange,
  display,
  neck,
}: ChordCompareProps) {
  if (!vs) {
    return (
      <section className="compare" aria-labelledby="compare-title">
        <h3 id="compare-title" className="compare__title">
          Compare chords
        </h3>
        <div className="compare__actions">
          <button
            type="button"
            className="play__button"
            onClick={() => onChange(startingChord(root, spec))}
          >
            Compare with another chord
          </button>
        </div>
      </section>
    );
  }

  return (
    <Comparison
      root={root}
      spec={spec}
      inversion={inversion}
      vs={vs}
      onChange={onChange}
      display={display}
      {...(neck ? { neck } : {})}
    />
  );
}

/** The comparison itself, once a second chord is chosen. */
function Comparison({
  root,
  spec,
  inversion,
  vs,
  onChange,
  display,
  neck,
}: ChordCompareProps & { vs: ChordVs }) {
  const sounding = useSounding();
  const first = chordFromSpec(root, spec);
  const second = chordFromSpec(vs.root, vs.spec);
  const { common, sharedPitchClasses } = compareChords(first, second);
  const firstKeys = chordOnKeyboard(first, 4, inversion);
  const secondKeys = chordOnKeyboard(second, 4);
  // Only the chord that sounds lights up, even where the two share a key.
  const chain = usePlayChain([firstKeys.map((k) => k.midi), secondKeys.map((k) => k.midi)]);
  const litFor = (i: number) => (chain.index === i ? sounding : undefined);
  const spelledDifferently = common.filter((tone) => !tone.sameSpelling);

  return (
    <section className="compare" aria-labelledby="compare-title">
      <h3 id="compare-title" className="compare__title">
        Compare chords
      </h3>
      <ChordSymbolField
        label="Compare with"
        root={vs.root}
        spec={vs.spec}
        inversion={0}
        onJump={(newRoot, newSpec) => onChange({ root: newRoot, spec: newSpec })}
      />
      <p className="compare__summary" aria-live="polite">
        {common.length === 0 ? (
          <>
            {first.symbol} and {second.symbol} have no tone in common.
          </>
        ) : (
          <>
            {first.symbol} and {second.symbol} share{" "}
            <strong>{common.map(formatCommonTone).join(", ")}</strong>
            {common.length === 1 ? " (1 tone)" : ` (${common.length} tones)`}.
          </>
        )}
        {spelledDifferently.length > 0 && (
          <>
            {" "}
            {spelledDifferently
              .map((tone) => formatCommonTone(tone).replace(" / ", " and "))
              .join("; ")}{" "}
            {spelledDifferently.length === 1 ? "is" : "are"} spelled differently but{" "}
            {spelledDifferently.length === 1 ? "is" : "are"} the same key.
          </>
        )}
      </p>
      <ul className="compare__list">
        <ToneList chord={first} shared={sharedPitchClasses} label={first.symbol} />
        <ToneList chord={second} shared={sharedPitchClasses} label={second.symbol} />
      </ul>
      {neck ? (
        <NecksOf
          first={first}
          second={second}
          shared={sharedPitchClasses}
          neck={neck}
          display={display}
          sounding={[litFor(0), litFor(1)]}
        />
      ) : (
        <>
          <Piano
            tones={firstKeys}
            name={first.name}
            legend={LEGEND}
            display={display}
            shared={sharedPitchClasses}
            {...lit(litFor(0))}
          />
          <Piano
            tones={secondKeys}
            name={second.name}
            legend={LEGEND}
            display={display}
            shared={sharedPitchClasses}
            {...lit(litFor(1))}
          />
        </>
      )}
      {display !== "none" && (
        <ProgressionStaff
          bars={[
            { symbol: first.symbol, tones: firstKeys },
            { symbol: second.symbol, tones: secondKeys },
          ]}
          signature={[]}
          name={`${first.symbol} then ${second.symbol}`}
        />
      )}
      <div className="compare__actions">
        {audioSupported() && (
          <button
            type="button"
            className="play__button"
            aria-label={`Play ${first.symbol} then ${second.symbol}`}
            onClick={chain.play}
          >
            ▶ Play {first.symbol} then {second.symbol}
          </button>
        )}
        <button type="button" className="play__button" onClick={() => onChange(undefined)}>
          Stop comparing
        </button>
      </div>
    </section>
  );
}

const SCALE_LEGEND = { root: "Tonic", tone: "Scale tone" };

/** The scale's positions on the neck, with the chord's tones marked as common tones. */
function ScaleNeck({
  scale,
  neck,
  shared,
}: {
  scale: SpelledScale;
  neck: { tuning: Tuning; left: boolean };
  shared: ReadonlySet<number>;
}) {
  const tones = useMemo(() => scaleHighlights(scale), [scale]);
  const views = useMemo(() => scalePositions(tones, neck.tuning.strings), [tones, neck.tuning]);
  return (
    <Fretboard
      views={views}
      kind="position"
      tones={tones}
      name={scale.name}
      legend={SCALE_LEGEND}
      tuning={neck.tuning}
      left={neck.left}
      display="names"
      shared={shared}
    />
  );
}
const TONICS = Array.from({ length: 12 }, (_, pc) => pc);

/** Starting scale: the first one listed for the chord, on the chord's own root. */
function startingScale(chord: Chord): ChordVsScale {
  const scaleId = scalesForChord(chord)[0] ?? "major";
  return { tonic: scaleOnPitchClass(pitchClass(chord.root), scaleId).tonic, scaleId };
}

interface ChordScaleCompareProps {
  chord: Chord;
  /** The scale the chord is held against, or undefined while there is none. */
  value: ChordVsScale | undefined;
  onChange: (value: ChordVsScale | undefined) => void;
  /** A string instrument to show the scale on instead of the keyboard (the piano when absent). */
  neck?: { tuning: Tuning; left: boolean };
}

/**
 * Hold the open chord against a scale: which of the chord's tones the scale has, as a sentence,
 * a list marked in words, and the scale on a keyboard or the neck with the chord's tones marked.
 */
export function ChordScaleCompare({ chord, value, onChange, neck }: ChordScaleCompareProps) {
  if (!value) {
    return (
      <section className="compare" aria-labelledby="compare-scale-title">
        <h3 id="compare-scale-title" className="compare__title">
          Compare with a scale
        </h3>
        <div className="compare__actions">
          <button
            type="button"
            className="play__button"
            onClick={() => onChange(startingScale(chord))}
          >
            Compare with a scale
          </button>
        </div>
      </section>
    );
  }

  const scale = spellScale(value.tonic, value.scaleId);
  const pc = pitchClass(value.tonic);
  // A tonic or scale picked from the lists is spelled the usual way for that scale.
  const pick = (tonicPc: number, scaleId: ScaleId) =>
    onChange({ tonic: scaleOnPitchClass(tonicPc, scaleId).tonic, scaleId });
  const result = compareChordWithScale(chord, scale);
  const keys = scaleOnKeyboard(scale, 4);
  const outside = result.outside.map((t) => formatNote(t.tone.note));
  const optionalOutside = result.outside.every((t) => t.tone.optional);
  return (
    <section className="compare" aria-labelledby="compare-scale-title">
      <h3 id="compare-scale-title" className="compare__title">
        Compare with a scale
      </h3>
      <div className="compare__scale-pick">
        <label className="compare__field">
          <span>Scale tonic</span>
          <select
            className="pivots__select"
            value={pc}
            onChange={(e) => pick(Number(e.target.value), value.scaleId)}
          >
            {TONICS.map((tonicPc) => (
              <option key={tonicPc} value={tonicPc}>
                {tonicPc === pc
                  ? formatNote(value.tonic)
                  : formatNote(scaleOnPitchClass(tonicPc, value.scaleId).tonic)}
              </option>
            ))}
          </select>
        </label>
        <label className="compare__field">
          <span>Scale</span>
          <select
            className="pivots__select"
            value={value.scaleId}
            onChange={(e) => pick(pc, e.target.value as ScaleId)}
          >
            {SCALE_GROUPS.map((group) => (
              <optgroup key={group.id} label={group.name}>
                {group.scales.map((id) => (
                  <option key={id} value={id}>
                    {scaleLabel(SCALES[id])}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>
      <p className="compare__summary" aria-live="polite">
        {result.outside.length === 0 ? (
          <>
            All {result.tones.length} tones of {chord.symbol} are in {scale.name}.
          </>
        ) : (
          <>
            {result.inside.length} of {result.tones.length} tones of {chord.symbol} are in{" "}
            {scale.name}; <strong>{outside.join(", ")}</strong>{" "}
            {result.outside.length === 1 ? "is" : "are"} not.
            {result.fits &&
              optionalOutside &&
              " The chord still fits, since that tone is optional."}
          </>
        )}
      </p>
      <ul className="compare__list">
        <li className="compare__chord">
          <span className="compare__name">{chord.symbol}</span>
          <ul className="compare__tones" aria-label={`Tones of ${chord.name} against the scale`}>
            {result.tones.map(({ tone, inScale, scaleNote, sameSpelling }) => (
              <li
                key={tone.role}
                className={`compare__tone${inScale ? " compare__tone--common" : ""}`}
                data-in-scale={inScale ? "true" : "false"}
              >
                {formatNote(tone.note)}
                <span className="compare__mark">
                  {inScale
                    ? sameSpelling || !scaleNote
                      ? " (in scale)"
                      : ` (in scale, as ${formatNote(scaleNote)})`
                    : " (not in scale)"}
                </span>
              </li>
            ))}
          </ul>
        </li>
      </ul>
      {neck ? (
        <ScaleNeck key={scale.name} scale={scale} neck={neck} shared={result.sharedPitchClasses} />
      ) : (
        <Piano
          tones={keys}
          name={scale.name}
          legend={SCALE_LEGEND}
          display="names"
          shared={result.sharedPitchClasses}
        />
      )}
      <div className="compare__actions">
        <button type="button" className="play__button" onClick={() => onChange(undefined)}>
          Stop comparing with a scale
        </button>
      </div>
    </section>
  );
}
