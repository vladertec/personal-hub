import type { Lang } from "./types";

export const LANGS: Lang[] = ["en", "uk", "ru"];
/** Chosen language. A cookie, because the server has to know it before it answers. */
export const LANG_COOKIE = "ph.lang";

export const isLang = (value: string | null | undefined): value is Lang => LANGS.includes(value as Lang);

/** The saved choice. Everybody else starts in English, whatever their browser or country. */
export const pickLang = (saved: string | undefined): Lang => (isLang(saved) ? saved : "en");

/** The address as the reader sees it. While a page is built, its path still starts with the language. */
export const visiblePath = (pathname: string): string => pathname.replace(/^\/(?:en|uk|ru)(?=\/|$)/, "") || "/";
