type Library = Promise<typeof import("./echarts-setup")>;

/** Downloads once. A failed download may be tried again. */
function once(download: () => Library): () => Library {
  let code: Library | undefined;
  return () => {
    code ??= download().catch((err) => {
      code = undefined;
      throw err;
    });
    return code;
  };
}

/** The chart library. */
export const loadCharts = once(() => import("./echarts-setup"));

/** The same library with the map of rectangles. */
export const loadMap = once(() => import("./echarts-treemap"));

/** On a slow connection the figures beside a chart must not wait for its library. */
export const afterPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve))));
