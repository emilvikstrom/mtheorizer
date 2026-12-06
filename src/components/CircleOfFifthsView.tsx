import { useEffect, useState } from "react";
import {
  audioSupported,
  planProgression,
  playNotes,
  progressionVoices,
  stopPlayback,
} from "../audio/playback";
import {
  type BuilderChord,
  type ChordQualityId,
  type ChordSize,
  type Key,
  type NegativeAxis,
  type Note,
  camelotCode,
  chordOnKeyboard,
  compatibleKeys,
  fifthsFall,
  formatKey,
  formatNote,
  borrowedChords,
  MODE_NAMES,
  type ModeId,
  keyEquals,
  modeParent,
  modesOfKey,
  modesOfMode,
  parallelKey,
  secondaryDominants,
} from "../theory";

import { CamelotJump } from "./CamelotJump";
import {
  CircleOfFifths,
  type ClickAction,
  type ModeChoice,
  type RingCount,
} from "./CircleOfFifths";
import { FifthCircleComma } from "./FifthCircleComma";
import { KeyDetails, type KeyTopic } from "./KeyDetails";
import { ModeDetails } from "./ModeDetails";
import { ModeMap } from "./ModeMap";
import { SymmetryCircle } from "./SymmetryCircle";

/** "F lydian (IV), C ionian (I) …": the modes in the key's sector on the circle of modes. */
const modeColumnText = (
  column: readonly { mode: ModeId; tonic: Note; chord: { roman: string } }[],
) =>
  column
    .map(({ mode, tonic, chord }) => `${formatNote(tonic)} ${MODE_NAMES[mode]} (${chord.roman})`)
    .join(", ");

const dominantArrowNames = (k: Key) =>
  secondaryDominants(k)
    .map((d) => d.roman)
    .join(", ");

const RING_OPTIONS: readonly { count: RingCount; label: string }[] = [
  { count: 1, label: "Major" },
  { count: 2, label: "Major + minor" },
  { count: 3, label: "Major, minor + diminished" },
  { count: 7, label: "Modes" },
];

/** The rings of the circle of modes, outside in, as the legend names them. */
const MODE_RING_NAMES = [
  "lydian",
  "ionian (major)",
  "mixolydian",
  "dorian",
  "aeolian (minor)",
  "phrygian",
  "locrian",
];

const SIZE_OPTIONS: readonly { size: ChordSize; label: string }[] = [
  { size: "triads", label: "Triads" },
  { size: "sevenths", label: "Seventh chords" },
];

const CLICK_OPTIONS: readonly { action: ClickAction; label: string }[] = [
  { action: "key", label: "Select key" },
  { action: "chord", label: "Open chord" },
];

/** Pick a key on the circle and see its signature, scale and chords. */
export function CircleOfFifthsView({
  value: selected,
  onChange: setSelected,
  onOpenChord,
  onBuild,
  camelot: camelotProp,
  onCamelot,
  topic: topicProp,
  onTopic,
  axis,
  onAxis,
}: {
  value: Key;
  onChange: (key: Key) => void;
  onOpenChord: (root: Note, quality: ChordQualityId) => void;
  /** Add a chord of a key to the progression in the builder. */
  onBuild?: (key: Key, chord: BuilderChord) => void;
  /** Whether the Camelot wheel is shown, when the link holds it; otherwise the view keeps it. */
  camelot?: boolean;
  onCamelot?: (on: boolean) => void;
  /** The key panel's topic, when the link holds it; otherwise the view keeps it. */
  topic?: KeyTopic;
  onTopic?: (topic: KeyTopic) => void;
  /** The negative-harmony axis, when the link holds it. */
  axis?: NegativeAxis;
  onAxis?: (axis: NegativeAxis) => void;
}) {
  const [ownTopic, setOwnTopic] = useState<KeyTopic>("chords");
  const topic = topicProp ?? ownTopic;
  const setTopic = onTopic ?? setOwnTopic;
  const [rings, setRings] = useState<RingCount>(3);
  const [stepRing, setStepRing] = useState(true);
  const [chordSize, setChordSize] = useState<ChordSize>("triads");
  const [clickAction, setClickAction] = useState<ClickAction>("key");
  const [fall, setFall] = useState(false);
  const [ownCamelot, setOwnCamelot] = useState(false);
  const camelot = camelotProp ?? ownCamelot;
  const setCamelot = onCamelot ?? setOwnCamelot;
  const minor = selected.mode === "minor";
  // A mode picked on the circle of modes. It counts only while its major key is the selected key,
  // so picking another key anywhere (the panel, the link) lets it go.
  const [modeChoice, setModeChoice] = useState<ModeChoice | undefined>(undefined);
  const mode =
    rings === 7 && modeChoice && keyEquals(modeParent(modeChoice.tonic, modeChoice.mode), selected)
      ? modeChoice
      : undefined;
  const pickKey = (k: Key) => {
    setModeChoice(undefined);
    setSelected(k);
  };
  const pickMode = (choice: ModeChoice) => {
    setModeChoice(choice);
    setSelected(modeParent(choice.tonic, choice.mode));
  };
  const modeName = mode && `${formatNote(mode.tonic)} ${MODE_NAMES[mode.mode]}`;
  // The secondary dominant drawn on the circle, by the degree it resolves to. A degree the key has
  // no dominant for (after a change of mode) draws nothing.
  const [dominant, setDominant] = useState<number | undefined>(undefined);
  const shownDominant = secondaryDominants(selected).some((d) => d.target === dominant)
    ? dominant
    : undefined;
  const chain = fifthsFall(selected);

  // The chain stops sounding when the key changes, when it is hidden and when the view is left.
  useEffect(() => () => stopPlayback(), [selected, fall]);

  const playFall = () => {
    const chords = chain.map(({ chord }) => chordOnKeyboard(chord).map((t) => t.midi));
    playNotes(planProgression(chords), undefined, progressionVoices(chords));
  };

  return (
    <>
      <div className={`circle-view${rings === 7 ? " circle-view--wide" : ""}`}>
        <figure className="circle-view__figure">
          <div className="circle-view__rings" role="group" aria-label="Rings">
            {RING_OPTIONS.map(({ count, label }) => (
              <button
                key={count}
                type="button"
                className="toggle"
                aria-pressed={rings === count}
                onClick={() => setRings(count)}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className="toggle"
              aria-pressed={stepRing}
              onClick={() => setStepRing(!stepRing)}
            >
              Step ring
            </button>
          </div>
          <div className="circle-view__rings" role="group" aria-label="Chords on the rings">
            {SIZE_OPTIONS.map(({ size, label }) => (
              <button
                key={size}
                type="button"
                className="toggle"
                aria-pressed={chordSize === size}
                onClick={() => setChordSize(size)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="circle-view__rings" role="group" aria-label="Clicking a chord">
            {CLICK_OPTIONS.map(({ action, label }) => (
              <button
                key={action}
                type="button"
                className="toggle"
                aria-pressed={clickAction === action}
                onClick={() => setClickAction(action)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="circle-view__rings" role="group" aria-label="Falling fifths">
            <button
              type="button"
              className="toggle"
              aria-pressed={fall}
              onClick={() => setFall(!fall)}
            >
              Falling fifths
            </button>
            {fall && audioSupported() && (
              <button
                type="button"
                className="play__button"
                aria-label={`Play falling fifths in ${chain.map(({ chord }) => chord.symbol).join(", ")}`}
                onClick={playFall}
              >
                ▶ Play
              </button>
            )}
          </div>
          <div className="circle-view__rings" role="group" aria-label="Camelot wheel">
            <button
              type="button"
              className="toggle"
              aria-pressed={camelot}
              onClick={() => setCamelot(!camelot)}
            >
              Camelot wheel
            </button>
          </div>
          {camelot && <CamelotJump value={selected} onChange={setSelected} />}
          <CircleOfFifths
            value={selected}
            onChange={pickKey}
            rings={rings}
            // The step ring numbers the key, not the mode, so it rests while a mode is picked.
            stepRing={stepRing && !mode}
            chordSize={chordSize}
            clickAction={clickAction}
            fifthsFall={fall}
            camelot={camelot}
            dominantTarget={!mode && topic === "dominants" ? shownDominant : undefined}
            {...(!mode && (topic === "dominants" || topic === "borrowed") ? { topic } : {})}
            {...(mode ? { modeChoice: mode } : {})}
            onModeChange={pickMode}
            onOpenChord={onOpenChord}
          />
          <figcaption className="circle-view__legend">
            {!mode && topic === "dominants" && (
              <span className="legend legend--dominants">
                Arrows: each secondary dominant ({dominantArrowNames(selected)}) to the chord it
                resolves to, one step counterclockwise to a major chord, four to a minor one. Pick
                one under the circle to outline it
              </span>
            )}
            {!mode && topic === "borrowed" && (
              <span className="legend legend--borrowed">
                Dashed: the chords of {formatKey(parallelKey(selected))}, the parallel key. The ones{" "}
                {formatKey(selected)} borrows carry their step number (
                {borrowedChords(selected)
                  .map((b) => b.roman)
                  .join(", ")}
                )
              </span>
            )}
            {camelot && (
              <span className="legend legend--camelot">
                Camelot wheel: {formatKey(selected)} is {camelotCode(selected).label}. It mixes well
                with{" "}
                {compatibleKeys(selected)
                  .filter(({ relation }) => relation !== "same")
                  .map(({ code, keys }) => `${code.label} (${keys.map(formatKey).join(" or ")})`)
                  .join(", ")}
                : the relative key, and a fifth up and down. Numbers go clockwise, A is minor and B
                is major. The outlined sectors are those keys
              </span>
            )}
            {fall && (
              <span className="legend legend--fall">
                Falling fifths, numbered in the order they are played:{" "}
                {chain.map(({ roman, chord }) => `${roman} ${chord.symbol}`).join(" → ")}. Each root
                is a fifth below the one before, one step counterclockwise. That is the most common
                chord movement: the root of one chord is the fifth of the next, so they share a
                note, and each chord pulls toward the next like a dominant to its tonic
              </span>
            )}
            <span>Clockwise: up a fifth, one more ♯</span>
            <span>Counterclockwise: down a fifth, one more ♭</span>
            {rings === 3 && (
              <span>
                Inside out: diminished (vii°), minor (relative), major. Tap a sector to pick its key
              </span>
            )}
            {rings === 7 && (
              <span>
                Circle of modes, outside in: {MODE_RING_NAMES.join(", ")}. Each ring is one step
                darker, with one more ♭. Each sector has one key signature, so its seven modes share
                the same notes
              </span>
            )}
            {rings === 7 && (
              <span className="legend legend--parallel-modes">
                Dotted: the seven modes on {formatNote((mode ?? selected).tonic)}, one step
                counterclockwise per ring inward. Tap a sector to pick its key or mode
              </span>
            )}
            {stepRing && !mode && (
              <span>
                Step ring in the middle: turned so that I (i in minor) sits on the key's tonic
              </span>
            )}
            <span className="legend legend--block">
              {rings === 7
                ? `${modeName ?? formatKey(selected)}'s sector: its notes as each of the seven modes, on the roots of its chords. ${modeColumnText(mode ? modesOfMode(mode.tonic, mode.mode) : modesOfKey(selected))}`
                : chordSize === "sevenths"
                  ? "The key's seven chords, with step numbers (Imaj7, ii7, iii7, IVmaj7, V7, vi7, viiø7)"
                  : "The key's seven chords, with step numbers (I–vii°)"}
            </span>
            {chordSize === "sevenths" && rings !== 7 && (
              <span>The rings hold maj7, m7 and m7♭5. The dominant is V7, not maj7</span>
            )}
            <span className="legend legend--tonic">
              {mode ? `${modeName}, the tonic` : "T tonic (I)"}
            </span>
            {!mode && (
              <>
                <span className="legend legend--subdominant">S subdominant (IV)</span>
                <span className="legend legend--dominant">D dominant (V)</span>
              </>
            )}
            {minor && (
              <span className="legend legend--harmonic">
                Dashed: V and vii° of harmonic minor, outside the block
              </span>
            )}
          </figcaption>
        </figure>
        {mode ? (
          <ModeDetails choice={mode} onShowKey={pickKey} onOpenChord={onOpenChord} />
        ) : (
          <KeyDetails
            value={selected}
            onChange={setSelected}
            onOpenChord={onOpenChord}
            shownDominant={shownDominant}
            onShowDominant={setDominant}
            onBuild={onBuild}
            topic={topic}
            onTopic={setTopic}
            modes={rings === 7}
            {...(axis ? { axis } : {})}
            {...(onAxis ? { onAxis } : {})}
          />
        )}
      </div>
      <ModeMap selected={selected} />
      <SymmetryCircle selected={selected} onOpenChord={onOpenChord} />
      <FifthCircleComma />
    </>
  );
}
