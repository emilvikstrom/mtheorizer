import { type Chord, formatNote, toneLabel } from "../theory";
import { t } from "../i18n";

interface ChordInfoProps {
  chord: Chord;
  /** The symbol to show, e.g. the slash chord "C/E"; defaults to the chord's own. */
  symbol?: string;
}

export function ChordInfo({ chord, symbol = chord.symbol }: ChordInfoProps) {
  return (
    <section className="chord-info" aria-labelledby="chord-name">
      <h2 id="chord-name" className="chord-info__name" aria-live="polite">
        {chord.name} <span className="chord-info__symbol">{symbol}</span>
      </h2>
      <ol className="chord-info__tones" aria-label={t("info.chordNotes")}>
        {chord.tones.map((tone) => (
          <li
            key={tone.role}
            className={`tone tone--${tone.role}${tone.optional ? " tone--optional" : ""}`}
          >
            <span className="tone__note">{formatNote(tone.note)}</span>
            <span className="tone__label">{toneLabel(tone)}</span>
            {tone.interval.semitones > 0 && (
              <span className="tone__semitones">
                {t("info.semitones", { count: tone.interval.semitones })}
              </span>
            )}
            {tone.optional && <span className="tone__optional">{t("info.optional")}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}
