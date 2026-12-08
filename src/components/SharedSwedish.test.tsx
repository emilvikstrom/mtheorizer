import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { setLanguage } from "../i18n";
import { englishIn } from "../test/english";
import { CHORD_QUALITIES, type ChordQualityId, buildChord, scaleOnPitchClass } from "../theory";
import { ChordInfo } from "./ChordInfo";
import { RootPicker } from "./RootPicker";
import { ScaleInfo } from "./ScaleInfo";
import { ToneDisplayPicker } from "./ToneDisplayPicker";
import { ToneLegend } from "./ToneLegend";

// The play buttons only show where Web Audio exists, which jsdom lacks.
vi.mock("../audio/playback", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../audio/playback")>()),
  audioSupported: () => true,
  playNotes: vi.fn(() => 0),
}));

/** The parts of the chord page that every tab shares, from a link in a language. */
function chordPage(lang: "en" | "sv", settings = "") {
  window.history.replaceState(null, "", `#/C/major?${settings}lang=${lang}`);
  const { container } = render(<App />);
  const part = (selector: string) => {
    const el = container.querySelector(selector);
    if (!el) throw new Error(`no ${selector}`);
    return el;
  };
  return {
    play: screen.getAllByRole("group", { name: lang === "sv" ? "Lyssna" : "Listen" })[0]!,
    share: part(".share"),
    piano: () => part(".piano svg"),
    neck: () => part(".fretboard"),
    notation: part(".notation"),
    saved: part(".saved"),
    labels: part(".tone-display"),
  };
}

// Names from the theory module stay English until X-16d2.
const THEORY = ["C major", "Guitar", "guitar"];

describe("the shared parts in Swedish (X-16d1)", () => {
  it("leave no English in the play and share buttons, the piano, the staff and the saved choices", () => {
    const page = chordPage("sv");
    for (const part of [page.play, page.share, page.piano(), page.notation, page.saved]) {
      expect(englishIn(part, THEORY)).toEqual([]);
    }
    expect(
      screen.getByRole("button", { name: "Spela ackordet: C major, samtidigt" }),
    ).toBeVisible();
    expect(screen.getByRole("img", { name: /^Piano som visar C major: C, E, G/ })).toBeVisible();
  });

  it("leave no English on the guitar neck", () => {
    expect(englishIn(chordPage("sv", "on=guitar&").neck(), THEORY)).toEqual([]);
    expect(screen.getByRole("button", { name: "Nästa grepp" })).toBeVisible();
  });

  it("are found by the check in English", () => {
    const page = chordPage("en");
    for (const part of [page.play, page.share, page.piano(), page.notation, page.saved]) {
      expect(englishIn(part, THEORY)).not.toEqual([]);
    }
  });

  it("leave no English in the labels picker, also with the notes to reveal", () => {
    setLanguage("sv");
    const { container } = render(
      <ToneDisplayPicker
        value="none"
        onChange={() => {}}
        revealed={false}
        onToggleReveal={() => {}}
      />,
    );
    expect(englishIn(container)).toEqual([]);
    expect(screen.getByRole("button", { name: "Visa tonerna" })).toBeVisible();
  });

  it("leave no English in the colour key and the root picker", () => {
    setLanguage("sv");
    const { container } = render(
      <>
        <ToneLegend bass shared over="C7" />
        <RootPicker value={0} onChange={() => {}} />
      </>,
    );
    expect(englishIn(container)).toEqual([]);
    expect(container).toHaveTextContent("Ton i C7");
  });

  it("leave no English around the notes of a chord and a scale, apart from the theory's names", () => {
    setLanguage("sv");
    const optional = (Object.keys(CHORD_QUALITIES) as ChordQualityId[]).find((id) =>
      CHORD_QUALITIES[id].tones.some((tone) => tone.optional),
    );
    expect(optional).toBeDefined();
    const chord = buildChord({ letter: "C", accidental: 0 }, optional!);
    const scale = scaleOnPitchClass(0, "major");
    const { container } = render(
      <>
        <ChordInfo chord={chord} />
        <ScaleInfo scale={scale} />
      </>,
    );
    for (const el of container.querySelectorAll(
      ".tone__semitones, .tone__optional, .tone__degree",
    )) {
      expect(englishIn(el)).toEqual([]);
    }
    expect(screen.getByRole("list", { name: "Tonerna i ackordet" })).toBeVisible();
    expect(container).toHaveTextContent("Utelämnas ofta");
    expect(screen.getByRole("list", { name: "Tonerna i skalan" })).toBeVisible();
  });
});
