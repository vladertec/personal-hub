"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useT } from "@/shared/i18n/Words";
import { LANG_COOKIE, visiblePath } from "./lang";
import type { Lang } from "./types";

export { useT };

type Theme = "dark" | "light";

interface Settings {
  theme: Theme;
  setLang: (l: Lang) => void;
  setTheme: (t: Theme) => void;
}

const SettingsContext = createContext<Settings | null>(null);
const YEAR = 365 * 86_400;

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  // Dark is the default. A script in the page head has already put the saved choice on the screen.
  const [theme, setThemeState] = useState<Theme>("dark");

  useEffect(() => {
    if (localStorage.getItem("ph.theme") === "light") setThemeState("light");
  }, []);

  const setLang = useCallback((lang: Lang) => {
    document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=${YEAR}; samesite=lax`;
    // Each language is a page of its own, so the words come with a reload.
    window.history.replaceState(null, "", visiblePath(window.location.pathname) + window.location.search);
    window.location.reload();
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    localStorage.setItem("ph.theme", next);
    document.documentElement.classList.toggle("light", next === "light");
    document.documentElement.classList.toggle("dark", next === "dark");
  }, []);

  const value = useMemo(() => ({ theme, setLang, setTheme }), [theme, setLang, setTheme]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used inside SettingsProvider");
  return ctx;
}
