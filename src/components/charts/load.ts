import { useEffect } from "react";

let code: Promise<typeof import("./echarts-setup")> | undefined;

/** The chart library, downloaded once. A failed download may be tried again. */
export function loadCharts() {
  code ??= import("./echarts-setup").catch((err) => {
    code = undefined;
    throw err;
  });
  return code;
}

/** For a page that opens with a chart: fetches the library next to the data, not after it. */
export function useChartCode() {
  useEffect(() => {
    loadCharts().catch(() => {});
  }, []);
}
