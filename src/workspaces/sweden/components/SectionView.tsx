"use client";

import dynamic from "next/dynamic";
import { PageHeader } from "@/components/PageHeader";
import { toneStyle } from "@/components/tones";
import { useT } from "@/lib/settings";
import { useAhead } from "@/lib/useSettled";
import { getSection, type SwedenSection } from "../config/sections";
import { AreaPicker } from "./bits";

const SECTIONS: Record<SwedenSection["slug"], React.ComponentType> = {
  overview: dynamic(() => import("./OverviewSection").then((m) => m.OverviewSection)),
  vacancies: dynamic(() => import("./VacanciesSection").then((m) => m.VacanciesSection)),
  pay: dynamic(() => import("./PaySection").then((m) => m.PaySection)),
  ai: dynamic(() => import("./AiSection").then((m) => m.AiSection)),
  guide: dynamic(() => import("./GuideSection").then((m) => m.GuideSection)),
};
const AHEAD = [() => import("./OverviewSection"), () => import("./VacanciesSection"), () => import("./PaySection"), () => import("./AiSection"), () => import("./GuideSection")];
const BY_AREA: SwedenSection["slug"][] = ["overview", "vacancies", "ai"];

export function SectionView({ slug }: { slug: SwedenSection["slug"] }) {
  const section = getSection(slug)!;
  const { tl } = useT();
  const Section = SECTIONS[slug];
  useAhead(AHEAD);
  return (
    <div style={toneStyle(section.tone)} className="page-width mx-auto space-y-3 sm:space-y-4">
      <PageHeader emoji={section.emoji} title={tl(section.title)}>{BY_AREA.includes(slug) && <AreaPicker />}</PageHeader>
      <Section />
    </div>
  );
}
