/** Shared by the scripts that read a running server. */
export const BASE = process.env.HUB_URL ?? "http://localhost:3000";

export async function listIds(filters = []) {
  const { ids } = await (await fetch(`${BASE}/api/series?list`)).json();
  return ids.filter((id) => filters.length === 0 || filters.some((f) => id.includes(f)));
}

/** Loads series in small parallel batches. Calls back with (id, series or undefined, milliseconds, error). */
export async function eachSeries(ids, onSeries, { parallel = 6, batch = 4, refresh = false } = {}) {
  const batches = [];
  for (let i = 0; i < ids.length; i += batch) batches.push(ids.slice(i, i + batch));
  async function worker() {
    for (let group = batches.shift(); group; group = batches.shift()) {
      const started = Date.now();
      try {
        const res = await fetch(`${BASE}/api/series?ids=${group.join(",")}${refresh ? "&refresh=1" : ""}`, { signal: AbortSignal.timeout(90_000) });
        const body = await res.json();
        for (const id of group) onSeries(id, body.series?.[id], Date.now() - started, body.error);
      } catch (error) {
        for (const id of group) onSeries(id, undefined, Date.now() - started, String(error));
      }
    }
  }
  await Promise.all(Array.from({ length: parallel }, worker));
}
