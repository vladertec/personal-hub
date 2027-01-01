const TIMEOUT_MS = 9_000;

/** Failures that a second try can fix. A 404 or a 403 is an answer, not a glitch. */
export class HttpError extends Error {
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
/**
 * Publishers that ask for restraint. After one failure nobody asks them again until the pause is over.
 * FRED leaves some servers without any answer; an error it does send may pass at once. The OECD counts
 * the calls of an hour, and asking again during its outage would only close the door for longer.
 */
const CAREFUL: Record<string, { atOnce: number; pauseMs: number; afterErrors?: boolean }> = {
  "fred.stlouisfed.org": { atOnce: 2, pauseMs: 10 * 60_000 },
  "sdmx.oecd.org": { atOnce: 1, pauseMs: 10 * 60_000, afterErrors: true },
};
/** Any other host gets a short rest after this many failures in a row, so that a list of sixty shares does not wait for each of them. */
const FAILURES_IN_A_ROW = 5;
const REST_MS = 30_000;
/** A publisher that asks to wait is left alone for that long, within reason. */
const LONGEST_WAIT_MS = 60 * 60_000;
const failuresInARow = new Map<string, number>();
const silentUntil = new Map<string, number>();

function noteFailure(host: string, error: unknown) {
  // "Not found" is an answer. A dead line, a server error and "too many requests" are not.
  if (error instanceof HttpError && !error.retryable) return void failuresInARow.delete(host);
  const count = (failuresInARow.get(host) ?? 0) + 1;
  const careful = CAREFUL[host];
  const rest = careful && (careful.afterErrors || !(error instanceof HttpError)) ? careful.pauseMs : count >= FAILURES_IN_A_ROW ? REST_MS : 0;
  const pause = Math.max(rest, error instanceof HttpError ? Math.min(error.waitMs, LONGEST_WAIT_MS) : 0);
  failuresInARow.set(host, pause ? 0 : count);
  if (pause) silentUntil.set(host, Date.now() + pause);
}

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

/**
 * Runs `work` until the time is up, and then fails whatever it is doing. The clock is our own: in Node a body
 * that stops halfway can outlive AbortSignal.timeout, and whoever waits for it would wait for ever.
 */
export async function inTime<T>(url: string, ms: number, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${new URL(url).hostname}: no answer in ${Math.round(ms / 1000)} s`));
      controller.abort();
    }, ms);
  });
  try {
    return await Promise.race([work(controller.signal), late]);
  } catch (error) {
    throw withReason(error, url);
  } finally {
    clearTimeout(timer);
  }
}

/** One call with its answer read to the end. */
const fetchOnce = <T>(url: string, init: RequestInit, timeoutMs: number, read: (res: Response) => Promise<T>): Promise<T> =>
  inTime(url, timeoutMs, async (signal) => {
    const res = await fetch(url, { ...init, cache: "no-store", signal });
    if (!res.ok) throw new HttpError(res.status, url, askedPause(res.headers.get("retry-after")));
    return read(res);
  });

/** "Retry-After" is a number of seconds or a date. */
export function askedPause(header: string | null, now = Date.now()): number {
  if (!header) return 0;
  const seconds = Number(header);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - now;
  return ms > 0 ? ms : 0;
}

/** 0.25, 0.75, 2.25 seconds and so on, each up to half longer, so that many callers do not come back at the same moment. */
export const growingPause = (attempt: number, first = 250) => first * 3 ** attempt * (1 + Math.random() / 2);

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
        const body = await fetchOnce(url, init, remain, read);
        failuresInARow.delete(host);
        return body;
      } catch (err) {
        lastError = err;
        if (attempt === 2 || (err instanceof HttpError && !err.retryable)) break;
        const pause = Math.max(growingPause(attempt), err instanceof HttpError ? err.waitMs : 0);
        if (pause > budgetMs - (Date.now() - started) - 1_500) break;
        await wait(pause);
      }
    }
    noteFailure(host, lastError);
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
