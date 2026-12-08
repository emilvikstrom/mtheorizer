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
  presetGroupName,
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
import { chooseLanguage, chooseNaming } from "../route";
import { LANGUAGES, LANGUAGE_NAMES, type Language, language, t } from "../i18n";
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
      return { kind: "shape" as const, tones, views, name: t("settings.preview.chordName") };
    }
    const tones = scaleHighlights(scaleOnPitchClass(0, "major"));
    const views = scalePositions(tones, tuning.strings);
    return { kind: "position" as const, tones, views, name: t("settings.preview.scaleName") };
  }, [shown, tuning]);
  return (
    <div className="settings__preview">
      <OptionPicker
        legend={t("settings.preview")}
        name="neck-preview"
        options={[
          { value: "chord", label: t("settings.preview.chord") },
          { value: "scale", label: t("settings.preview.scale") },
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
            ? { root: t("settings.preview.root"), tone: t("settings.preview.chordTone") }
            : { root: t("settings.preview.tonic"), tone: t("settings.preview.scaleTone") }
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

const namingOptions = (): readonly PickerOption<NoteNaming>[] => [
  { value: "english", label: t("settings.names.english") },
  { value: "german", label: t("settings.names.german") },
  { value: "solfege", label: "Do Re Mi" },
];

/** Each language named in itself, so it can be found whatever language is shown. */
const LANGUAGE_OPTIONS: readonly PickerOption<Language>[] = LANGUAGES.map((value) => ({
  value,
  label: LANGUAGE_NAMES[value],
}));

/**
 * The fretted instrument the neck shows: how many strings, how each is tuned, and which hand.
 * Presets fill it in for the usual instruments and tunings, and a preview shows C major on the neck
 * as it is set up. The choice is remembered in the browser and used by every neck in the app. The
 * sound, note names, language and colour theme are set here too.
 */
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
          {t("settings.neck.heading")}
        </h2>
        <p className="settings__text">{t("settings.neck.text")}</p>

        <label className="settings__field">
          <span className="picker__legend">{t("settings.preset")}</span>
          <select
            value={preset?.id ?? CUSTOM}
            onChange={(e) => {
              const chosen = TUNING_PRESETS.find((p) => p.id === e.target.value);
              if (chosen) retune(chosen.strings);
            }}
          >
            {!preset && (
              <option value={CUSTOM} disabled>
                {t("settings.custom", { tuning: describeTuning(strings) })}
              </option>
            )}
            {PRESET_GROUPS.map((group) => (
              <optgroup key={group} label={presetGroupName(group)}>
                {TUNING_PRESETS.filter((p) => p.group === group).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <div className="settings__count" role="group" aria-label={t("settings.strings.group")}>
          <span className="picker__legend">{t("settings.strings")}</span>
          <button
            type="button"
            className="toggle"
            aria-label={t("settings.strings.remove")}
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
            aria-label={t("settings.strings.add")}
            disabled={strings.length >= MAX_STRINGS}
            onClick={() => retune([...strings, addedString(strings)])}
          >
            +
          </button>
        </div>

        <fieldset className="picker">
          <legend className="picker__legend">{t("settings.tuning")}</legend>
          <ol className="settings__strings">
            {strings.map((open, index) => {
              const number = index + 1;
              return (
                // Strings are told apart by position: two strings can be tuned alike.
                <li key={number} className="settings__string">
                  <span className="settings__string-name">{t("settings.string", { number })}</span>
                  <select
                    aria-label={t("settings.string.note", { number })}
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
                    aria-label={t("settings.string.octave", { number })}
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
                    <span className="settings__short">
                      {t("settings.string.short", { fret: open.firstFret })}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="settings__text">
            {t("settings.lowToHigh", { tuning: describeTuning(strings) })}
          </p>
        </fieldset>

        <OptionPicker
          legend={t("settings.hand")}
          name="hand"
          options={[
            { value: "right", label: t("settings.hand.right") },
            { value: "left", label: t("settings.hand.left") },
          ]}
          value={setup.left ? "left" : "right"}
          onChange={(hand) => apply(withHand(setup, hand === "left"))}
        />

        <NeckPreview tuning={tuning} left={setup.left === true} />
      </section>

      {audioSupported() && (
        <section className="settings" aria-labelledby="settings-sound">
          <h2 id="settings-sound" className="settings__heading">
            {t("settings.sound.heading")}
          </h2>
          <p className="settings__text">{t("settings.sound.text")}</p>
          <SoundSettings open />
        </section>
      )}

      <section className="settings" aria-labelledby="settings-names">
        <h2 id="settings-names" className="settings__heading">
          {t("settings.names.heading")}
        </h2>
        <p className="settings__text">{t("settings.names.text")}</p>
        <OptionPicker
          legend={t("settings.names.legend")}
          name="settings-names"
          options={namingOptions()}
          value={noteNaming()}
          onChange={chooseNaming}
        />
      </section>

      <section className="settings" aria-labelledby="settings-language">
        <h2 id="settings-language" className="settings__heading">
          {t("settings.language.heading")}
        </h2>
        <p className="settings__text">{t("settings.language.text")}</p>
        <OptionPicker
          legend={t("settings.language.legend")}
          name="settings-language"
          options={LANGUAGE_OPTIONS}
          value={language()}
          onChange={chooseLanguage}
        />
      </section>

      <section className="settings" aria-labelledby="settings-theme">
        <h2 id="settings-theme" className="settings__heading">
          {t("settings.theme.heading")}
        </h2>
        <p className="settings__text">{t("settings.theme.text")}</p>
        <ThemeSwitch name="settings-theme" />
      </section>
    </>
  );
}
