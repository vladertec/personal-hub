"use client";

import { ColumnChart } from "@/components/charts/ColumnChart";
import { Card, Emoji } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { useT } from "@/lib/settings";
import { CHECKED, GUIDE, type GuideCard } from "../config/guide";

export function GuideSection() {
  const { t, lang } = useT();
  return (
    <>
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2">{GUIDE.filter((g) => g.steps).map((g) => <Rule key={g.id} card={g} />)}</div>
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2 2xl:grid-cols-3 md:max-2xl:[&>*:last-child:nth-child(odd)]:col-span-2">{GUIDE.filter((g) => !g.steps).map((g) => <Rule key={g.id} card={g} />)}</div>
      <p className="text-xs text-muted">{t("se.checked", { date: fmtDate(CHECKED, "D", lang) })}</p>
    </>
  );
}

function Rule({ card }: { card: GuideCard }) {
  const { t, tl } = useT();
  const { steps } = card;
  return (
    <Card className="flex flex-col gap-3 p-3 sm:p-4">
      <h2 className="text-base font-semibold"><Emoji>{card.emoji}</Emoji>{tl(card.title)}</h2>
      {steps && (
        <ColumnChart
          height={170}
          good={0}
          caption={tl(steps.caption)}
          label={tl(steps.caption)}
          format={(v) => (steps.unit === "percent" ? `${v}%` : t("se.months", { n: v }))}
          columns={steps.columns.map((c) => ({ id: tl(c.tick), label: tl(c.tick), tick: tl(c.tick), value: c.value }))}
        />
      )}
      <ul className="copy space-y-1.5 text-[13px] leading-relaxed">{card.points.map((p) => <li key={p.en}>{tl(p)}</li>)}</ul>
      <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-xs">{card.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="text-accent hover:underline pointer-coarse:py-1.5">{l.text}</a>)}</p>
    </Card>
  );
}
