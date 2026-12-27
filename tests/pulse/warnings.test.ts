import { describe, expect, it } from "vitest";
import type { WarningRule } from "@/features/pulse/config/warnings";
import { countWarnings, evaluate } from "@/features/pulse/domain/warnings";
import { weekly, weekStart } from "@/features/pulse/domain/weekly";
import { months, series } from "../helpers";

const rule = (part: Partial<WarningRule>): WarningRule => ({ id: "r", sector: "jobs", series: "x", read: "value", op: "above", threshold: 10, title: { en: "", uk: "", ru: "" }, ...part });

describe("warning rules", () => {
  it("knows since when a warning is on", () => {
    expect(evaluate(rule({}), series(months("2026-01-01", [12, 5, 11, 13])))).toMatchObject({ status: "on", since: "2026-03-01" });
    expect(evaluate(rule({}), series(months("2026-01-01", [12, 5, 4])))).toMatchObject({ status: "off", since: "2026-02-01" });
  });
  it("counts the threshold itself as reached", () => {
    expect(evaluate(rule({}), series(months("2026-01-01", [10]))).status).toBe("on");
    expect(evaluate(rule({ op: "below", threshold: 0 }), series(months("2026-01-01", [0]))).status).toBe("on");
  });
  it("reads a fall from the highest value of a year", () => {
    const values = [...Array(13).fill(100), 85];
    expect(evaluate(rule({ read: "drawdown", op: "below", threshold: -10 }), series(months("2025-01-01", values))).status).toBe("on");
  });
  it("never takes missing or old data for calm", () => {
    const old = { ...series(months("2020-01-01", [1])), freshness: "outdated" as const };
    const states = [evaluate(rule({}), undefined), evaluate(rule({}), series([])), evaluate(rule({}), old)];
    expect(states.map((s) => s.status)).toEqual(["missing", "missing", "old"]);
    expect(countWarnings("jobs", states)).toEqual({ on: 0, known: 0 });
  });
});

describe("weekly readings", () => {
  it("keeps the last day of each week under its own date", () => {
    const s = weekly(series([["2026-12-14", 1], ["2026-12-18", 2], ["2026-12-21", 3]], "D"));
    expect(s.frequency).toBe("W");
    expect(s.observations).toEqual([["2026-12-18", 2], ["2026-12-21", 3]]);
    expect(weekStart("2026-12-20")).toBe("2026-12-14");
  });
  it("leaves slower series as they are", () => {
    expect(weekly(series(months("2026-01-01", [1, 2]))).observations).toHaveLength(2);
  });
});
