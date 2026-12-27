"use client";

import dynamic from "next/dynamic";
import { LazyMount } from "@/components/LazyMount";
import { PageHeader } from "@/components/PageHeader";
import { toneStyle } from "@/components/tones";
import { Skeleton } from "@/components/ui";
import { SectorPulse } from "@/features/pulse/components/SectorPulse";
import { getSector } from "@/features/pulse/config/sectors";
import { useT } from "@/lib/settings";
import { getSection } from "../config/sections";
import { IndicatorSection, RegionPicker } from "./IndicatorSection";
import { OverviewSection } from "./OverviewSection";

const Waiting = () => <Skeleton className="h-[32rem] w-full rounded-2xl" />;
// Only some pages have these, and always below the main chart.
const MarketSection = dynamic(() => import("./MarketSection").then((m) => m.MarketSection), { ssr: false, loading: Waiting });
const MetalsSection = dynamic(() => import("./MetalsSection").then((m) => m.MetalsSection), { ssr: false, loading: Waiting });
const LuxurySection = dynamic(() => import("./LuxurySection").then((m) => m.LuxurySection), { ssr: false, loading: Waiting });

/** Every topic opens with its main chart. Everything else follows below it. */
export function SectionView({ slug }: { slug: string }) {
  const section = getSection(slug)!;
  const { tl } = useT();
  const sector = getSector(slug);

  return (
    <div style={toneStyle(section.tone)} className="page-width mx-auto space-y-3 sm:space-y-4">
      <PageHeader emoji={section.emoji} title={tl(section.title)} state={sector && <SectorPulse sector={sector} />}>
        {section.indicators && section.kind !== "luxury" && section.kind !== "metals" && <RegionPicker section={section} />}
      </PageHeader>
      {section.kind === "overview" && <OverviewSection />}
      {section.indicators && <IndicatorSection section={section} />}
      {section.kind === "market" && <LazyMount minHeight={512}><MarketSection section={section} /></LazyMount>}
      {section.kind === "metals" && <LazyMount minHeight={400}><MetalsSection /></LazyMount>}
      {section.kind === "luxury" && <LazyMount minHeight={360}><LuxurySection /></LazyMount>}
    </div>
  );
}
