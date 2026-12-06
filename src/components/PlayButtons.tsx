import { audioSupported, planPlayback, playNotes } from "../audio/playback";
import { SoundSettings } from "./SoundSettings";

interface PlayButtonsProps {
  /** MIDI numbers of the tones to play. */
  midis: readonly number[];
  kind: "chord" | "scale";
  /** What is played, for the accessible names, e.g. "C major". */
  name: string;
  /** The view's own buttons, kept at the bottom of a phone's screen while the page scrolls. */
  dock?: boolean;
}

/** Buttons that play the chord (together or broken) or the scale through Web Audio. */
export function PlayButtons({ midis, kind, name, dock = false }: PlayButtonsProps) {
  if (!audioSupported()) return null;
  return (
    <div className={dock ? "play play--dock" : "play"} role="group" aria-label="Listen">
      {kind === "chord" ? (
        <>
          <button
            type="button"
            className="play__button"
            aria-label={`Play chord: ${name}, together`}
            onClick={() => playNotes(planPlayback(midis, "together"))}
          >
            ▶ Play chord
          </button>
          <button
            type="button"
            className="play__button"
            aria-label={`Play broken: ${name}, one note at a time`}
            onClick={() => playNotes(planPlayback(midis, "broken"))}
          >
            ▶ Play broken
          </button>
        </>
      ) : (
        <button
          type="button"
          className="play__button"
          aria-label={`Play scale: ${name}`}
          onClick={() => playNotes(planPlayback(midis, "broken", "scale"))}
        >
          ▶ Play scale
        </button>
      )}
      <SoundSettings />
    </div>
  );
}
