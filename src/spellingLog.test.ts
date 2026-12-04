import { describe, expect, it, vi } from "vitest";
import { SPELLING_LOG_KEY, loadSpellingLog, saveSpellingLog } from "./spellingLog";

describe("the stored log of spellings answered wrong", () => {
  it("is empty when nothing is stored", () => {
    expect(loadSpellingLog()).toEqual([]);
  });

  it("comes back as it was saved, and goes when emptied", () => {
    saveSpellingLog(["chord:Eb:minor7", "scale:F#:dorian"]);
    expect(loadSpellingLog()).toEqual(["chord:Eb:minor7", "scale:F#:dorian"]);
    saveSpellingLog([]);
    expect(window.localStorage.getItem(SPELLING_LOG_KEY)).toBeNull();
  });

  it.each(["not json", "{}", "42"])("reads %s as an empty log", (text) => {
    window.localStorage.setItem(SPELLING_LOG_KEY, text);
    expect(loadSpellingLog()).toEqual([]);
  });

  it("drops unknown questions and repeated ones", () => {
    window.localStorage.setItem(
      SPELLING_LOG_KEY,
      JSON.stringify(["chord:Eb:minor7", "chord:H:minor7", "chord:Eb:minor7", 3]),
    );
    expect(loadSpellingLog()).toEqual(["chord:Eb:minor7"]);
  });

  it("copes with storage that is blocked", () => {
    const get = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const set = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(loadSpellingLog()).toEqual([]);
    expect(() => saveSpellingLog(["chord:Eb:minor7"])).not.toThrow();
    get.mockRestore();
    set.mockRestore();
  });
});
