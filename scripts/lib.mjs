/** Shared by the scripts that read a running server. */
import { createHmac, randomBytes } from "node:crypto";

export const BASE = process.env.HUB_URL ?? "http://localhost:3000";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Without the file the server runs without a password as well.
}

/** The cookie of somebody who has logged in, signed with the server's own secret. Same rules as in src/lib/session.ts. */
export function sessionCookie(issuedAt = Date.now()) {
  const { HUB_SESSION_SECRET: secret, HUB_PASSWORD_HASH: hash } = process.env;
  const part = `${issuedAt.toString(36)}.${randomBytes(16).toString("base64url")}`;
  const mark = createHmac("sha256", `${secret}\n${hash}`).update(`personal-hub session v1 ${part}`).digest("base64url");
  return { name: BASE.startsWith("https:") ? "__Host-ph.session" : "ph.session", value: `${part}.${mark}` };
}

/** One question to the server, as somebody who has logged in. */
export function ask(path, init = {}) {
  const { name, value } = sessionCookie();
  return fetch(BASE + path, { ...init, headers: { ...init.headers, cookie: `${name}=${value}` } });
}

export async function listIds(filters = []) {
  const { ids } = await (await ask("/api/series?list")).json();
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
        const res = await ask(`/api/series?ids=${group.join(",")}${refresh ? "&refresh=1" : ""}`, { signal: AbortSignal.timeout(90_000) });
        const body = await res.json();
        for (const id of group) onSeries(id, body.series?.[id], Date.now() - started, body.error);
      } catch (error) {
        for (const id of group) onSeries(id, undefined, Date.now() - started, String(error));
      }
    }
  }
  await Promise.all(Array.from({ length: parallel }, worker));
}
