"use client";

import type { ReactNode } from "react";
import { ENGLISH } from "../english";
import { WordsContext } from "../Words";

export default function English({ children }: { children: ReactNode }) {
  return <WordsContext.Provider value={ENGLISH}>{children}</WordsContext.Provider>;
}
