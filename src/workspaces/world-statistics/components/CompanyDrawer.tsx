"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { CompanyMark } from "@/components/charts/CompanyMark";
import { LineChart } from "@/components/charts/LineChart";
import { Change, Pill } from "@/components/ui";
import { fmtCompact, fmtDate, fmtNumber, fmtPct, fmtUsd } from "@/lib/format";
import { useT } from "@/lib/settings";
import type { DictKey } from "@/shared/i18n";
import type { MarketItem, Observation, PeriodId } from "@/lib/types";

interface Props {
  item: MarketItem;
  points: Observation[];
  period: PeriodId;
  onClose: () => void;
}

function countryName(code: string, lang: string): string {
  return new Intl.DisplayNames([lang], { type: "region" }).of(code) ?? code;
}

export function CompanyDrawer({ item, points, period, onClose }: Props) {
  const { t, tp, ts, lang } = useT();
  const groupKey = (item.exposure ? `sub.${item.group}` : `sec.${item.group}`) as DictKey;

  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const rows: [string, React.ReactNode][] = [
    [t("exchange"), item.exchange],
    [t("currency"), item.currency],
    ...(item.country ? ([[t("country"), countryName(item.country, lang)]] as [string, React.ReactNode][]) : []),
    [t("price"), `${fmtNumber(item.price, 2, lang)} ${item.currency}`],
    [t("marketCap"), item.marketCap ? `${fmtCompact(item.marketCap, lang)} ${item.capCurrency} · ${fmtUsd(item.marketCapUsd, lang)}` : "—"],
  ];
  if (item.exposure) rows.push([t("exposure"), t(`exposure.${item.exposure}`)]);
  if (item.listingNote) rows.push([t("listing"), ts(item.listingNote)]);

  return (
    <dialog
      ref={dialog}
      aria-label={item.name}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-lg overflow-y-auto border-l border-border bg-panel p-0 text-text backdrop:bg-black/50"
    >
      <div className="min-h-full p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CompanyMark symbol={item.symbol} name={item.name} />
              <h2 className="text-lg font-semibold">{item.name}</h2>
              <Pill>{item.symbol}</Pill>
            </div>
            <p className="mt-1 text-xs text-muted">{t(groupKey)}</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} aria-label={t("close")} className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted hover:text-text pointer-coarse:h-10 pointer-coarse:w-10">
              <X size={15} aria-hidden />
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-baseline gap-3">
          <span className="text-2xl font-semibold">
            <Change value={item.changePct}>{fmtPct(item.changePct, lang)}</Change>
          </span>
          <span className="text-xs text-muted">
            {tp(period)} · {item.firstDate && fmtDate(item.firstDate, "D", lang)} → {points.length > 0 && fmtDate(points[points.length - 1][0], "D", lang)}
          </span>
        </div>
        {item.partial && item.firstDate && <p className="mt-1 text-xs text-warn">{t("partialListing", { date: fmtDate(item.firstDate, "D", lang) })}</p>}

        <div className="mt-4 rounded-lg border border-border bg-bg/40 p-2">
          <LineChart height={260} series={[{ name: item.symbol, points, unit: item.currency, frequency: "D", ink: (item.changePct ?? 0) < 0 ? "down" : "up" }]} />
        </div>

        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>

        <a
          href={`https://finance.yahoo.com/quote/${encodeURIComponent(item.symbol)}`}
          target="_blank"
          rel="noreferrer"
          className="mt-5 inline-block text-xs text-accent hover:underline"
        >
          {t("openOriginal")} ↗ Yahoo Finance
        </a>
      </div>
    </dialog>
  );
}
