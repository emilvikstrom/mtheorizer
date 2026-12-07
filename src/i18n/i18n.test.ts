import { afterEach, describe, expect, it } from "vitest";
import { en } from "./en";
import { LANGUAGES, MESSAGES, isLanguage, language, setLanguage, t } from ".";

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("translations", () => {
  const keys = Object.keys(en).sort();

  it.each(LANGUAGES)("%s has every key English has, and no others", (lang) => {
    expect(Object.keys(MESSAGES[lang]).sort()).toEqual(keys);
  });

  it.each(LANGUAGES)("%s has no empty text", (lang) => {
    for (const text of Object.values(MESSAGES[lang])) expect(text.trim()).not.toBe("");
  });

  it.each(LANGUAGES)("%s fills in the same {names} as English", (lang) => {
    for (const key of keys) {
      const k = key as keyof typeof en;
      expect([key, placeholders(MESSAGES[lang][k])]).toEqual([key, placeholders(en[k])]);
    }
  });
});

describe("t", () => {
  afterEach(() => setLanguage("en"));

  it("gives the text in the language set", () => {
    expect(language()).toBe("en");
    expect(t("tab.chords")).toBe("Chords");
    setLanguage("sv");
    expect(language()).toBe("sv");
    expect(t("tab.chords")).toBe("Ackord");
  });

  it("fills in the values, and leaves an unknown {name} as it is", () => {
    expect(t("settings.string", { number: 3 })).toBe("String 3");
    expect(t("settings.string")).toBe("String {number}");
    setLanguage("sv");
    expect(t("sound.volume", { percent: 80 })).toBe("Volym 80 %");
  });

  it("knows the languages", () => {
    expect(isLanguage("sv")).toBe(true);
    expect(isLanguage("de")).toBe(false);
    expect(isLanguage(null)).toBe(false);
  });
});
