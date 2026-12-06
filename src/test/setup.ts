import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { setNoteNaming } from "../theory";
import { forgetUnsavedSettings } from "../storage";

afterEach(() => {
  cleanup();
  // Routes live in the URL and localStorage, which outlive a test.
  window.history.replaceState(null, "", "/");
  window.localStorage.clear();
  forgetUnsavedSettings();
  setNoteNaming("english");
});
