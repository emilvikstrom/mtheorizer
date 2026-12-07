import { useEffect, useState } from "react";
import {
  DARK_QUERY,
  THEME_CHOICES,
  type ThemeChoice,
  applyTheme,
  readThemeChoice,
  saveThemeChoice,
  subscribeThemeChoice,
} from "../theme";
import { type MessageKey, t } from "../i18n";
import { OptionPicker } from "./OptionPicker";

/** The key of each choice's label. */
const LABELS: Record<ThemeChoice, MessageKey> = {
  system: "theme.system",
  light: "theme.light",
  dark: "theme.dark",
};

/**
 * Chooses the colour theme: follow the system, or light or dark. The choice is
 * remembered, and "System" follows the system when it changes while the page is open. Each
 * switch on a page needs its own `name` for its radio buttons.
 */
export function ThemeSwitch({ name = "theme" }: { name?: string }) {
  const [choice, setChoice] = useState<ThemeChoice>(readThemeChoice);
  // Another switch on the page (the header's and the settings page's) may change it.
  useEffect(() => subscribeThemeChoice(setChoice), []);

  useEffect(() => {
    applyTheme(choice);
    if (choice !== "system" || typeof matchMedia !== "function") return;
    const query = matchMedia(DARK_QUERY);
    const follow = () => applyTheme("system");
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, [choice]);

  const change = (next: ThemeChoice) => saveThemeChoice(next);

  return (
    <div className="theme-switch">
      <OptionPicker
        legend={t("theme.legend")}
        name={name}
        options={THEME_CHOICES.map((value) => ({ value, label: t(LABELS[value]) }))}
        value={choice}
        onChange={change}
      />
    </div>
  );
}
