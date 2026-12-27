"use client";

import { Moon, Sun } from "lucide-react";
import { useSettings, useT } from "@/lib/settings";
import type { Lang } from "@/lib/types";

const LANGS: { id: Lang; label: string; name: string }[] = [
  { id: "en", label: "EN", name: "English" },
  { id: "uk", label: "UA", name: "Українська" },
  { id: "ru", label: "RU", name: "Русский" },
];
const THEMES = ["dark", "light"] as const;

const group = "flex rounded-lg border border-border bg-panel p-0.5 text-xs";
const item = "flex items-center justify-center gap-1 rounded-md px-2 transition-colors duration-150";

/** Language and theme. Compact in the top bar, larger targets in the phone drawer. */
export function Preferences({ large = false }: { large?: boolean }) {
  const { t, lang } = useT();
  const { setLang, theme, setTheme } = useSettings();
  const size = large ? "min-h-10 flex-1" : "min-h-7";

  return (
    <div className={`flex gap-2 ${large ? "flex-col" : "items-center"}`}>
      <div className={group} role="group" aria-label={t("language")}>
        {LANGS.map((l) => (
          <button
            key={l.id}
            type="button"
            lang={l.id}
            aria-label={`${l.label}, ${l.name}`}
            aria-pressed={lang === l.id}
            onClick={() => setLang(l.id)}
            className={`${item} ${size} ${lang === l.id ? "bg-panel-2 text-text" : "text-muted hover:text-text"}`}
          >
            {l.label}
          </button>
        ))}
      </div>
      <div className={group} role="group" aria-label={t("theme")}>
        {THEMES.map((id) => {
          const name = t(id === "dark" ? "theme.dark" : "theme.light");
          return (
            <button
              key={id}
              type="button"
              aria-label={name}
              aria-pressed={theme === id}
              title={name}
              onClick={() => setTheme(id)}
              className={`${item} ${size} ${theme === id ? "bg-panel-2 text-text" : "text-muted hover:text-text"}`}
            >
              {id === "dark" ? <Moon size={14} aria-hidden /> : <Sun size={14} aria-hidden />}
              {large && name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
