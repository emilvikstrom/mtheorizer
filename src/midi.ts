/**
 * MIDI input, in two layers. This file is the pure part: reading raw messages and
 * keeping track of which notes are held. `midiAccess.ts` is the thin browser wrapper.
 */

/** A note on or off message. Other messages (clock, controllers, pitch bend) are ignored. */
export interface MidiNoteMessage {
  readonly type: "on" | "off";
  /** MIDI note number, 0–127. Middle C is 60. */
  readonly note: number;
  readonly channel: number;
}

const NOTE_OFF = 0x80;
const NOTE_ON = 0x90;

/**
 * Reads one raw MIDI message. A note on with velocity 0 is a note off, which is how
 * many keyboards release keys. Returns undefined for anything that is not a note.
 */
export function parseMidiMessage(data: ArrayLike<number>): MidiNoteMessage | undefined {
  if (data.length < 3) return undefined;
  const status = data[0]!;
  const note = data[1]!;
  const velocity = data[2]!;
  if (note > 127) return undefined;
  const kind = status & 0xf0;
  const channel = status & 0x0f;
  if (kind === NOTE_OFF) return { type: "off", note, channel };
  if (kind === NOTE_ON) return { type: velocity === 0 ? "off" : "on", note, channel };
  return undefined;
}

/**
 * The keys that are down now, and the chord to show. The chord is the notes of the
 * latest group of keys played together: it stays on screen after the keys are
 * released and is replaced when the next key goes down with all keys up.
 */
export interface HeldNotes {
  readonly down: readonly number[];
  readonly shown: readonly number[];
}

export const NO_HELD_NOTES: HeldNotes = { down: [], shown: [] };

export function applyNote(state: HeldNotes, message: MidiNoteMessage): HeldNotes {
  const { note } = message;
  if (message.type === "off") {
    return state.down.includes(note)
      ? { ...state, down: state.down.filter((n) => n !== note) }
      : state;
  }
  const fresh = state.down.length === 0;
  const shown = fresh ? [] : state.shown;
  return {
    down: state.down.includes(note) ? state.down : [...state.down, note],
    shown: shown.includes(note) ? shown : [...shown, note].sort((a, b) => a - b),
  };
}

// --- Playing what is played ------------------------------------------------------

/** A message that changes what sounds: a key with how hard it was struck, or the sustain pedal. */
export type MidiEvent =
  | { readonly type: "on"; readonly note: number; readonly velocity: number }
  | { readonly type: "off"; readonly note: number }
  | { readonly type: "pedal"; readonly down: boolean };

const CONTROL_CHANGE = 0xb0;
/** Controller 64 is the sustain (damper) pedal: 64 or more is down. */
const SUSTAIN_PEDAL = 64;

/** Reads a note on (with its velocity, 1–127), a note off or the sustain pedal; undefined otherwise. */
export function parseMidiEvent(data: ArrayLike<number>): MidiEvent | undefined {
  if (data.length < 3) return undefined;
  const kind = data[0]! & 0xf0;
  if (kind === CONTROL_CHANGE) {
    return data[1] === SUSTAIN_PEDAL ? { type: "pedal", down: data[2]! >= 64 } : undefined;
  }
  const note = parseMidiMessage(data);
  if (!note) return undefined;
  return note.type === "on"
    ? { type: "on", note: note.note, velocity: Math.min(127, data[2]!) }
    : { type: "off", note: note.note };
}

/** The keys held down, whether the pedal is down, and the notes that ring. */
export interface LiveState {
  readonly down: readonly number[];
  readonly pedal: boolean;
  /** Notes sounding: held by a key, or by the pedal after the key was let go. */
  readonly ringing: readonly number[];
}

export const SILENCE: LiveState = { down: [], pedal: false, ringing: [] };

/** What to do with the sound after an event: notes to start (with their velocity) and to stop. */
export interface LiveChange {
  readonly state: LiveState;
  readonly start: readonly { readonly note: number; readonly velocity: number }[];
  readonly stop: readonly number[];
}

/**
 * How the sound follows the keyboard, as on a piano: a key starts its note (struck again, it stops
 * and starts again), a released key stops it unless the pedal is down, and lifting the pedal stops
 * every note whose key is up.
 */
export function applyLive(state: LiveState, event: MidiEvent): LiveChange {
  switch (event.type) {
    case "on": {
      const again = state.ringing.includes(event.note);
      return {
        state: {
          ...state,
          down: state.down.includes(event.note) ? state.down : [...state.down, event.note],
          ringing: again ? state.ringing : [...state.ringing, event.note],
        },
        start: [{ note: event.note, velocity: event.velocity }],
        stop: again ? [event.note] : [],
      };
    }
    case "off": {
      const down = state.down.filter((n) => n !== event.note);
      if (state.pedal || !state.ringing.includes(event.note)) {
        return { state: { ...state, down }, start: [], stop: [] };
      }
      return {
        state: { ...state, down, ringing: state.ringing.filter((n) => n !== event.note) },
        start: [],
        stop: [event.note],
      };
    }
    case "pedal": {
      if (event.down) return { state: { ...state, pedal: true }, start: [], stop: [] };
      const stop = state.ringing.filter((n) => !state.down.includes(n));
      return {
        state: { ...state, pedal: false, ringing: state.ringing.filter((n) => !stop.includes(n)) },
        start: [],
        stop,
      };
    }
  }
}
