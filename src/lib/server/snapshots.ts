import "server-only";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Observation } from "@/lib/types";

/**
 * Last known good copies that ship with the deployment (`npm run snapshot`).
 * They answer only when the publisher, its mirror and every cache have failed,
 * and the response is marked stale with the date the copy was made.
 */
export interface Snapshot {
  id: string;
  savedAt: string;
  observations: Observation[];
}

const DIR = path.join(process.cwd(), "data", "snapshots");

export function snapshotFile(id: string): string {
  return `${createHash("sha1").update(id).digest("hex").slice(0, 20)}.json`;
}

export async function readSnapshot(id: string): Promise<Snapshot | null> {
  try {
    const snapshot = JSON.parse(await readFile(path.join(DIR, snapshotFile(id)), "utf8")) as Snapshot;
    return snapshot.id === id && snapshot.observations.length > 0 ? snapshot : null;
  } catch {
    return null;
  }
}
