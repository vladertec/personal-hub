"use client";

import { useEffect } from "react";
import { PageMessage } from "@/components/PageMessage";
import { Button } from "@/components/ui";
import { useT } from "@/lib/settings";

/** At most once a minute by itself, so a part that is gone for good cannot start a loop. */
function mayReload(): boolean {
  try {
    const last = Number(sessionStorage.getItem("ph.reloaded") ?? 0);
    sessionStorage.setItem("ph.reloaded", String(Date.now()));
    return Date.now() - last > 60_000;
  } catch {
    return false;
  }
}

export default function PageError({ error, reset }: { error: Error; reset: () => void }) {
  const { t } = useT();
  // A part of the program did not arrive: no connection, or the hub was updated while the page was open. Only a new load helps.
  const missing = error.name === "ChunkLoadError";
  useEffect(() => {
    console.error(error);
    if (!missing) return;
    const again = () => window.location.reload();
    window.addEventListener("online", again);
    if (navigator.onLine && mayReload()) again();
    return () => window.removeEventListener("online", again);
  }, [error, missing]);
  return <PageMessage title={t(missing ? "missingTitle" : "errorTitle")} body={t(missing ? "missingBody" : "errorBody")} action={<Button onClick={missing ? () => window.location.reload() : reset}>{t("retry")}</Button>} />;
}
