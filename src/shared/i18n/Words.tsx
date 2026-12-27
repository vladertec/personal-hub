"use client";

import dynamic from "next/dynamic";
import { createContext, useContext, type ComponentType, type ReactNode } from "react";
import type { Lang } from "@/lib/types";
import type { Translator } from "./translate";

export const WordsContext = createContext<Translator | null>(null);

type Pack = ComponentType<{ children: ReactNode }>;

/** One file per language, so a reader downloads only the words they read. */
const PACKS: Record<Lang, Pack> = {
  en: dynamic(() => import("./packs/en")),
  uk: dynamic(() => import("./packs/uk")),
  ru: dynamic(() => import("./packs/ru")),
};

export function Words({ lang, children }: { lang: Lang; children: ReactNode }) {
  const Pack = PACKS[lang];
  return <Pack>{children}</Pack>;
}

/** Translation helpers in the language of the page. */
export function useT(): Translator {
  const words = useContext(WordsContext);
  if (!words) throw new Error("useT must be used inside Words");
  return words;
}
