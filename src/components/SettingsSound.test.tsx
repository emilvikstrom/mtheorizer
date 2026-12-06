import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Settings } from "./Settings";

vi.mock("../audio/playback", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../audio/playback")>()),
  audioSupported: () => true,
}));

describe("the settings page's sound", () => {
  it("shows the sound settings open, under a heading of their own", () => {
    render(<Settings />);
    expect(screen.getByRole("heading", { level: 2, name: "Sound" })).toBeInTheDocument();
    const box = screen.getByText("Sound settings").closest("details");
    expect(box).toHaveAttribute("open");
    expect(screen.getByRole("combobox", { name: "Sound" })).toBeInTheDocument();
  });
});
