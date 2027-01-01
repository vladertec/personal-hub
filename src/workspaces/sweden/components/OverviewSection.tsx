"use client";

import { NavLink } from "@/components/NavLink";
import { LineChart } from "@/components/charts/LineChart";
import { Sparkline } from "@/components/charts/Sparkline";
import { DataGate } from "@/components/DataGate";
import { SourceLine, SourceNotes } from "@/components/SourceLine";
import { toneStyle, type Tone } from "@/components/tones";
import { Card, CardHeader, Change, Skeleton } from "@/components/ui";
import { fmtDate, fmtNumber, fmtPct, fmtWhole } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { trailingSum } from "@/lib/observations";
import { useT } from "@/lib/settings";
import type { Observation, SeriesBatchResponse } from "@/lib/types";
import { ROLES } from "../config/ads";
import { againstYearAgo, yearlyMean } from "../domain/market";
import { yearChange } from "../domain/months";
import type { AdsResponse, Chance, OutlookResponse, PayResponse } from "../domain/types";
import { kr, PLATSBANKEN, Source } from "./bits";
import { useSwedenView } from "./useSwedenView";

const LABOUR = ["sweden.unemployment.stockholm", "sweden.unemployment.sweden", "sweden.it_notices"] as const;
/** Long enough to see the good years before 2020, short enough to read the last months. */
const FROM = "2015";
const since = (points: Observation[]) => points.filter(([d]) => d >= FROM);

export function OverviewSection() {
  const { area } = useSwedenView();
  const ads = useApi<SeriesBatchResponse>(`/api/series?ids=sweden.all_ads.${area}`);
  const labour = useApi<SeriesBatchResponse>(`/api/series?ids=${LABOUR.join(",")}`);
  return (
    <>
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-[minmax(0,1fr)_18.5rem] 3xl:grid-cols-[minmax(0,1fr)_23rem]">
        <DataGate state={ads} skeleton={<Skeleton className="card-hero w-full rounded-2xl" />}>{(data) => <NewAds data={data} />}</DataGate>
        <Tiles labour={labour.data ?? labour.previous} />
      </div>
      <Professions />
      <DataGate state={labour} skeleton={<Skeleton className="h-96 w-full rounded-2xl" />}>{(data) => <Labour data={data} />}</DataGate>
    </>
  );
}

function NewAds({ data }: { data: SeriesBatchResponse }) {
  const { t, lang } = useT();
  const series = Object.values(data.series)[0];
  const points = series.observations;
  const last = points.at(-1);
  const change = againstYearAgo(points, 3);
  return (
    <Card className="appear flex min-w-0 flex-col">
      <CardHeader title={t("se.ads")} info={<><p>{t("se.adsInfo")}</p><SourceNotes series={[series]} /></>} />
      <div className="flex flex-1 flex-col gap-3 p-3 sm:px-4">
        {last && (
          <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span><span className="text-2xl font-semibold tabular-nums">{fmtWhole(last[1], lang)}</span> <span className="text-[13px] text-muted">{fmtDate(last[0], "M", lang)}</span></span>
            {change && <span className="text-lg font-semibold"><Change value={change.change}>{fmtPct(change.change, lang)}</Change> <span className="text-[13px] font-normal text-muted">{t("se.vsYear")}</span></span>}
          </p>
        )}
        <LineChart
          hero
          label={t("se.ads")}
          series={[
            { name: t("se.month"), unit: t("se.adsUnit"), frequency: "M", points },
            { name: t("se.average"), unit: t("se.adsUnit"), frequency: "M", points: yearlyMean(points) },
          ]}
        />
        <SourceLine series={[series]} className="mt-auto" />
      </div>
    </Card>
  );
}

function Tile({ tone, title, value, sub, points, href }: { tone: Tone; title: string; value: string; sub: React.ReactNode; points?: Observation[]; href?: string }) {
  const body = (
    <>
      <h2 className="col-span-full text-[13px] font-semibold leading-snug">{title}</h2>
      <p>
        <span className="block text-2xl font-semibold tabular-nums leading-8">{value}</span>
        <span className="block text-xs leading-snug text-muted">{sub}</span>
      </p>
      {points && <span className="self-center md:row-start-2"><Sparkline points={points} height={40} /></span>}
    </>
  );
  const box = `tone-card grid h-full content-between items-end gap-x-4 gap-y-2 rounded-2xl border border-border bg-panel p-3 ${points ? "grid-cols-[minmax(0,1fr)_7rem] md:grid-cols-1 md:grid-rows-[auto_minmax(0,1fr)_auto]" : ""}`;
  return href ? <NavLink href={href} style={toneStyle(tone)} className={box}>{body}</NavLink> : <div style={toneStyle(tone)} className={box}>{body}</div>;
}

function Tiles({ labour }: { labour?: SeriesBatchResponse }) {
  const { t, lang } = useT();
  const { area } = useSwedenView();
  const state = useApi<AdsResponse>(`/api/sweden/ads?area=${area}`);
  const ads = state.data ?? state.previous;
  if ((!ads && state.loading) || !labour) return <div aria-busy className="grid gap-3 md:grid-cols-3 xl:grid-cols-1 xl:grid-rows-3">{LABOUR.map((id) => <Skeleton key={id} className="h-32 w-full rounded-2xl xl:h-full" />)}</div>;
  const line = (id: (typeof LABOUR)[number]) => labour.series[id].observations;
  const here = line(`sweden.unemployment.${area}`);
  const other = line(`sweden.unemployment.${area === "sweden" ? "stockholm" : "sweden"}`).at(-1);
  const notices = line("sweden.it_notices");
  const year = againstYearAgo(notices, 12);
  return (
    <div className="appear grid gap-3 md:grid-cols-3 xl:grid-cols-1 xl:grid-rows-3">
      {ads && (
        <Tile
          tone="markets"
          title={t("se.open")}
          value={fmtWhole(ads.open, lang)}
          sub={
            <>
              {(["english", "senior", "junior"] as const).map((trait) => <span key={trait} className="flex justify-between gap-3"><span>{t(`se.trait.${trait}`)}</span><span className="tabular-nums text-text">{fmtWhole(ads.traits[trait], lang)}</span></span>)}
              <span className="mt-1.5 block font-medium text-accent">{t("se.seeAds")} →</span>
            </>
          }
          href={`/sweden/vacancies?area=${area}`}
        />
      )}
      {here.length > 0 && (
        <Tile
          tone="jobs"
          title={`${t("se.jobless")}, ${fmtDate(here.at(-1)![0], "Q", lang)}`}
          value={`${fmtNumber(here.at(-1)![1], 1, lang)}%`}
          sub={other && `${t(area === "sweden" ? "se.area.stockholm" : "se.area.sweden")}: ${fmtNumber(other[1], 1, lang)}%`}
          points={since(here)}
        />
      )}
      {year && (
        <Tile
          tone="risk"
          title={t("se.notices")}
          value={fmtWhole(year.now, lang)}
          sub={<>{t("se.noticesSub")}<br />{t("se.yearBefore", { n: fmtWhole(year.before, lang) })}</>}
          points={since(trailingSum(notices))}
        />
      )}
    </div>
  );
}

const MARK: Record<Chance, { icon: string; style: string }> = {
  good: { icon: "▲", style: "text-up" },
  medium: { icon: "●", style: "text-warn" },
  small: { icon: "▼", style: "text-down" },
};
const ORDER: Record<Chance, number> = { good: 0, medium: 1, small: 2 };

/** Three sources in one table: how the agency sees the chances, how many ads there are, what the job pays. */
function Professions() {
  const { t, tl, lang } = useT();
  const { area } = useSwedenView();
  const outlook = useApi<OutlookResponse>("/api/sweden/outlook");
  const adsState = useApi<AdsResponse>(`/api/sweden/ads?area=${area}`);
  const payState = useApi<PayResponse>("/api/sweden/pay");
  const ads = adsState.data ?? adsState.previous;
  const pay = payState.data ?? payState.previous;
  return (
    <DataGate state={outlook} skeleton={<Skeleton className="h-[34rem] w-full rounded-2xl" />}>
      {(data) => {
        const rows = ROLES.map((role) => ({ role, view: data[area].find((o) => o.id === role.ssyk), count: ads?.roles.find((r) => r.id === role.ssyk), money: pay?.rows.find((r) => r.id === role.ssyk) }))
          .sort((a, b) => (a.view ? ORDER[a.view.chance] : 3) - (b.view ? ORDER[b.view.chance] : 3) || (b.count?.open ?? 0) - (a.count?.open ?? 0));
        const cell = "px-3 py-2 text-right tabular-nums";
        return (
          <Card className="appear">
            <CardHeader title={t("se.professions")} info={t("se.professionsInfo")} />
            <div className="p-3 sm:px-4">
              <table className="w-full text-[13px]">
                <thead className="text-xs text-muted">
                  <tr>
                    <th scope="col" className="py-1.5 pr-3 text-left font-medium">{t("se.profession")}</th>
                    <th scope="col" className="px-3 py-1.5 text-left font-medium max-sm:hidden">{t("se.chance")}</th>
                    <th scope="col" className="px-3 py-1.5 text-right font-medium">{t("se.openNow")}</th>
                    <th scope="col" className="px-3 py-1.5 text-right font-medium max-md:hidden">{t("se.change")}</th>
                    <th scope="col" className="py-1.5 pl-3 text-right font-medium">{t("se.median")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ role, view, count, money }) => {
                    const change = count ? yearChange(count.recent, count.before) : null;
                    const chance = view
                      ? <><span className={`whitespace-nowrap font-medium ${MARK[view.chance].style}`}><span aria-hidden className="mr-1.5 text-[10px]">{MARK[view.chance].icon}</span>{t(`se.chance.${view.chance}`)}</span>{view.supply && <span className="block text-xs text-muted">{t(`se.supply.${view.supply}`)}</span>}</>
                      : <span className="text-faint">{t("se.chance.none")}</span>;
                    return (
                      <tr key={role.ssyk} className="border-t border-border/60">
                        <th scope="row" className="py-2 pr-3 text-left font-medium">
                          <NavLink href={`/sweden/vacancies?area=${area}&role=${role.ssyk}`} className="hover:underline">{tl(role.title)}</NavLink>
                          <span className="mt-0.5 block font-normal sm:hidden">{chance}</span>
                        </th>
                        <td className="px-3 py-2 max-sm:hidden">{chance}</td>
                        <td className={cell}>{count ? fmtWhole(count.open, lang) : "—"}</td>
                        <td className={`${cell} max-md:hidden`}>{change === null ? "—" : <Change value={change}>{`${change >= 0.5 ? "+" : ""}${fmtWhole(change, lang)}%`}</Change>}</td>
                        <td className="whitespace-nowrap py-2 pl-3 text-right tabular-nums">{kr(money?.median, lang)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 pointer-coarse:gap-y-3">
                <Source name="Arbetsförmedlingen, Yrkesbarometern" url="https://arbetsformedlingen.se/for-arbetssokande/vilket-yrke-passar-dig/hitta-yrken" />
                <Source {...PLATSBANKEN} />
                <Source name="Statistics Sweden (SCB)" url="https://www.statistikdatabasen.scb.se/pxweb/en/ssd/START__AM__AM0110__AM0110A/" />
              </div>
            </div>
          </Card>
        );
      }}
    </DataGate>
  );
}

function Labour({ data }: { data: SeriesBatchResponse }) {
  const { t, ts } = useT();
  const [county, country, notices] = LABOUR.map((id) => data.series[id]);
  return (
    <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader title={t("se.jobless")} info={<><p>{t("se.joblessInfo")}</p><SourceNotes series={[county, country]} /></>} />
        <div className="space-y-3 p-3 sm:px-4">
          <LineChart
            height={260}
            label={t("se.jobless")}
            series={[
              { name: t("se.area.stockholm"), unit: ts(county.unit), frequency: "Q", points: since(county.observations), ink: "blue" },
              { name: t("se.area.sweden"), unit: ts(country.unit), frequency: "Q", points: since(country.observations), ink: "yellow" },
            ]}
          />
          <SourceLine series={[county, country]} />
        </div>
      </Card>
      <Card>
        <CardHeader title={t("se.notices")} info={<><p>{t("se.noticesInfo")}</p><SourceNotes series={[notices]} /></>} />
        <div className="space-y-3 p-3 sm:px-4">
          <LineChart height={288} tone="risk" label={t("se.notices")} series={[{ name: t("se.notices"), unit: t("se.noticesUnit"), frequency: "M", points: since(trailingSum(notices.observations)) }]} />
          <SourceLine series={[notices]} />
        </div>
      </Card>
    </div>
  );
}
