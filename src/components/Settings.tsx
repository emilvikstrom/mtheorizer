import { useMemo, useState } from "react";
import {
  MAX_STRINGS,
  type Tuning,
  chordHighlights,
  chordOnPitchClass,
  chordShapes,
  scaleHighlights,
  scaleOnPitchClass,
  scalePositions,
  MIN_STRINGS,
  type OpenString,
  PRESET_GROUPS,
  TUNING_PRESETS,
  commonSpellings,
  describeTuning,
  formatNote,
  noteEquals,
  openStringMidi,
  presetFor,
  type NoteNaming,
  noteNaming,
} from "../theory";
import { chooseNaming } from "../route";
import { type NeckSetup, neckTuning, rememberNeck, setupFor, storedNeck, withHand } from "../neck";
import { audioSupported } from "../audio/playback";
import { Fretboard } from "./Fretboard";
import { OptionPicker, type PickerOption } from "./OptionPicker";
import { SoundSettings } from "./SoundSettings";
import { ThemeSwitch } from "./ThemeSwitch";

/** What the preview of the neck shows. */
type Preview = "chord" | "scale";

/** C major as a chord shape or as scale positions on the neck as it is set up now. */
function NeckPreview({ tuning, left }: { tuning: Tuning; left: boolean }) {
  const [shown, setShown] = useState<Preview>("chord");
  const neck = useMemo(() => {
    if (shown === "chord") {
      const tones = chordHighlights(chordOnPitchClass(0, "major"));
      const views = chordShapes(tones, tuning.strings, {
        rootInBass: tuning.rootInBass,
        openChordMaxFret: tuning.openChordMaxFret,
      });
      return { kind: "shape" as const, tones, views, name: "C major" };
    }
    const tones = scaleHighlights(scaleOnPitchClass(0, "major"));
    const views = scalePositions(tones, tuning.strings);
    return { kind: "position" as const, tones, views, name: "C major scale" };
  }, [shown, tuning]);
  return (
    <div className="settings__preview">
      <OptionPicker
        legend="Preview"
        name="neck-preview"
        options={[
          { value: "chord", label: "C major chord" },
          { value: "scale", label: "C major scale" },
        ]}
        value={shown}
        onChange={setShown}
      />
      <Fretboard
        views={neck.views}
        kind={neck.kind}
        tones={neck.tones}
        name={neck.name}
        legend={
          shown === "chord"
            ? { root: "Root", tone: "Chord tone" }
            : { root: "Tonic", tone: "Scale tone" }
        }
        tuning={tuning}
        left={left}
      />
    </div>
  );
}

const NOTE_NAMES = Array.from({ length: 12 }, (_, pc) => commonSpellings(pc)).flat();
const OCTAVES = [0, 1, 2, 3, 4, 5, 6] as const;
const CUSTOM = "custom";

/** A new string a fourth below the last one, as bass and guitar strings run. */
function addedString(strings: readonly OpenString[]): OpenString {
  const last = strings[strings.length - 1];
  const midi = (last ? openStringMidi(last) : 40) - 5;
  const spelling = commonSpellings(((midi % 12) + 12) % 12)[0];
  if (!spelling) throw new Error("A pitch class always has a spelling");
  // The octave of a pitch class: C4 is MIDI 60, so octave = floor(midi / 12) - 1.
  return { note: spelling, octave: Math.max(0, Math.floor(midi / 12) - 1) };
}

/**
 * The fretted instrument the neck shows: how many strings, how each is tuned, and which hand.
 * Presets fill it in for the usual instruments and tunings, and a preview shows C major on the neck
 * as it is set up. The choice is remembered in the browser and used by every neck in the app. The
 * sound and the colour theme are set here too.
 */
const NAMING_OPTIONS: readonly PickerOption<NoteNaming>[] = [
  { value: "english", label: "B and B♭" },
  { value: "german", label: "H and B" },
  { value: "solfege", label: "Do Re Mi" },
];

export function Settings() {
  const [setup, setSetup] = useState<NeckSetup>(storedNeck);
  const tuning = neckTuning(setup);
  const strings = tuning.strings;
  const preset = presetFor(strings);

  const apply = (next: NeckSetup) => {
    setSetup(next);
    rememberNeck(next);
  };
  const retune = (next: readonly OpenString[]) => apply(setupFor(next, setup.left === true));
  const setString = (index: number, change: Partial<OpenString>) =>
    retune(strings.map((s, i) => (i === index ? { ...s, ...change } : s)));

  return (
    <>
      <section className="settings" aria-labelledby="settings-neck">
        <h2 id="settings-neck" className="settings__heading">
          Fretted instrument
        </h2>
        <p className="settings__text">
          Chords, scales and “What chord is this?” show a neck set up like this when you choose the
          fretboard instead of the piano. The setting is remembered in this browser.
        </p>

        <label className="settings__field">
          <span className="picker__legend">Preset</span>
          <select
            value={preset?.id ?? CUSTOM}
            onChange={(e) => {
              const chosen = TUNING_PRESETS.find((p) => p.id === e.target.value);
              if (chosen) retune(chosen.strings);
            }}
          >
            {!preset && (
              <option value={CUSTOM} disabled>
                Custom ({describeTuning(strings)})
              </option>
            )}
            {PRESET_GROUPS.map((group) => (
              <optgroup key={group} label={group}>
                {TUNING_PRESETS.filter((p) => p.group === group).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <div className="settings__count" role="group" aria-label="Number of strings">
          <span className="picker__legend">Strings</span>
          <button
            type="button"
            className="toggle"
            aria-label="Remove a string"
            disabled={strings.length <= MIN_STRINGS}
            onClick={() => retune(strings.slice(0, -1))}
          >
            −
          </button>
          <output className="settings__number" aria-live="polite">
            {strings.length}
          </output>
          <button
            type="button"
            className="toggle"
            aria-label="Add a string"
            disabled={strings.length >= MAX_STRINGS}
            onClick={() => retune([...strings, addedString(strings)])}
          >
            +
          </button>
        </div>

        <fieldset className="picker">
          <legend className="picker__legend">Tuning, string 1 first</legend>
          <ol className="settings__strings">
            {strings.map((open, index) => {
              const number = index + 1;
              return (
                // Strings are told apart by position: two strings can be tuned alike.
                <li key={number} className="settings__string">
                  <span className="settings__string-name">String {number}</span>
                  <select
                    aria-label={`String ${number} note`}
                    value={formatNote(open.note)}
                    onChange={(e) => {
                      const chosen = NOTE_NAMES.find((n) => formatNote(n) === e.target.value);
                      if (chosen && !noteEquals(chosen, open.note))
                        setString(index, { note: chosen });
                    }}
                  >
                    {NOTE_NAMES.map((n) => (
                      <option key={formatNote(n)} value={formatNote(n)}>
                        {formatNote(n)}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={`String ${number} octave`}
                    value={open.octave}
                    onChange={(e) => setString(index, { octave: Number(e.target.value) })}
                  >
                    {OCTAVES.map((octave) => (
                      <option key={octave} value={octave}>
                        {octave}
                      </option>
                    ))}
                  </select>
                  {open.firstFret !== undefined && (
                    <span className="settings__short">short, starts at fret {open.firstFret}</span>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="settings__text">Low to high: {describeTuning(strings)}</p>
        </fieldset>

        <OptionPicker
          legend="Hand"
          name="hand"
          options={[
            { value: "right", label: "Right-handed" },
            { value: "left", label: "Left-handed" },
          ]}
          value={setup.left ? "left" : "right"}
          onChange={(hand) => apply(withHand(setup, hand === "left"))}
        />

        <NeckPreview tuning={tuning} left={setup.left === true} />
      </section>

      {audioSupported() && (
        <section className="settings" aria-labelledby="settings-sound">
          <h2 id="settings-sound" className="settings__heading">
            Sound
          </h2>
          <p className="settings__text">
            How the listen buttons sound everywhere in the app. The same box sits next to the
            buttons.
          </p>
          <SoundSettings open />
        </section>
      )}

      <section className="settings" aria-labelledby="settings-names">
        <h2 id="settings-names" className="settings__heading">
          Note names
        </h2>
        <p className="settings__text">
          How notes and chords are named on every page. "B and B♭" is the English way. "H and B" is
          the German and Nordic way, where B♭ is called B and B is called H. "Do Re Mi" is fixed do:
          Do Re Mi Fa Sol La Si. The notes stay the same, only their names change, and chord symbols
          are still typed with English names.
        </p>
        <OptionPicker
          legend="Names"
          name="settings-names"
          options={NAMING_OPTIONS}
          value={noteNaming()}
          onChange={chooseNaming}
        />
      </section>

      <section className="settings" aria-labelledby="settings-theme">
        <h2 id="settings-theme" className="settings__heading">
          Theme
        </h2>
        <p className="settings__text">The same switch sits at the top of every page.</p>
        <ThemeSwitch name="settings-theme" />
      </section>
    </>
  );
}
