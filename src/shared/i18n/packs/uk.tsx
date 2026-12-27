"use client";

import type { ReactNode } from "react";
import series from "../series.uk.json";
import { translator } from "../translate";
import words from "../uk.json";
import { WordsContext } from "../Words";

const UKRAINIAN = translator("uk", words, series);

export default function Ukrainian({ children }: { children: ReactNode }) {
  return <WordsContext.Provider value={UKRAINIAN}>{children}</WordsContext.Provider>;
}
