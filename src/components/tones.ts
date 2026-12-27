import type { CSSProperties } from "react";

/** One fixed colour per topic. The values live in globals.css, one per theme. */
export const TONES = ["technology", "markets", "economy", "jobs", "prices", "risk", "trade", "metals", "geopolitics", "luxury", "crypto", "neutral"] as const;
export type Tone = (typeof TONES)[number];

export const toneVar = (tone: Tone) => `var(--tone-${tone})`;

/** Makes `var(--tone)` this topic's colour for everything inside. */
export const toneStyle = (tone: Tone) => ({ "--tone": toneVar(tone) }) as CSSProperties;
