import "server-only";
import { andon } from "./andon";
import { arena } from "./arena";
import { browserUse } from "./browser-use";
import { cognition } from "./cognition";
import { epoch } from "./epoch";
import { modelsDev } from "./models-dev";
import { openrouter } from "./openrouter";
import { scale } from "./scale";
import { tau } from "./tau";
import { terminalBench } from "./terminal-bench";
import type { Reader } from "./types";
import { vals } from "./vals";

/** Every page the hub reads. A later reader wins where two of them give the same fact about a model. */
export const READERS: Reader[] = [...epoch, ...modelsDev, ...openrouter, ...vals, ...terminalBench, ...scale, ...arena, ...tau, ...browserUse, ...cognition, ...andon];

export type { Fact, Reader, Reading } from "./types";
