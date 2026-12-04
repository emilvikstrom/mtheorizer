import { describe, expect, it, vi } from "vitest";
import { MIXUP_LOG_KEY, loadMixupLog, saveMixupLog } from "./listeningLog";

describe("the stored log of listening mix-ups", () => {
  it("is empty when nothing is stored", () => {
    expect(loadMixupLog()).toEqual([]);
  });

  it("comes back as it was saved, and goes when emptied", () => {
    const log = [{ played: "minor7", heard: "halfDiminished7", count: 2 }] as const;
    saveMixupLog(log);
    expect(loadMixupLog()).toEqual(log);
    saveMixupLog([]);
    expect(window.localStorage.getItem(MIXUP_LOG_KEY)).toBeNull();
  });

  it.each(["not json", "{}", "42"])("reads %s as an empty log", (text) => {
    window.localStorage.setItem(MIXUP_LOG_KEY, text);
    expect(loadMixupLog()).toEqual([]);
  });

  it("copes with storage that is blocked", () => {
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(loadMixupLog()).toEqual([]);
    spy.mockRestore();
  });
});
