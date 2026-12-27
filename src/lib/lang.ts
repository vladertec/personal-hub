import type { Lang } from "./types";

export const LANGS: Lang[] = ["en", "uk", "ru"];
/** Chosen language. A cookie, because the server has to know it before it answers. */
export const LANG_COOKIE = "ph.lang";

export const isLang = (value: string | null | undefined): value is Lang => LANGS.includes(value as Lang);

/** The saved language, else the first one the browser asks for that the hub speaks. */
export function pickLang(saved: string | undefined, accept: string | null): Lang {
  if (isLang(saved)) return saved;
  const wanted = (accept ?? "")
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { lang: tag.slice(0, 2).toLowerCase(), q: q === undefined ? 1 : Number(q) || 0 };
    })
    .sort((a, b) => b.q - a.q);
  return wanted.map((w) => w.lang).find(isLang) ?? "en";
}

/** The address as the reader sees it. While a page is built, its path still starts with the language. */
export const visiblePath = (pathname: string): string => pathname.replace(/^\/(?:en|uk|ru)(?=\/|$)/, "") || "/";
