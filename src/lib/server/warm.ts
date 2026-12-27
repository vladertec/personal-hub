import { PULSE_IDS } from "@/features/pulse/server/pulse";
import { getSeriesEntry } from "@/lib/data/registry";

/** Main charts of the pages that the sector verdicts do not already load. */
const CHARTS = ["ai_index.world", "stock_index.world", "cpi.world", "job_market.world", "world_trade.world", "gold.world", "silver.world", "platinum.world", "palladium.world", "nickel.world", "gpr_daily.world", "luxury_shares.world", "ev_share.world", "real_house_prices.us", "sweden.all_ads.stockholm", "sweden.all_ads.sweden", "sweden.unemployment.stockholm", "sweden.it_notices"];

/** What the daily job loads before anyone opens a page. */
export const warmSeries = () => [...new Set([...CHARTS, ...PULSE_IDS])].map((id) => ({ id, spec: getSeriesEntry(id)?.spec }));
