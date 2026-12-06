import {
  FRET_WINDOW,
  type FretPick,
  type Tuning,
  commonSpellings,
  formatNote,
  placeMidi,
} from "../theory";

interface FretPickerProps {
  tuning: Tuning;
  picks: readonly FretPick[];
  /** Press the place, or let go of it when it is already pressed. */
  onToggle: (pick: FretPick) => void;
  /** The first fret shown after the open string (1 shows frets 1–12, 13 shows 13–24). */
  from?: number;
  /** What the neck is, for its accessible name: "guitar". */
  name: string;
}

/** The note a place sounds, spelled the more common way (a place can't say C♯ from D♭). */
function soundingName(tuning: Tuning, string: number, fret: number): string {
  const open = tuning.strings[string - 1];
  const midi = open && placeMidi(open, fret);
  if (midi === undefined) return "";
  const [spelling] = commonSpellings(midi % 12);
  return spelling ? formatNote(spelling) : "";
}

/**
 * A neck to press on: one button for every string and fret from the open string to
 * the twelfth fret (or the window `from` picks). String 1 is on top, as in tablature. Every place
 * in `picks` is shown pressed; what a press does is up to `onToggle` (the chord finder keeps one
 * place per string).
 */
export function FretPicker({ tuning, picks, onToggle, from = 1, name }: FretPickerProps) {
  // The open string, then a window of frets.
  const FRETS = [0, ...Array.from({ length: FRET_WINDOW }, (_, i) => from + i)];
  const pressedAt = new Set(picks.map((p) => `${p.string}-${p.fret}`));
  return (
    <div className="fret-picker" role="group" aria-label={`Frets of the ${name}`}>
      <div className="fret-picker__grid">
        <span className="fret-picker__corner" aria-hidden="true" />
        {FRETS.map((fret) => (
          <span key={fret} className="fret-picker__fret-number" aria-hidden="true">
            {fret === 0 ? "Open" : fret}
          </span>
        ))}
        {tuning.strings.map((open, index) => {
          const string = index + 1;
          return [
            <span key={`name-${string}`} className="fret-picker__string-name" aria-hidden="true">
              {formatNote(open.note)}
            </span>,
            ...FRETS.map((fret) => {
              // A short string (the banjo's fifth) has no frets below where it starts.
              if (placeMidi(open, fret) === undefined) {
                return (
                  <span
                    key={`${string}-${fret}`}
                    className="fret-picker__cell fret-picker__cell--none"
                    aria-hidden="true"
                  />
                );
              }
              const pressed = pressedAt.has(`${string}-${fret}`);
              const note = soundingName(tuning, string, fret);
              return (
                <button
                  key={`${string}-${fret}`}
                  type="button"
                  className="fret-picker__cell"
                  aria-pressed={pressed}
                  aria-label={`String ${string}, ${fret === 0 ? "open" : `fret ${fret}`}, ${note}`}
                  data-string={string}
                  data-fret={fret}
                  onClick={() => onToggle({ string, fret })}
                >
                  {pressed && <span className="fret-picker__dot">{note}</span>}
                </button>
              );
            }),
          ];
        })}
      </div>
    </div>
  );
}
