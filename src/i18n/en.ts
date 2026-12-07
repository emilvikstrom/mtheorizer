/**
 * The interface text in English, the language the app starts in. Every key here needs a
 * translation in `sv.ts` (a test checks that). `{name}` in a text is filled in by `t()`.
 */
export const en = {
  "app.tagline": "Look up chords, scales and keys.",
  "app.views": "Views",
  "tab.chords": "Chords",
  "tab.scales": "Scales",
  "tab.circle": "Circle of fifths",
  "tab.progressions": "Progressions",
  "tab.identify": "What chord is this?",
  "tab.tonnetz": "Tonnetz",
  "tab.quiz": "Practice",
  "tab.settings": "Settings",
  "scales.mode": "Scales",
  "scales.lookup": "Look up a scale",
  "scales.find": "Find from notes",

  "theme.legend": "Theme",
  "theme.system": "System",
  "theme.light": "Light",
  "theme.dark": "Dark",

  "settings.neck.heading": "Fretted instrument",
  "settings.neck.text":
    "Chords, scales and “What chord is this?” show a neck set up like this when you choose the fretboard instead of the piano. The setting is remembered in this browser.",
  "settings.preset": "Preset",
  "settings.custom": "Custom ({tuning})",
  "settings.strings.group": "Number of strings",
  "settings.strings": "Strings",
  "settings.strings.remove": "Remove a string",
  "settings.strings.add": "Add a string",
  "settings.tuning": "Tuning, string 1 first",
  "settings.string": "String {number}",
  "settings.string.note": "String {number} note",
  "settings.string.octave": "String {number} octave",
  "settings.string.short": "short, starts at fret {fret}",
  "settings.lowToHigh": "Low to high: {tuning}",
  "settings.hand": "Hand",
  "settings.hand.right": "Right-handed",
  "settings.hand.left": "Left-handed",
  "settings.preview": "Preview",
  "settings.preview.chord": "C major chord",
  "settings.preview.scale": "C major scale",
  "settings.preview.chordName": "C major",
  "settings.preview.scaleName": "C major scale",
  "settings.preview.root": "Root",
  "settings.preview.chordTone": "Chord tone",
  "settings.preview.tonic": "Tonic",
  "settings.preview.scaleTone": "Scale tone",
  "settings.sound.heading": "Sound",
  "settings.sound.text":
    "How the listen buttons sound everywhere in the app. The same box sits next to the buttons.",
  "settings.names.heading": "Note names",
  "settings.names.text":
    "How notes and chords are named on every page. “B and B♭” is the English way. “H and B” is the German and Nordic way, where B♭ is called B and B is called H. “Do Re Mi” is fixed do: Do Re Mi Fa Sol La Si. The notes stay the same, only their names change, and chord symbols are still typed with English names.",
  "settings.names.legend": "Names",
  "settings.names.english": "B and B♭",
  "settings.names.german": "H and B",
  "settings.language.heading": "Language",
  "settings.language.text":
    "The language of the app. Not every page is translated yet. The choice is remembered in this browser and goes with shared links.",
  "settings.language.legend": "Language",
  "settings.theme.heading": "Theme",
  "settings.theme.text": "The same switch sits at the top of every page.",

  "sound.summary": "Sound settings",
  "sound.timbre": "Sound",
  "sound.timbre.sine": "Sine",
  "sound.timbre.triangle": "Triangle",
  "sound.timbre.pluck": "Plucked",
  "sound.tempo": "Tempo {percent}%",
  "sound.volume": "Volume {percent}%",
  "sound.reset": "Reset",

  "progression.labels": "Chords as",
  "progression.labels.names": "Chord names",
  "progression.labels.nashville": "Nashville numbers",
  "scalesFit.advice.dominant7Flat9":
    "Half–whole diminished has the natural 13 and suits a dominant that resolves to major. Phrygian dominant has the ♭13 and is the sound of a V7♭9 resolving to minor. Altered adds the ♯9 and ♭5 to the ♭13 and drops the perfect fifth the chord has.",
  "scalesFit.advice.dominant7Sharp9":
    "Altered has the ♭13 and no perfect fifth, the most tense choice. Half–whole diminished keeps the perfect fifth and the natural 13, with ♭9, ♯9 and ♯11.",
} as const;

/** The key of a text. */
export type MessageKey = keyof typeof en;

/** The texts of one language: one for every key. */
export type Messages = Readonly<Record<MessageKey, string>>;
