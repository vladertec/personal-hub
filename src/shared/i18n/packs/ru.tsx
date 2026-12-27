"use client";

import type { ReactNode } from "react";
import series from "../series.ru.json";
import { translator } from "../translate";
import words from "../ru.json";
import { WordsContext } from "../Words";

const RUSSIAN = translator("ru", words, series);

export default function Russian({ children }: { children: ReactNode }) {
  return <WordsContext.Provider value={RUSSIAN}>{children}</WordsContext.Provider>;
}
