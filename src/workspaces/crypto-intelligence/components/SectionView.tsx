"use client";

import { PageHeader } from "@/components/PageHeader";
import { toneStyle } from "@/components/tones";
import { SectorPulse } from "@/features/pulse/components/SectorPulse";
import { getSector } from "@/features/pulse/config/sectors";
import { useT } from "@/lib/settings";
import { getSection, type CryptoSection } from "../config/sections";
import { MoodSection } from "./MoodSection";
import { OverviewSection } from "./OverviewSection";
import { TrendSection } from "./TrendSection";

const SECTIONS: Record<CryptoSection["slug"], React.ComponentType> = { overview: OverviewSection, trend: TrendSection, mood: MoodSection };

export function SectionView({ slug }: { slug: CryptoSection["slug"] }) {
  const section = getSection(slug)!;
  const { tl } = useT();
  const Section = SECTIONS[slug];
  return (
    <div style={toneStyle(section.tone)} className="page-width mx-auto space-y-3 sm:space-y-4">
      <PageHeader emoji={section.emoji} title={tl(section.title)} state={slug === "overview" && <SectorPulse sector={getSector("crypto")!} />} />
      <Section />
    </div>
  );
}
