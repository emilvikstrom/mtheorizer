import { afterEach, describe, expect, it } from "vitest";
import {
  type Note,
  buildChord,
  formatNote,
  inEnglish,
  LETTERS,
  note,
  noteNameIn,
  parseNote,
  setNoteNaming,
  spellingsOf,
} from ".";

const ALL_SPELLINGS: Note[] = Array.from({ length: 12 }, (_, pc) => spellingsOf(pc)).flat();

afterEach(() => setNoteNaming("english"));

describe("noteNameIn", () => {
  it("keeps the English names as they were, for every spelling of all 12 pitch classes", () => {
    for (const n of ALL_SPELLINGS) {
      const name = noteNameIn(n, "english");
      expect(name).toMatch(new RegExp(`^${n.letter}[♯♭𝄪𝄫]*$`, "u"));
      expect(parseNote(name.replaceAll("♯", "#").replaceAll("♭", "b"))).toEqual(n);
    }
    expect(noteNameIn(note("B", -1), "english")).toBe("B♭");
  });

  it.each([
    [note("B"), "H"],
    [note("B", -1), "B"],
    [note("B", 1), "His"],
    [note("B", 2), "Hisis"],
    [note("B", -2), "Heses"],
    [note("A", 1), "A♯"],
    [note("E", -1), "E♭"],
    [note("C"), "C"],
  ])("names %o as %s in the German and Nordic way", (n, name) => {
    expect(noteNameIn(n, "german")).toBe(name);
  });

  it("changes only the B's in the German way, for every spelling of all 12 pitch classes", () => {
    for (const n of ALL_SPELLINGS) {
      if (n.letter === "B") expect(noteNameIn(n, "german")).toMatch(/^(H|B|His|Hisis|Heses)$/);
      else expect(noteNameIn(n, "german")).toBe(noteNameIn(n, "english"));
    }
  });

  it("gives every letter its fixed-do syllable and keeps the accidental", () => {
    expect(LETTERS.map((letter) => noteNameIn(note(letter), "solfege"))).toEqual([
      "Do",
      "Re",
      "Mi",
      "Fa",
      "Sol",
      "La",
      "Si",
    ]);
    for (const n of ALL_SPELLINGS) {
      const english = noteNameIn(n, "english");
      expect(noteNameIn(n, "solfege").endsWith(english.slice(1))).toBe(true);
    }
    expect(noteNameIn(note("F", 1), "solfege")).toBe("Fa♯");
    expect(noteNameIn(note("B", -1), "solfege")).toBe("Si♭");
  });
});

describe("the naming on the page", () => {
  it("names notes and chord symbols in the chosen way, and in English on request", () => {
    const bFlat7 = () => buildChord(note("B", -1), "dominant7");
    setNoteNaming("german");
    expect(formatNote(note("B", -1))).toBe("B");
    expect(bFlat7().symbol).toBe("B7");
    expect(bFlat7().tones.map((t) => formatNote(t.note))).toEqual(["B", "D", "F", "A♭"]);
    expect(inEnglish(() => bFlat7().symbol)).toBe("B♭7");
    expect(formatNote(note("B"))).toBe("H");
    setNoteNaming("solfege");
    expect(buildChord(note("D"), "minor").symbol).toBe("Rem");
  });
});
