import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { VISIT_SCRIPT } from "@/lib/visit";

const MINUTE = 60_000;
const HERE = "https://hub.example";

/** What the script does in a tab: where it goes, or "stays". */
function open(path: string, { seen, visit = false, type = "navigate", referrer = "" }: { seen?: number; visit?: boolean; type?: string; referrer?: string } = {}) {
  const store = (rows: Record<string, string>) => ({ rows, getItem: (k: string) => rows[k] ?? null, setItem: (k: string, v: unknown) => void (rows[k] = String(v)) });
  const sessionStorage = store(visit ? { "ph.visit": "1" } : {});
  const localStorage = store(seen === undefined ? {} : { "ph.seen": String(Date.now() - seen) });
  let went = "";
  const leaving = runInNewContext(VISIT_SCRIPT, {
    sessionStorage, localStorage, Date,
    location: { pathname: path, origin: HERE, replace: (to: string) => (went = to) },
    document: { referrer, documentElement: { style: {} } },
    performance: { getEntriesByType: () => [{ type }] },
  });
  expect(leaving).toBe(went !== "");
  expect(sessionStorage.rows["ph.visit"]).toBe("1");
  expect(Date.now() - Number(localStorage.rows["ph.seen"])).toBeLessThan(1000);
  return went || "stays";
}

describe("a new visit", () => {
  const HOME = "/world-statistics/overview";

  it("starts on the first page, whatever address was opened", () => {
    for (const path of ["/benchmarks/choose", "/uk/sweden/pay", "/world-statistics/overviewx", "/nothing"]) expect(open(path), path).toBe(HOME);
    expect(open("/sweden/pay", { seen: MINUTE })).toBe(HOME);
    expect(open("/sweden/pay", { seen: MINUTE, referrer: "https://search.example/" })).toBe(HOME);
  });

  it("opens the first page once, and anew when the browser would bring back how far down it was", () => {
    expect(open(HOME)).toBe("stays");
    expect(open(`/uk${HOME}`)).toBe("stays");
    for (const type of ["reload", "back_forward"]) expect(open(HOME, { visit: true, seen: 11 * MINUTE, type }), type).toBe(HOME);
  });

  it("is a tab that the browser brought back after it was closed", () => {
    expect(open("/benchmarks/choose", { seen: MINUTE, type: "back_forward", referrer: `${HERE}/login` })).toBe(HOME);
  });

  it("is a return after ten minutes", () => {
    expect(open("/sweden/pay", { visit: true, seen: 11 * MINUTE, type: "reload" })).toBe(HOME);
    expect(open("/sweden/pay", { visit: true, seen: 9 * MINUTE, type: "reload" })).toBe("stays");
  });

  it("is not a reload, a step back or a link of the hub in a new tab", () => {
    for (const type of ["reload", "back_forward", "navigate"]) expect(open("/sweden/pay", { visit: true, seen: 30_000, type }), type).toBe("stays");
    expect(open("/sweden/pay", { seen: 30_000, referrer: `${HERE}/sweden/overview` })).toBe("stays");
    expect(open(HOME, { visit: true, seen: 30_000, type: "reload" })).toBe("stays");
  });
});
