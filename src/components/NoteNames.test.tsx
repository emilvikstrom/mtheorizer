import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "../App";

describe("note names", () => {
  it("names B♭ as B the German and Nordic way and remembers it, without it in the address", async () => {
    window.location.hash = "#/Bb/dominant7";
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("B♭ dominant seventh");

    await user.click(screen.getByRole("tab", { name: "Settings" }));
    await user.click(screen.getByRole("radio", { name: "H and B" }));
    expect(window.location.hash).toBe("#/settings");
    await user.click(screen.getByRole("tab", { name: "Chords" }));
    expect(window.location.hash).toBe("#/Bb/major?with=7");
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("B dominant seventh");
    // The tones: B, D, F, A♭; and B natural is H.
    expect(screen.getByRole("img", { name: /Piano keyboard/ })).toHaveAccessibleName(/B, D, F, A♭/);
    // The symbol to edit stays in English, where B is B natural.
    expect(screen.getByRole("textbox", { name: "Chord symbol" })).toHaveValue("B♭7");

    unmount();
    window.location.hash = "#/B/major";
    render(<App />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("H major");
  });

  it("opens a link with fixed-do names, remembers them and drops them from the address", () => {
    window.location.hash = "#/D/minor?names=do";
    render(<App />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Re minor");
    expect(screen.getByRole("img", { name: /Piano keyboard/ })).toHaveAccessibleName(/Re, Fa, La/);
    expect(window.location.hash).toBe("#/D/minor");
    expect(window.localStorage.getItem("mtheorizer.noteNames")).toBe("solfege");
  });
});
