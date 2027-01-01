"use client";

import { LineChart } from "@/components/charts/LineChart";
import { DataGate } from "@/components/DataGate";
import { SourceLine, SourceNotes } from "@/components/SourceLine";
import { Card, CardHeader, Skeleton } from "@/components/ui";
import { fmtDate, fmtWhole } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { useT } from "@/lib/settings";
import type { SeriesBatchResponse } from "@/lib/types";
import { AI_GROUPS, AI_TOPICS, ROLES } from "../config/ads";
import type { AdsResponse, AiUseResponse } from "../domain/types";
import { Bars, PLATSBANKEN, Source } from "./bits";
import { useSwedenView } from "./useSwedenView";

const IDS = ["sweden.ai_ads.stockholm", "sweden.ai_ads.sweden"] as const;

export function AiSection() {
  const { area } = useSwedenView();
  const share = useApi<SeriesBatchResponse>(`/api/series?ids=${IDS.join(",")}`);
  const ads = useApi<AdsResponse>(`/api/sweden/ads?area=${area}`);
  const firms = useApi<AiUseResponse>("/api/sweden/ai-use");
  const card = <Skeleton className="h-96 w-full rounded-2xl" />;
  return (
    <>
      <DataGate state={share} skeleton={<Skeleton className="card-hero w-full rounded-2xl" />}>{(data) => <Share data={data} />}</DataGate>
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        <DataGate state={ads} skeleton={card}>{(data) => <Roles data={data} />}</DataGate>
        <DataGate state={ads} skeleton={card}>{(data) => <Topics data={data} />}</DataGate>
        <DataGate state={firms} skeleton={card}>{(data) => <Firms data={data} />}</DataGate>
      </div>
    </>
  );
}

function Share({ data }: { data: SeriesBatchResponse }) {
  const { t, ts, lang } = useT();
  const { area } = useSwedenView();
  const chosen = data.series[`sweden.ai_ads.${area}`];
  const points = chosen.observations;
  const last = points.at(-1);
  const before = points.at(-13);
  return (
    <Card className="appear flex min-w-0 flex-col">
      <CardHeader title={t("se.aiShare")} info={<><p>{t("se.aiShareInfo")}</p><SourceNotes series={[chosen]} /></>} />
      <div className="flex flex-1 flex-col gap-3 p-3 sm:px-4">
        {last && (
          <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span><span className="text-2xl font-semibold tabular-nums">{fmtWhole(last[1], lang)}%</span> <span className="text-[13px] text-muted">{t(`se.area.${area}`)}, {fmtDate(last[0], "M", lang)}</span></span>
            {before && <span className="text-[13px] text-muted">{t("se.yearAgo", { n: `${fmtWhole(before[1], lang)}%` })}</span>}
          </p>
        )}
        <LineChart hero label={t("se.aiShare")} series={IDS.map((id) => ({ name: t(id.endsWith("sweden") ? "se.area.sweden" : "se.area.stockholm"), ink: id.endsWith("sweden") ? "yellow" as const : "blue" as const, unit: ts(chosen.unit), frequency: "M" as const, points: data.series[id].observations }))} />
        <SourceLine series={[chosen]} className="mt-auto" />
      </div>
    </Card>
  );
}

function Roles({ data }: { data: AdsResponse }) {
  const { t, tl, lang } = useT();
  const rows = ROLES.flatMap(({ ssyk, title }) => { const r = data.roles.find((x) => x.id === ssyk); return r?.open ? [{ id: ssyk, title, share: (r.ai / r.open) * 100 }] : []; }).sort((a, b) => b.share - a.share);
  return (
    <Card className="appear">
      <CardHeader title={t("se.aiRoles")} info={t("se.aiRolesInfo")} />
      <div className="space-y-3 p-2 sm:px-3">
        <Bars label={t("se.aiRoles")} items={rows.map((r) => ({ id: r.id, label: tl(r.title), value: r.share, text: `${fmtWhole(r.share, lang)}%` }))} />
        <div className="px-1.5"><Source {...PLATSBANKEN} /></div>
      </div>
    </Card>
  );
}

function Topics({ data }: { data: AdsResponse }) {
  const { t, tl, lang } = useT();
  const rows = AI_TOPICS.flatMap((topic) => { const open = data.topics.find((x) => x.id === topic.id)?.open; return open === undefined ? [] : [{ ...topic, open }]; }).sort((a, b) => b.open - a.open);
  return (
    <Card className="appear">
      <CardHeader title={t("se.aiTopics")} info={t("se.aiTopicsInfo")} />
      <div className="space-y-3 p-2 sm:px-3">
        <Bars label={t("se.aiTopics")} items={rows.map((x) => ({ id: x.id, label: tl(x.title), value: x.open, text: fmtWhole(x.open, lang) }))} />
        <div className="px-1.5"><Source {...PLATSBANKEN} /></div>
      </div>
    </Card>
  );
}

function Firms({ data }: { data: AiUseResponse }) {
  const { t, tl } = useT();
  return (
    <Card className="appear lg:max-2xl:col-span-2">
      <CardHeader title={t("se.aiFirms", { year: data.year })} info={t("se.aiFirmsInfo")} />
      <div className="space-y-3 p-2 sm:px-3">
        <Bars label={t("se.aiFirms", { year: data.year })} max={100} items={AI_GROUPS.flatMap((g) => { const share = data.rows.find((r) => r.id === g.id)?.share; return share === undefined ? [] : [{ id: g.id, label: tl(g.title), value: share, text: `${share}%` }]; })} />
        <div className="px-1.5"><Source name="Statistics Sweden (SCB)" url="https://www.statistikdatabasen.scb.se/pxweb/en/ssd/START__NV__NV0116/" /></div>
      </div>
    </Card>
  );
}
