import { audioSupported, planPlayback, playNotes } from "../audio/playback";
import { SoundSettings } from "./SoundSettings";
import { t } from "../i18n";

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
    <div className={dock ? "play play--dock" : "play"} role="group" aria-label={t("play.group")}>
      {kind === "chord" ? (
        <>
          <button
            type="button"
            className="play__button"
            aria-label={t("play.chord.label", { name })}
            onClick={() => playNotes(planPlayback(midis, "together"))}
          >
            {t("play.chord")}
          </button>
          <button
            type="button"
            className="play__button"
            aria-label={t("play.broken.label", { name })}
            onClick={() => playNotes(planPlayback(midis, "broken"))}
          >
            {t("play.broken")}
          </button>
        </>
      ) : (
        <button
          type="button"
          className="play__button"
          aria-label={t("play.scale.label", { name })}
          onClick={() => playNotes(planPlayback(midis, "broken", "scale"))}
        >
          {t("play.scale")}
        </button>
      )}
      <SoundSettings />
    </div>
  );
}
