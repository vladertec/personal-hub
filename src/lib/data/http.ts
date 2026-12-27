const TIMEOUT_MS = 9_000;

/** Failures that a second try can fix. A 404 or a 403 is an answer, not a glitch. */
class HttpError extends Error {
  constructor(
    readonly status: number,
    url: string,
    /** How long the publisher asks to wait. */
    readonly waitMs = 0,
  ) {
    super(`HTTP ${status} from ${new URL(url).hostname}`);
  }
  get retryable() {
    return this.status === 408 || this.status === 425 || this.status === 429 || this.status >= 500;
  }
}

const active = new Map<string, number>();
const queues = new Map<string, (() => void)[]>();
const MAX_PER_HOST = 6;
/** FRED asks for restraint and leaves some servers without any answer. After one such silence nobody waits for it again until the pause is over. */
const CAREFUL: Record<string, { atOnce: number; pauseMs: number }> = { "fred.stlouisfed.org": { atOnce: 2, pauseMs: 10 * 60_000 } };
const silentUntil = new Map<string, number>();

/** A few calls at a time to one publisher, so a full page does not look like a flood. */
async function withHostSlot<T>(url: string, fn: () => Promise<T>): Promise<T> {
  const host = new URL(url).hostname;
  if ((active.get(host) ?? 0) >= (CAREFUL[host]?.atOnce ?? MAX_PER_HOST)) {
    await new Promise<void>((resolve) => {
      const queue = queues.get(host) ?? [];
      queue.push(resolve);
      queues.set(host, queue);
    });
  } else {
    active.set(host, (active.get(host) ?? 0) + 1);
  }
  try {
    return await fn();
  } finally {
    const next = queues.get(host)?.shift();
    if (next) next();
    else active.set(host, Math.max(0, (active.get(host) ?? 1) - 1));
  }
}

/** Node only says "fetch failed". Why it failed stands one level deeper. */
function withReason(error: unknown, url: string): unknown {
  const cause = error instanceof TypeError ? (error.cause as { code?: string; message?: string } | undefined) : undefined;
  return cause ? new Error(`${new URL(url).hostname}: ${cause.code ?? cause.message}`, { cause: error }) : error;
}

async function fetchOnce(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(timeoutMs) }).catch((error) => {
    throw withReason(error, url);
  });
  if (!res.ok) throw new HttpError(res.status, url, (Number(res.headers.get("retry-after")) || 0) * 1000);
  return res;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Up to three tries inside one time budget, with a growing pause between them.
 * The budget matters more than the count: a serverless route has to answer in time.
 */
async function request<T>(url: string, init: RequestInit, budgetMs: number, read: (res: Response) => Promise<T>): Promise<T> {
  const host = new URL(url).hostname;
  return withHostSlot(url, async () => {
    if ((silentUntil.get(host) ?? 0) > Date.now()) throw new Error(`${host} does not answer`);
    const started = Date.now();
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      const remain = budgetMs - (Date.now() - started);
      if (attempt > 0 && remain < 1_500) break;
      try {
        return await read(await fetchOnce(url, init, remain));
      } catch (err) {
        lastError = err;
        if (attempt === 2 || (err instanceof HttpError && !err.retryable)) break;
        const pause = Math.max(250 * 3 ** attempt, err instanceof HttpError ? err.waitMs : 0);
        if (pause > budgetMs - (Date.now() - started) - 1_500) break;
        await wait(pause);
      }
    }
    if (CAREFUL[host] && !(lastError instanceof HttpError)) silentUntil.set(host, Date.now() + CAREFUL[host].pauseMs);
    throw lastError;
  });
}

export async function fetchText(url: string, init: RequestInit = {}, budgetMs = TIMEOUT_MS): Promise<string> {
  return request(url, init, budgetMs, (res) => res.text());
}

export async function fetchBytes(url: string, init: RequestInit = {}, budgetMs = TIMEOUT_MS): Promise<ArrayBuffer> {
  return request(url, init, budgetMs, (res) => res.arrayBuffer());
}

export async function fetchJson<T>(url: string, init: RequestInit = {}, budgetMs = TIMEOUT_MS): Promise<T> {
  return JSON.parse(await fetchText(url, init, budgetMs)) as T;
}

/** Splits one CSV line. Handles quoted fields with commas and doubled quotes. */
export function splitCsvLine(line: string, delimiter = ","): string[] {
  const out: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) {
      out.push(field);
      field = "";
    } else field += ch;
  }
  out.push(field);
  return out;
}

/** Minimal RFC-4180 CSV parser (handles quoted fields with commas, quotes and line breaks). */
export function parseCsv(text: string, delimiter = ","): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }

  const [header, ...body] = rows.filter((r) => r.length > 1 || r[0] !== "");
  if (!header) return [];
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}
