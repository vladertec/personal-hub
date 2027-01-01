"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { LineChart } from "@/components/charts/LineChart";
import { DataGate } from "@/components/DataGate";
import { LazyMount } from "@/components/LazyMount";
import { SourceLine, SourceNotes } from "@/components/SourceLine";
import { Button, Card, CardHeader, Notice, Skeleton } from "@/components/ui";
import { fmtDate, fmtWhole } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { useT } from "@/lib/settings";
import type { SeriesBatchResponse } from "@/lib/types";
import { IT_FIELD, isSkill, isTrait, roleById, ROLES, STOCKHOLM_COUNTY, TRAITS, type RoleId } from "../config/ads";
import type { AdsResponse, LatestResponse } from "../domain/types";
import { Bars, PLATSBANKEN, Source } from "./bits";
import { useSwedenView } from "./useSwedenView";

const TOP_SKILLS = 12;
const PAGE = 20;
const LAST_PAGE = 50;

export function VacanciesSection() {
  const { area } = useSwedenView();
  const state = useApi<AdsResponse>(`/api/sweden/ads?area=${area}`);
  return (
    <div className="grid items-start gap-3 sm:gap-4 xl:grid-cols-2 xl:grid-rows-[auto_minmax(0,1fr)]">
      <DataGate state={state} skeleton={<div className={COLUMN}>{CARDS.map((size) => <Skeleton key={size} className={`w-full rounded-2xl ${size}`} />)}</div>}>
        {(data) => <Demand data={data} />}
      </DataGate>
      <Latest />
      <LazyMount minHeight={380}><Level /></LazyMount>
    </div>
  );
}

const COLUMN = "grid gap-3 sm:gap-4 md:max-xl:grid-cols-2";
/** As tall as the cards that follow: five rows on a phone, all of them elsewhere, and higher rows where a finger picks them. */
const CARDS = ["max-sm:h-[19.8rem] h-[21.7rem] sm:pointer-coarse:h-[35.5rem]", "max-sm:h-[19.9rem] h-[25.4rem] sm:pointer-coarse:h-[35.6rem]", "max-sm:h-[21.5rem] h-[17.9rem] sm:pointer-coarse:h-[24.1rem] md:max-xl:col-span-2"];
const LIST = "ads";

/** The list stands beside the filters on a wide screen. Where it is further down, a choice brings it into view. */
function showList() {
  const list = document.getElementById(LIST);
  if (list && list.getBoundingClientRect().top > window.innerHeight * 0.6) list.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

/** What is open now, three ways. Every row is a filter of the list below. */
function Demand({ data }: { data: AdsResponse }) {
  const { t, tl, lang } = useT();
  const { role, trait, skill, update } = useSwedenView();
  const pick = (patch: Parameters<typeof update>[0]) => {
    update(patch);
    if (Object.values(patch).some(Boolean)) showList();
  };
  const number = (n: number) => fmtWhole(n, lang);
  const share = (n: number) => `${fmtWhole((n / data.open) * 100, lang)}%`;
  const roles = [...data.roles].sort((a, b) => b.open - a.open);
  const skills = [...data.skills].sort((a, b) => b.open - a.open).slice(0, TOP_SKILLS);
  const traits = TRAITS.map((id) => ({ id, open: data.traits[id] })).sort((a, b) => b.open - a.open);
  return (
    <div className={`appear ${COLUMN}`}>
      <Card>
        <CardHeader title={t("se.byRole")} info={t("se.pickHint")} right={<span className="text-[13px] text-muted">{t("se.total", { n: number(data.open) })}</span>} />
        <div className="p-2 sm:px-3">
          <Bars label={t("se.byRole")} picked={role} onPick={(id) => pick({ role: id as RoleId | null })} items={roles.map((r) => ({ id: r.id, label: tl(roleById(r.id)!.title), value: r.open, text: number(r.open) }))} />
        </div>
      </Card>
      <Card>
        <CardHeader title={t("se.bySkill")} info={t("se.skillInfo")} />
        <div className="p-2 sm:px-3">
          <Bars label={t("se.bySkill")} picked={skill} onPick={(id) => pick({ skill: isSkill(id) ? id : null })} items={skills.map((s) => ({ id: s.name, label: s.name, value: s.open, text: number(s.open) }))} />
        </div>
      </Card>
      <Card className="md:max-xl:col-span-2">
        <CardHeader title={t("se.byTrait")} info={t("se.traitInfo")} />
        <div className="p-2 sm:px-3">
          <Bars label={t("se.byTrait")} max={data.open} picked={trait} onPick={(id) => pick({ trait: isTrait(id) ? id : null })} items={traits.map((x) => ({ id: x.id, label: t(`se.trait.${x.id}`), value: x.open, text: share(x.open) }))} />
          <div className="mt-3 px-1.5"><Source {...PLATSBANKEN} /></div>
        </div>
      </Card>
    </div>
  );
}

function Latest() {
  const { area, role, trait, skill } = useSwedenView();
  const filter = new URLSearchParams({ area });
  if (role) filter.set("role", role);
  if (trait) filter.set("trait", trait);
  if (skill) filter.set("skill", skill);
  // A new filter starts again from the first page.
  return <AdList key={filter.toString()} filter={filter.toString()} />;
}

function AdList({ filter }: { filter: string }) {
  const { t, tl, lang } = useT();
  const { area, role, trait, skill, update } = useSwedenView();
  const [pages, setPages] = useState(1);
  const first = useApi<LatestResponse>(`/api/sweden/latest?${filter}`);
  const total = (first.data ?? first.previous)?.total ?? 0;
  const chips = [
    role && { id: "role", text: tl(roleById(role)!.title), clear: () => update({ role: null }) },
    skill && { id: "skill", text: skill, clear: () => update({ skill: null }) },
    trait && { id: "trait", text: t(`se.trait.${trait}`), clear: () => update({ trait: null }) },
  ].filter((c) => !!c);
  // The site of the agency can repeat a search by place, profession and words, but not every filter of this page.
  const search = new URLSearchParams({ p: role ? `5:${ROLES.find((r) => r.ssyk === role)!.group}` : `4:${IT_FIELD}` });
  if (area === "stockholm") search.set("l", `2:${STOCKHOLM_COUNTY}`);
  if (skill) search.set("q", skill);
  return (
    <Card id={LIST} className="scroll-mt-14 xl:row-span-2">
      <CardHeader
        title={t("se.latest")}
        right={<a href={`https://arbetsformedlingen.se/platsbanken/annonser?${search}`} target="_blank" rel="noreferrer" className="text-[13px] text-accent hover:underline">{t("se.onSite")} ↗</a>}
      />
      <div className="space-y-3 p-3 sm:px-4">
        <div className="flex min-h-8 flex-wrap items-center gap-2 text-[13px]" aria-live="polite">
          {(first.data ?? first.previous) && <span className="font-semibold tabular-nums">{t("se.total", { n: fmtWhole(total, lang) })}</span>}
          {chips.map((c) => <Button key={c.id} pressed onClick={c.clear} title={t("se.remove")}>{c.text}<X size={13} aria-hidden /></Button>)}
        </div>
        <ul className="divide-y divide-border/60">
          {Array.from({ length: pages }, (_, page) => <Page key={page} url={page === 0 ? `/api/sweden/latest?${filter}` : `/api/sweden/latest?${filter}&page=${page}`} first={page === 0} />)}
        </ul>
        {total > pages * PAGE && pages <= LAST_PAGE && <Button onClick={() => setPages(pages + 1)}>{t("showMore", { n: Math.min(PAGE, total - pages * PAGE) })}</Button>}
      </div>
    </Card>
  );
}

function Page({ url, first }: { url: string; first: boolean }) {
  const { t, lang } = useT();
  const state = useApi<LatestResponse>(url);
  const data = state.data ?? state.previous;
  if (!data) {
    return (
      <li className="py-2">
        {state.loading ? <Skeleton className={`w-full rounded-lg ${first ? "h-[60rem]" : "h-40"}`} /> : <Notice tone="error">{t("error")} <button type="button" className="underline" onClick={state.retry}>{t("retry")}</button></Notice>}
      </li>
    );
  }
  if (data.ads.length === 0) return first ? <li className="py-2 text-[13px] text-muted">{t("se.none")}</li> : null;
  return data.ads.map((ad) => (
    <li key={ad.id} className="grid gap-x-6 gap-y-0.5 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline">
      <p className="min-w-0">
        <a href={ad.url} target="_blank" rel="noreferrer" className="text-sm font-medium hover:underline">{ad.title}</a>
        <span className="block text-[13px] text-muted">{[ad.employer, ad.place].filter(Boolean).join(" · ")}</span>
      </p>
      <p className="whitespace-nowrap text-xs text-muted sm:text-right">
        {fmtDate(ad.published, "D", lang)}
        {ad.deadline && <span className="sm:block"><span className="sm:hidden"> · </span>{t("se.until", { date: fmtDate(ad.deadline, "D", lang) })}</span>}
      </p>
    </li>
  ));
}

function Level() {
  const { t, ts } = useT();
  const { area } = useSwedenView();
  const ids = [`sweden.senior_ads.${area}`, `sweden.junior_ads.${area}`];
  const state = useApi<SeriesBatchResponse>(`/api/series?ids=${ids.join(",")}`);
  return (
    <DataGate state={state} skeleton={<Skeleton className="h-96 w-full rounded-2xl" />}>
      {(data) => {
        const [senior, junior] = ids.map((id) => data.series[id]);
        return senior && junior && (
          <Card>
            <CardHeader title={t("se.level")} info={<><p>{t("se.levelInfo")}</p><SourceNotes series={[senior, junior]} /></>} />
            <div className="space-y-3 p-3 sm:px-4">
              <LineChart height={280} label={t("se.level")} series={[{ name: "Senior", unit: ts(senior.unit), frequency: "M", points: senior.observations }, { name: "Junior", unit: ts(junior.unit), frequency: "M", points: junior.observations }]} />
              <SourceLine series={[senior, junior]} />
            </div>
          </Card>
        );
      }}
    </DataGate>
  );
}
