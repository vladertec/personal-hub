import { useEffect, useState } from "react";

let settled = false;

/** False until the page has loaded and the browser has nothing to do. Pages the reader may open next can wait for that. */
export function useSettled(): boolean {
  const [ready, setReady] = useState(settled);
  useEffect(() => {
    if (settled) return;
    let timer: ReturnType<typeof setTimeout>;
    const done = () => {
      settled = true;
      setReady(true);
    };
    const start = () => {
      timer = setTimeout(() => ("requestIdleCallback" in window ? requestIdleCallback(done, { timeout: 3_000 }) : done()), 1_000);
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("load", start);
    };
  }, []);
  return ready;
}

/** Downloads parts of the program the reader may need next, so a page also opens when the connection is lost meanwhile. */
export function useAhead(parts: (() => Promise<unknown>)[]) {
  const ready = useSettled();
  useEffect(() => {
    if (ready) for (const part of parts) part().catch(() => {});
  }, [ready, parts]);
}
