#!/usr/bin/env node
/**
 * Asks a running server for every series and prints what came back.
 *   npm run check:sources                      all series
 *   npm run check:sources -- gscpi credit      only ids that contain one of these
 * Exits with 1 when a series is missing, so it can guard a deployment.
 */
import { eachSeries, listIds } from "./lib.mjs";

const wanted = await listIds(process.argv.slice(2));
const rows = [];
await eachSeries(wanted, (id, series, ms, error) => rows.push([id, series, ms, error]));

let missing = 0;
rows.sort((a, b) => wanted.indexOf(a[0]) - wanted.indexOf(b[0]));
for (const [id, s, ms, error] of rows) {
  const n = s?.observations?.length ?? 0;
  if (n === 0) missing++;
  const last = s?.observations?.at(-1);
  const flags = [s?.stale && "OLD COPY", s?.via && `via ${s.via.name}`, s?.freshness !== "current" && s?.freshness].filter(Boolean).join(", ");
  console.log(
    n === 0
      ? `MISSING  ${id}  ${s?.error ?? error ?? "no data"}`
      : `${id.padEnd(30)} ${String(n).padStart(6)}  ${s.observations[0][0]} .. ${last[0]}  ${String(last[1]).padStart(14)}  ${s.unit.slice(0, 34).padEnd(34)} ${String(ms).padStart(6)} ms  ${flags}`,
  );
}
console.log(`\n${rows.length - missing} of ${rows.length} series loaded.`);
process.exitCode = missing > 0 ? 1 : 0;
