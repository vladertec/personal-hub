"use client";

import dynamic from "next/dynamic";
import { PageHeader } from "@/components/PageHeader";
import { toneStyle } from "@/components/tones";
import { useT } from "@/lib/settings";
import { useAhead } from "@/lib/useSettled";
import { getSection, type BenchmarkSection } from "../config/sections";
import { CompanyFilter, GenerationFilter } from "./bits";
import { useView } from "./useView";

const SECTIONS: Record<BenchmarkSection["slug"], React.ComponentType> = {
  overview: dynamic(() => import("./OverviewSection").then((m) => m.OverviewSection)),
  tests: dynamic(() => import("./TestsSection").then((m) => m.TestsSection)),
  progress: dynamic(() => import("./ProgressSection").then((m) => m.ProgressSection)),
  compare: dynamic(() => import("./CompareSection").then((m) => m.CompareSection)),
  choose: dynamic(() => import("./ChooseSection").then((m) => m.ChooseSection)),
};
const AHEAD = [() => import("./OverviewSection"), () => import("./TestsSection"), () => import("./ProgressSection"), () => import("./CompareSection"), () => import("./ChooseSection")];
const BY_COMPANY: BenchmarkSection["slug"][] = ["overview", "tests", "progress"];

export function SectionView({ slug }: { slug: BenchmarkSection["slug"] }) {
  const section = getSection(slug)!;
  const { tl } = useT();
  const { generation } = useView();
  const Section = SECTIONS[slug];
  useAhead(AHEAD);
  return (
    <div style={toneStyle(section.tone)} className="page-width mx-auto space-y-3 sm:space-y-4">
      <PageHeader emoji={section.emoji} title={tl(section.title)}>{BY_COMPANY.includes(slug) && <div className="flex flex-wrap items-center gap-2"><CompanyFilter />{slug === "tests" && <GenerationFilter value={generation ?? "current"} />}</div>}</PageHeader>
      <Section />
    </div>
  );
}
