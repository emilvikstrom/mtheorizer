import { type Chord, type ChordTone, formatNote, pitchClass } from "./theory";
import { intervalLabel } from "./toneLabels";
import { t } from "./i18n";

/** A chord's tones to mark among the tones of a scale. */
export interface ToneMarks {
  /** The chord's symbol, e.g. "C7". */
  readonly chord: string;
  /** What each marked pitch class is in the chord: R, 3, 5, ♭7 … */
  readonly labels: ReadonlyMap<number, string>;
}

/** What a tone is in its chord, as short as on the keys: R, ♭3, 5, ♭7. */
export const roleLabel = (tone: ChordTone): string =>
  tone.role === "root" ? "R" : intervalLabel(tone.interval);

/** "C (R), E (3), G (5)". */
export const toneList = (tones: readonly ChordTone[]): string =>
  tones.map((tone) => `${formatNote(tone.note)} (${roleLabel(tone)})`).join(", ");

export const toneMarks = (chord: Chord, tones: readonly ChordTone[]): ToneMarks => ({
  chord: chord.symbol,
  labels: new Map(tones.map((tone) => [pitchClass(tone.note), roleLabel(tone)])),
});

/** What a screen reader is told about the marks, after the description of the instrument. */
export const marksText = (marks: ToneMarks | undefined, hidden: boolean): string => {
  if (!marks || marks.labels.size === 0) return "";
  const list = hidden ? "" : `: ${[...marks.labels.values()].join(", ")}`;
  return t("marks.text", { chord: marks.chord, list });
};
