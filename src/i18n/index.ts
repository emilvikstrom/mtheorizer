import { en, type MessageKey, type Messages } from "./en";
import { sv } from "./sv";

export type { MessageKey, Messages } from "./en";

/** The languages of the interface. English is the default. */
export const LANGUAGES = ["en", "sv"] as const;
export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = "en";

/** Each language's name in itself, as the language picker shows it. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: "English",
  sv: "Svenska",
};

export const MESSAGES: Record<Language, Messages> = { en, sv };

export const isLanguage = (value: string | null | undefined): value is Language =>
  (LANGUAGES as readonly string[]).includes(value ?? "");

let active: Language = DEFAULT_LANGUAGE;

/** Sets the language `t()` uses. Call it before anything is drawn. */
export function setLanguage(language: Language): void {
  active = language;
}

/** The language `t()` uses now. */
export function language(): Language {
  return active;
}

/**
 * The text for `key` in the language set now, with each `{name}` replaced by `values[name]`.
 * A text missing in a language (which the tests rule out) falls back to English.
 */
export function t(key: MessageKey, values: Readonly<Record<string, string | number>> = {}): string {
  const text = MESSAGES[active][key] ?? en[key];
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
}
