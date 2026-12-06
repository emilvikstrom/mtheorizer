import { useState } from "react";
import { audioSupported } from "../audio/playback";
import {
  type ChordQualityId,
  type NegativeAxis,
  type Note,
  type ProgressionChord,
  chordOnKeyboard,
  linkVoicings,
  negativeProgression,
  voiceProgression,
} from "../theory";
import { NegativeAxisPicker, axisText } from "./NegativeHarmony";
import { SmoothVoicing } from "./SmoothVoicing";
import { usePlayChain } from "./usePlayChain";

interface NegativeProgressionProps {
  tonic: Note;
  /** The tonality's name, e.g. "C major". */
  name: string;
  chords: readonly ProgressionChord[];
  /** The axis the progression is mirrored around, or undefined when it is not mirrored. */
  value: NegativeAxis | undefined;
  onChange: (axis: NegativeAxis | undefined) => void;
  onOpenChord: (root: Note, quality: ChordQualityId) => void;
}

/**
 * The progression mirrored with negative harmony: a choice of axis, each chord next to its mirror
 * image, the original and the mirror played one after the other, and how the voices move.
 */
export function NegativeProgression({
  tonic,
  name,
  chords,
  value,
  onChange,
  onOpenChord,
}: NegativeProgressionProps) {
  const axis = value ?? "fifth";
  const steps = negativeProgression(
    { tonic },
    chords.map(({ step, chord }) => ({ root: chord.root, qualityId: step.quality })),
    axis,
  );
  const [smooth, setSmooth] = useState(true);
  const count = chords.length;
  const sources = chords.map(({ chord }) => chord);
  const mirrors = steps.map((s) => s.chord);
  // Original and mirror voiced as one sweep, so the mirror starts close to where the original ends.
  const sweep = smooth ? voiceProgression([...sources, ...mirrors]) : undefined;
  const voiced = sweep ? linkVoicings(sweep.voicings.slice(count)) : undefined;
  const both = usePlayChain(
    sweep
      ? sweep.voicings.map((tones) => tones.map((x) => x.midi))
      : [...sources, ...mirrors].map((chord) => chordOnKeyboard(chord).map((x) => x.midi)),
  );
  const mirrorOnly = usePlayChain(
    voiced
      ? voiced.voicings.map((tones) => tones.map((x) => x.midi))
      : mirrors.map((chord) => chordOnKeyboard(chord).map((x) => x.midi)),
  );
  const playing =
    mirrorOnly.index ??
    (both.index !== undefined && both.index >= count ? both.index - count : undefined);
  const names = steps.map((s) => s.negative.symbol);

  return (
    <section className="key-details negative" aria-labelledby="negative-progression">
      <h3 id="negative-progression" className="key-details__name">
        Negative harmony <span className="negative__badge">Experimental</span>
      </h3>
      <p className="key-details__text">
        Mirror every chord of the progression and hear the original turn into its mirror image.
      </p>
      <div className="voicing-toggle">
        <button
          type="button"
          className="play__button"
          aria-pressed={value !== undefined}
          onClick={() => onChange(value === undefined ? "fifth" : undefined)}
        >
          Mirror the progression
        </button>
        <span className="voicing-toggle__hint">
          {value === undefined
            ? "Off: only the original progression is shown."
            : "Each chord is shown next to its mirror image."}
        </span>
      </div>
      {value !== undefined && (
        <>
          <NegativeAxisPicker value={axis} onChange={onChange} />
          <p className="key-details__text">{axisText(tonic, axis, name)}</p>
          <ol className="negative__list" aria-label="Mirrored chords">
            {steps.map((step, i) => (
              <li key={i} className="negative__item">
                <div className="negative__head">
                  <span className="negative__roman">{chords[i]?.step.roman}</span>
                  <span className="negative__pair">
                    <span className="negative__symbol">{step.source.symbol}</span>
                    <span> → </span>
                    <strong className="negative__symbol">{step.negative.symbol}</strong>
                  </span>
                </div>
                {step.alsoReads.length > 0 && (
                  <p className="negative__text">Also reads as {step.alsoReads.join(" or ")}.</p>
                )}
                <button
                  type="button"
                  className="play__button"
                  onClick={() => onOpenChord(step.negative.root, step.negative.qualityId)}
                >
                  {`Open ${step.negative.symbol} in Chords`}
                </button>
              </li>
            ))}
          </ol>
          {audioSupported() && (
            <div className="play" role="group" aria-label="Listen to the mirror">
              <button
                type="button"
                className="play__button"
                aria-label={`Play original, then mirror: ${sources.map((c) => c.symbol).join(", ")}, then ${names.join(", ")}`}
                onClick={both.play}
              >
                ▶ Play original, then mirror
              </button>
              <button
                type="button"
                className="play__button"
                aria-label={`Play mirror: ${names.join(", ")}`}
                onClick={mirrorOnly.play}
              >
                ▶ Play mirror
              </button>
            </div>
          )}
          <SmoothVoicing
            names={names}
            smooth={smooth}
            onToggle={() => setSmooth((on) => !on)}
            voiced={voiced}
            playing={playing}
          />
        </>
      )}
    </section>
  );
}
