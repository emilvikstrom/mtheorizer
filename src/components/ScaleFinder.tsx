import { useMemo, useState } from "react";
import { neckTuning, storedNeck } from "../neck";
import {
  FRET_WINDOW,
  FRET_WINDOW_STARTS,
  type FretPick,
  type KeyboardTone,
  type SpelledScale,
  commonSpellings,
  formatNote,
  midiOf,
  placeMidi,
  scaleLabel,
  scalesContaining,
} from "../theory";
import { FretPicker } from "./FretPicker";
import { MidiInput } from "./MidiInput";
import { OptionPicker, type PickerOption } from "./OptionPicker";
import { Piano } from "./Piano";

/** How the notes are picked: by name, on the piano, or on the neck set up in Settings. */
type Method = "names" | "piano" | "neck";

const METHODS: readonly PickerOption<Method>[] = [
  { value: "names", label: "Note names" },
  { value: "piano", label: "Piano" },
  { value: "neck", label: "Fretboard" },
];

const WINDOWS: readonly PickerOption<string>[] = FRET_WINDOW_STARTS.map((start) => ({
  value: String(start),
  label: `${start}–${start + FRET_WINDOW - 1}`,
}));

/** Too few notes fit almost anything; this many results are enough to choose from. */
const MAX_RESULTS = 12;
const MIN_NOTES = 3;

const pitchName = (pc: number) => commonSpellings(pc).map(formatNote).join("/");
const scaleTitle = (scale: SpelledScale) =>
  `${formatNote(scale.tonic)} ${scaleLabel(scale.scale).toLowerCase()}`;

interface ScaleFinderProps {
  /** Pitch classes (0 = C), in the order they were picked. */
  notes: readonly number[];
  /** The note chosen as the tonic, one of `notes`; the first note when not chosen. */
  tonic?: number;
  /** New notes, and the tonic when one is chosen and still among them. */
  onChange: (notes: readonly number[], tonic?: number) => void;
  onOpen: (scale: SpelledScale) => void;
}

/**
 * Pick notes and see the scales that hold them all: the reverse of looking a scale up. The notes
 * can be picked by name, on the piano, on the neck, or played on a MIDI keyboard, and any of them
 * can be made the tonic.
 */
export function ScaleFinder({ notes, tonic: chosen, onChange, onOpen }: ScaleFinderProps) {
  const tonic = chosen !== undefined && notes.includes(chosen) ? chosen : notes[0];
  const results = useMemo(() => scalesContaining(notes, tonic), [notes, tonic]);
  const [method, setMethod] = useState<Method>("names");
  const [from, setFrom] = useState(1);
  const tuning = useMemo(() => neckTuning(storedNeck()), []);
  // A tonic that was chosen stays chosen while it is one of the notes.
  const change = (next: readonly number[]) =>
    onChange(next, chosen !== undefined && next.includes(chosen) ? chosen : undefined);
  const toggle = (pc: number) =>
    change(notes.includes(pc) ? notes.filter((n) => n !== pc) : [...notes, pc]);

  // Both octaves of the keyboard show a picked note, so it does not matter which one is pressed.
  const keys: KeyboardTone[] = notes.flatMap((pc) => {
    const [spelling] = commonSpellings(pc);
    return spelling
      ? [4, 5].map((octave) => ({
          note: spelling,
          midi: midiOf(pc, octave),
          isRoot: pc === tonic,
          role: pc === tonic ? "root" : "pressed",
        }))
      : [];
  });
  // Every place in the frets shown that sounds a picked note.
  const frets = [0, ...Array.from({ length: FRET_WINDOW }, (_, i) => from + i)];
  const picks: FretPick[] = tuning.strings.flatMap((open, i) =>
    frets
      .filter((fret) => {
        const midi = placeMidi(open, fret);
        return midi !== undefined && notes.includes(midi % 12);
      })
      .map((fret) => ({ string: i + 1, fret })),
  );

  return (
    <section className="scale-finder" aria-labelledby="scale-finder-heading">
      <h2 id="scale-finder-heading" className="scale-finder__heading">
        Which scales have these notes?
      </h2>
      <p className="scale-finder__hint">
        Pick the notes of a melody or a riff. The first note you pick is the tonic until you choose
        another, and the scales on the tonic are named first.
      </p>
      <OptionPicker
        legend="Pick the notes with"
        name="scale-finder-method"
        options={METHODS}
        value={method}
        onChange={setMethod}
      />
      {method === "names" && (
        <div className="scale-finder__notes" role="group" aria-label="Notes">
          {Array.from({ length: 12 }, (_, pc) => (
            <button
              key={pc}
              type="button"
              className="toggle scale-finder__note"
              aria-pressed={notes.includes(pc)}
              onClick={() => toggle(pc)}
            >
              {pitchName(pc)}
              {pc === tonic && <span className="scale-finder__tonic"> (tonic)</span>}
            </button>
          ))}
        </div>
      )}
      {method === "piano" && (
        <>
          <MidiInput
            onUse={(midis) => change([...new Set([...midis].map((m) => ((m % 12) + 12) % 12))])}
          />
          <Piano
            tones={keys}
            name={notes.length === 0 ? "no notes picked" : "the picked notes"}
            legend={{ root: "Tonic", tone: "Picked note" }}
            onToggleKey={(midi) => toggle(midi % 12)}
          />
        </>
      )}
      {method === "neck" && (
        <>
          <p className="controls__note">
            {notes.length === 0 ? "" : "Every place that sounds a picked note is marked. "}
            <a href="#/settings">Change the strings or tuning in Settings</a>
          </p>
          <OptionPicker
            legend="Frets shown"
            name="scale-finder-frets"
            options={WINDOWS}
            value={String(from)}
            onChange={(start) => setFrom(Number(start))}
          />
          <FretPicker
            tuning={tuning}
            picks={picks}
            from={from}
            onToggle={({ string, fret }) => {
              const open = tuning.strings[string - 1];
              const midi = open && placeMidi(open, fret);
              if (midi !== undefined) toggle(midi % 12);
            }}
            name="neck"
          />
        </>
      )}
      {notes.length > 0 && (
        <OptionPicker
          legend="Tonic"
          name="scale-finder-tonic"
          options={notes.map((pc) => ({ value: String(pc), label: pitchName(pc) }))}
          value={String(tonic)}
          onChange={(pc) => onChange(notes, Number(pc))}
        />
      )}
      <div className="finder__actions">
        <button
          type="button"
          className="finder__clear"
          disabled={notes.length === 0}
          onClick={() => onChange([])}
        >
          Clear notes
        </button>
      </div>

      <div aria-live="polite">
        {notes.length < MIN_NOTES ? (
          <p className="finder__empty">
            Pick at least {MIN_NOTES} notes. With fewer, almost every scale fits.
          </p>
        ) : results.length === 0 ? (
          <p className="finder__empty">No scale here has all of these notes. Try removing one.</p>
        ) : (
          <>
            <h3 className="finder__count">
              {results.length === 1 ? "1 set of notes fits" : `${results.length} sets of notes fit`}
            </h3>
            <ol className="scale-finder__results">
              {results.slice(0, MAX_RESULTS).map((result) => {
                const [best, ...others] = result.scales;
                if (!best) return null;
                return (
                  <li key={result.scales.map(scaleTitle).join()} className="scale-finder__result">
                    <button type="button" className="suggestion" onClick={() => onOpen(best)}>
                      <span className="suggestion__symbol">{scaleTitle(best)}</span>
                      <span className="suggestion__notes">
                        {best.tones.map((t) => formatNote(t.note)).join(" ")}
                        {" · "}
                        {result.extra === 0
                          ? "exactly these notes"
                          : `${result.extra} more note${result.extra === 1 ? "" : "s"}`}
                      </span>
                    </button>
                    {others.length > 0 && (
                      <p className="scale-finder__same">
                        Same notes:{" "}
                        {others.map((scale, i) => (
                          <span key={scaleTitle(scale)}>
                            {i > 0 && ", "}
                            <button
                              type="button"
                              className="scale-finder__link"
                              onClick={() => onOpen(scale)}
                            >
                              {scaleTitle(scale)}
                            </button>
                          </span>
                        ))}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
            {results.length > MAX_RESULTS && (
              <p className="finder__more">
                Showing the {MAX_RESULTS} closest of {results.length}. Add notes to narrow it down.
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
