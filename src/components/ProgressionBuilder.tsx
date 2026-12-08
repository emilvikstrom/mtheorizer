import { useEffect, useRef, useState } from "react";
import { audioSupported, stopPlayback } from "../audio/playback";
import {
  type BuilderChord,
  type BuilderSize,
  type ChordQualityId,
  MAX_BUILDER_CHORDS,
  NEXT_REASONS,
  type Key,
  type Note,
  type ProgressionChord,
  TONALITY_DESCRIPTIONS,
  type Tonality,
  addBuilderChord,
  borrowedDegrees,
  builderChord,
  builderChords,
  builderIdeas,
  builderSourceText,
  characteristic,
  chordOnKeyboard,
  describeVoiceLeading,
  dominantKey,
  fitBuilderChords,
  formatKey,
  keyEquals,
  keysAt,
  pivotChords,
  pivotSevenths,
  tonalityKey,
  formatBuilderChords,
  formatNote,
  formatTonality,
  leadingToneChord,
  moveBuilderChord,
  parallelTonality,
  removeBuilderChord,
  secondaryTargets,
  retune,
  tonality,
  tonalityName,
  tonalityNotes,
  tonalityScale,
  insideTonality,
  isPentatonicTonality,
  parentTonality,
  tonalitySevenths,
  tonalityTriads,
  nashvilleNumber,
  voiceProgression,
} from "../theory";
import { useChordLabels } from "../route";
import { ChordLabelPicker } from "./ChordLabelPicker";
import { OptionPicker } from "./OptionPicker";
import { SmoothVoicing } from "./SmoothVoicing";
import { ProgressionNotation } from "./Staff";
import { SoundSettings } from "./SoundSettings";
import { TonalityPicker, TonicPicker } from "./TonalityPicker";
import { VoiceLeadingPiano } from "./VoiceLeadingPiano";
import { usePlayChain } from "./usePlayChain";

interface ProgressionBuilderProps {
  value: Tonality;
  steps: readonly BuilderChord[];
  onChange: (tonality: Tonality, steps: readonly BuilderChord[]) => void;
  /** Open a chord of the progression in the chord view. */
  onOpenChord: (root: Note, quality: ChordQualityId) => void;
  /** Go back to the ready-made progressions. */
  onBack: () => void;
}

const LEADING_KINDS: readonly { value: "full" | "half"; label: string }[] = [
  { value: "full", label: "Diminished °7" },
  { value: "half", label: "Half-diminished ø7" },
];

const SIZES: readonly { value: BuilderSize; label: string }[] = [
  { value: "triad", label: "Triads" },
  { value: "seventh", label: "Sevenths" },
];

/**
 * Builds a progression from a tonality's own chords: pick a major or minor key or a mode, add its
 * chords, then move or remove them. The chords that carry the mode's colour are marked, and a row
 * of suggestions offers chords that follow well after the last one. Chords borrowed from the
 * parallel key, secondary dominants and secondary leading-tone chords (°7 or, before a major
 * chord, ø7) can be added too, and "Smooth voicing" plays the chords in the inversions that move
 * the least.
 */
export function ProgressionBuilder({
  value,
  steps,
  onChange,
  onOpenChord,
  onBack,
}: ProgressionBuilderProps) {
  const [size, setSize] = useState<BuilderSize>("triad");
  const [leadingKind, setLeadingKind] = useState<"full" | "half">("full");
  const [loop, setLoop] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [smooth, setSmooth] = useState(false);
  const loopRef = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const chords = builderChords(value, steps);
  const palette = size === "seventh" ? tonalitySevenths(value) : tonalityTriads(value);
  const colour = characteristic(value.scale);
  const full = steps.length >= MAX_BUILDER_CHORDS;
  const name = formatTonality(value);
  const ideas = builderIdeas(value, steps.at(-1));
  const parallel = parallelTonality(value);
  const homeKey = tonalityKey(value);
  const borrowable = parallel
    ? (size === "seventh" ? tonalitySevenths(parallel) : tonalityTriads(parallel)).filter((c) =>
        borrowedDegrees(value).includes(c.degree),
      )
    : [];
  const dominants = secondaryTargets(value).map((degree) => ({
    degree,
    ...builderChord(value, { degree, size: "seventh", from: "secondary" }),
  }));
  const leadingTones = secondaryTargets(value).map((degree) => {
    const item = leadingToneChord(value, degree, leadingKind === "half");
    return { item, ...builderChord(value, item) };
  });
  const voiced = smooth ? voiceProgression(chords.map(({ chord }) => chord)) : undefined;
  const labels = useChordLabels();
  /** The chord's name, or its Nashville number when those are chosen. */
  const shown = (c: {
    readonly roman: string;
    readonly symbol: string;
    readonly quality: ChordQualityId;
    readonly notes: readonly Note[];
  }) => {
    const root = c.notes[0];
    return labels === "nashville" && root
      ? nashvilleNumber(value.tonic, root, c.quality, c.roman)
      : c.symbol;
  };
  const shownStep = ({ step, chord }: ProgressionChord) =>
    labels === "nashville"
      ? nashvilleNumber(value.tonic, chord.root, step.quality, step.roman)
      : chord.symbol;

  const chain = usePlayChain(
    voiced
      ? voiced.voicings.map((tones) => tones.map((t) => t.midi))
      : chords.map(({ chord }) => chordOnKeyboard(chord).map((t) => t.midi)),
  );

  const halt = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    stopPlayback();
    setPlaying(false);
  };

  // Stop when the page is left, and when the progression changes under the sound.
  useEffect(() => halt, []);
  useEffect(() => {
    if (timer.current !== undefined) halt();
  }, [value, steps, smooth]);

  const run = () => {
    const seconds = chain.play();
    setPlaying(true);
    // The tempo setting scales the plan, so the pause before the next round is the length played.
    timer.current = setTimeout(
      () => {
        if (loopRef.current) run();
        else halt();
      },
      Math.max(seconds, 0.5) * 1000,
    );
  };

  const toggleLoop = () => {
    loopRef.current = !loop;
    setLoop(!loop);
  };

  const change = (next: readonly BuilderChord[]) => onChange(value, next);
  const add = (degree: number, from?: BuilderChord["from"]) =>
    change(
      addBuilderChord(steps, {
        degree,
        size: from === "secondary" ? "seventh" : size,
        ...(from ? { from } : {}),
      }),
    );

  return (
    <div className="builder">
      <div className="progression__pickers">
        <TonalityPicker
          name="builder-tonality"
          value={value.scale}
          onChange={(id) => {
            if (!id) return;
            const next = retune(value, id);
            onChange(next, fitBuilderChords(next, steps));
          }}
        />
        <TonicPicker
          name="builder-spelling"
          value={value}
          onChange={(tonic) => onChange(tonality(tonic, value.scale), steps)}
        />
        <ChordLabelPicker name="builder-labels" value={labels} />
      </div>

      <section className="progression__result" aria-labelledby="builder-name">
        <header>
          <p className="key-details__eyebrow">Your progression</p>
          <h2 id="builder-name" className="key-details__name" aria-live="polite">
            {steps.length === 0
              ? `Build a progression in ${name}`
              : chords.map(({ step }) => step.roman).join("–")}
          </h2>
          <p className="progression__scale">
            {name} scale: {tonalityNotes(value).map(formatNote).join(" ")}
          </p>
          {isPentatonicTonality(value.scale) && (
            <p className="progression__scale">
              The {tonalityName(value.scale)} scale has too few notes to build a chord on every
              step, so the chords come from {formatTonality(parentTonality(value))}. Those marked
              “in scale” use only the scale's notes; the others add{" "}
              {tonalityScale(value)
                .filter((n) => !insideTonality(value, [n]))
                .map(formatNote)
                .join(" and ")}
              .
            </p>
          )}
          <p className="progression__description">
            {TONALITY_DESCRIPTIONS[value.scale]}
            {colour.labels.length > 0 &&
              ` Its colour against ${colour.reference === "major" ? "major" : "natural minor"}: ${colour.labels.join(", ")}.`}
          </p>
        </header>

        <fieldset className="builder__palette">
          <legend className="picker__legend">Add a chord from {name}</legend>
          <OptionPicker
            legend="Chord size"
            name="builder-size"
            options={SIZES}
            value={size}
            onChange={setSize}
          />
          <ul className="builder__choices">
            {palette.map((choice) => {
              const coloured = colour.chordDegrees.includes(choice.degree);
              const inScale =
                isPentatonicTonality(value.scale) && insideTonality(value, choice.notes);
              return (
                <li key={choice.degree}>
                  <button
                    type="button"
                    className={`triad${coloured ? " triad--colour" : ""}`}
                    disabled={full}
                    aria-label={`${choice.roman} ${shown(choice)}${coloured ? " colour" : inScale ? " in scale" : ""}: add ${choice.symbol}${coloured ? `, holds the ${tonalityName(value.scale)} colour` : ""}${inScale ? ", in scale" : ""}`}
                    onClick={() => add(choice.degree)}
                  >
                    <span className="triad__roman">{choice.roman}</span>{" "}
                    <span className="triad__symbol">{shown(choice)}</span>{" "}
                    <span className="triad__function" aria-hidden="true">
                      {coloured ? "colour" : inScale ? "in scale" : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {borrowable.length > 0 && parallel && (
            <>
              <h3 className="builder__group">Borrowed from {formatTonality(parallel)}</h3>
              <ul
                className="builder__choices"
                aria-label={`Borrowed from ${formatTonality(parallel)}`}
              >
                {borrowable.map((choice) => (
                  <li key={choice.degree}>
                    <button
                      type="button"
                      className="triad triad--borrowed"
                      disabled={full}
                      aria-label={`${choice.roman} ${shown(choice)} borrowed: add ${choice.symbol}, borrowed from ${formatTonality(parallel)}`}
                      onClick={() => add(choice.degree, "borrowed")}
                    >
                      <span className="triad__roman">{choice.roman}</span>{" "}
                      <span className="triad__symbol">{shown(choice)}</span>{" "}
                      <span className="triad__function" aria-hidden="true">
                        borrowed
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {dominants.length > 0 && (
            <>
              <h3 className="builder__group">Secondary dominants</h3>
              <ul className="builder__choices" aria-label="Secondary dominants">
                {dominants.map(({ degree, step, chord }) => {
                  const label = shownStep({ step, chord });
                  const target = tonalityTriads(value)[degree - 1]?.symbol ?? "";
                  return (
                    <li key={degree}>
                      <button
                        type="button"
                        className="triad triad--secondary"
                        disabled={full}
                        aria-label={`${step.roman} ${label} → ${target}: add ${chord.symbol}, resolves to ${target}`}
                        onClick={() => add(degree, "secondary")}
                      >
                        <span className="triad__roman">{step.roman}</span>{" "}
                        <span className="triad__symbol">{label}</span>{" "}
                        <span className="triad__function" aria-hidden="true">
                          → {target}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {leadingTones.length > 0 && (
            <>
              <h3 className="builder__group">Secondary leading-tone chords</h3>
              <OptionPicker
                legend="Leading-tone chord type"
                name="builder-leading"
                options={LEADING_KINDS}
                value={leadingKind}
                onChange={setLeadingKind}
              />
              <ul className="builder__choices" aria-label="Secondary leading-tone chords">
                {leadingTones.map(({ item, step, chord }) => {
                  const label = shownStep({ step, chord });
                  const target = tonalityTriads(value)[item.degree - 1]?.symbol ?? "";
                  return (
                    <li key={item.degree}>
                      <button
                        type="button"
                        className="triad triad--leading"
                        disabled={full}
                        aria-label={`${step.roman} ${label} → ${target}: add ${chord.symbol}, leads up a half step to ${target}`}
                        onClick={() => change(addBuilderChord(steps, item))}
                      >
                        <span className="triad__roman">{step.roman}</span>{" "}
                        <span className="triad__symbol">{label}</span>{" "}
                        <span className="triad__function" aria-hidden="true">
                          → {target}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {leadingKind === "half" && (
                <p className="builder__hint">
                  Half-diminished before the major chords; the minor ones keep °7.
                </p>
              )}
            </>
          )}
          {homeKey && (
            <PivotPalette
              key={formatKey(homeKey)}
              home={homeKey}
              size={size}
              disabled={full}
              onAdd={(degree) => add(degree)}
            />
          )}
          {colour.chordDegrees.length > 0 && (
            <p className="builder__hint">
              Chords marked “colour” hold {colour.labels.join(" or ")}, the note that sets{" "}
              {tonalityName(value.scale)} apart. Use them to make the tonality heard.
            </p>
          )}
          {full && (
            <p className="builder__hint">The progression is full ({MAX_BUILDER_CHORDS} chords).</p>
          )}
        </fieldset>

        {!full && (
          <section className="builder__ideas" aria-labelledby="builder-ideas">
            <h3 id="builder-ideas" className="cadences__title">
              {steps.length === 0
                ? "Where to start"
                : `What could come after ${chords.at(-1)?.chord.symbol ?? ""}?`}
            </h3>
            <ul className="builder__idea-list">
              {ideas.map((idea) => {
                const chord = palette[idea.degree - 1];
                if (!chord) return null;
                return (
                  <li key={idea.degree} className="builder__idea">
                    <button
                      type="button"
                      className="triad"
                      aria-label={`${chord.roman} ${shown(chord)}: add ${chord.symbol} next`}
                      onClick={() => add(idea.degree)}
                    >
                      <span className="triad__roman">{chord.roman}</span>{" "}
                      <span className="triad__symbol">{shown(chord)}</span>
                    </button>
                    <span className="builder__idea-reason">{NEXT_REASONS[idea.reason]}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {steps.length === 0 ? (
          <p className="builder__hint">No chords yet. Add some from {name} above.</p>
        ) : (
          <ol className="builder__list" aria-label="Chords of your progression">
            {steps.map((item, i) => {
              const built = builderChord(value, item);
              const { step, chord } = built;
              const label = `${chord.symbol}, chord ${i + 1} of ${steps.length}`;
              const source = builderSourceText(value, item);
              return (
                <li key={`${i}-${formatBuilderChords([item])}`} className="builder__item">
                  <span className="builder__number" aria-hidden="true">
                    {i + 1}
                  </span>
                  <button
                    type="button"
                    className={`triad builder__chord${item.from ? ` triad--${item.from}` : ""}`}
                    aria-label={`${step.roman} ${shownStep(built)}: open ${chord.symbol} in Chords`}
                    onClick={() => onOpenChord(chord.root, step.quality)}
                  >
                    <span className="triad__roman">{step.roman}</span>{" "}
                    <span className="triad__symbol">{shownStep(built)}</span>
                  </button>
                  <span className="builder__tones">
                    {chord.tones.map((t) => formatNote(t.note)).join(" ")}
                    {source && <span className="builder__source"> · {source}</span>}
                  </span>
                  <span className="builder__actions">
                    <button
                      type="button"
                      className="play__button"
                      aria-label={`Move ${label} earlier`}
                      disabled={i === 0}
                      onClick={() => change(moveBuilderChord(steps, i, -1))}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="play__button"
                      aria-label={`Move ${label} later`}
                      disabled={i === steps.length - 1}
                      onClick={() => change(moveBuilderChord(steps, i, 1))}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="play__button"
                      aria-label={`Remove ${label}`}
                      onClick={() => change(removeBuilderChord(steps, i))}
                    >
                      Remove
                    </button>
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        {steps.length > 0 && (
          <ProgressionNotation
            chords={chords}
            tonality={value}
            voiced={voiced}
            name={`${chords.map(({ step }) => step.roman).join("–")} in ${name}`}
          />
        )}

        {steps.length > 1 && (
          <SmoothVoicing
            names={chords.map(({ chord }) => chord.symbol)}
            smooth={smooth}
            onToggle={() => setSmooth((on) => !on)}
            voiced={voiced}
            playing={chain.index}
          />
        )}

        {chords.length > 1 && <TwoChords chords={chords} />}

        <div className="builder__footer">
          {steps.length > 0 && (
            <button type="button" className="play__button" onClick={() => change([])}>
              Clear all
            </button>
          )}
          <button type="button" className="play__button" onClick={onBack}>
            Ready-made progressions
          </button>
        </div>

        {audioSupported() && steps.length > 0 && (
          <div className="play play--dock" role="group" aria-label="Listen">
            <button
              type="button"
              className="play__button"
              aria-label={
                playing
                  ? "Stop: your progression"
                  : `Play progression: yours, in ${name}${smooth ? " with smooth voicing" : ""}`
              }
              onClick={playing ? halt : run}
            >
              {playing ? "■ Stop" : "▶ Play progression"}
            </button>
            <button type="button" className="play__button" aria-pressed={loop} onClick={toggleLoop}>
              Loop
            </button>
            <SoundSettings />
          </div>
        )}
      </section>
    </div>
  );
}

/** Every key of the circle, in both modes and all spellings. */
const ALL_KEYS: readonly Key[] = (["major", "minor"] as const).flatMap((mode) =>
  Array.from({ length: 12 }, (_, position) => keysAt(position, mode)).flat(),
);

/** The chords the key shares with another one: a way out of the key, as a chord to add. */
function PivotPalette({
  home,
  size,
  disabled,
  onAdd,
}: {
  home: Key;
  size: BuilderSize;
  disabled: boolean;
  onAdd: (degree: number) => void;
}) {
  const [target, setTarget] = useState<Key>(() => dominantKey(home));
  const to = formatKey(target);
  const shared =
    size === "seventh"
      ? pivotSevenths(home, target).map((p) => ({ chord: p.seventh, roman: p.inTarget.roman }))
      : pivotChords(home, target).map((p) => ({ chord: p.triad, roman: p.inTarget.roman }));
  const noun = size === "seventh" ? "seventh chords" : "triads";
  return (
    <>
      <h3 className="builder__group">Pivot chords</h3>
      <label className="pivots__pick">
        <span className="related__label">Shared with</span>
        <select
          className="pivots__select"
          value={to}
          onChange={(event) => {
            const next = ALL_KEYS.find((k) => formatKey(k) === event.target.value);
            if (next) setTarget(next);
          }}
        >
          {ALL_KEYS.filter((k) => !keyEquals(k, home)).map((k) => (
            <option key={formatKey(k)} value={formatKey(k)}>
              {formatKey(k)}
            </option>
          ))}
        </select>
      </label>
      {shared.length === 0 ? (
        <p className="builder__hint">
          {formatKey(home)} and {to} have no {noun} in common.
        </p>
      ) : (
        <ul className="builder__choices" aria-label={`Pivot chords shared with ${to}`}>
          {shared.map(({ chord, roman }) => (
            <li key={chord.degree}>
              <button
                type="button"
                className="triad"
                disabled={disabled}
                aria-label={`${chord.roman} → ${roman} ${chord.symbol}: add ${chord.symbol}, also ${roman} in ${to}`}
                onClick={() => onAdd(chord.degree)}
              >
                <span className="triad__roman">
                  {chord.roman} → {roman}
                </span>{" "}
                <span className="triad__symbol">{chord.symbol}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** The voice leading between any two chords of the progression, next to each other or not. */
function TwoChords({ chords }: { chords: readonly ProgressionChord[] }) {
  const [picked, setPicked] = useState<readonly [number, number]>([0, 1]);
  const last = chords.length - 1;
  const from = Math.min(picked[0], last);
  const to = Math.min(picked[1], last);
  const a = chords[from]?.chord;
  const b = chords[to]?.chord;
  const leading = a && b ? voiceProgression([a, b]).transitions[0] : undefined;
  const picker = (label: string, value: number, onPick: (index: number) => void) => (
    <label className="two-chords__pick">
      <span className="related__label">{label}</span>
      <select
        className="pivots__select"
        value={value}
        onChange={(event) => onPick(Number(event.target.value))}
      >
        {chords.map(({ chord, step }, i) => (
          <option key={i} value={i}>
            {i + 1}. {chord.symbol} ({step.roman})
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <details className="two-chords">
      <summary>Voice leading between two chords</summary>
      <div className="two-chords__pickers">
        {picker("From", from, (i) => setPicked([i, to]))}
        {picker("To", to, (i) => setPicked([from, i]))}
      </div>
      {a && b && leading && (
        <>
          <p className="voice-leading__text">{describeVoiceLeading(leading)}</p>
          <VoiceLeadingPiano leading={leading} names={[a.symbol, b.symbol]} />
        </>
      )}
    </details>
  );
}
