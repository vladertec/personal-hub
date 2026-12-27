"use client";

import { useApi } from "@/lib/hooks";
import type { PulseResponse } from "../domain/pulseResponse";

/** Every page reads the same answer, so the pages can never contradict each other. */
export const usePulse = () => useApi<PulseResponse & { stale: boolean }>("/api/pulse");
