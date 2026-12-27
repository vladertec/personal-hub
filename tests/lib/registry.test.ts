import { expect, it } from "vitest";
import { currentPath, PROJECTS } from "@/workspaces/registry";

it("opens every project on a page it has", () => {
  for (const p of PROJECTS) expect(p.nav.some((n) => n.slug === p.defaultPage), p.slug).toBe(true);
});

it("returns to the last page, or to the first one when that page is gone", () => {
  const [world] = PROJECTS;
  expect(currentPath(world, "/world-statistics/economy?region=us")).toBe("/world-statistics/economy?region=us");
  expect(currentPath(world, "/world-statistics/no-such-page")).toBe("/world-statistics/overview");
  expect(currentPath(world, undefined)).toBe("/world-statistics/overview");
});
