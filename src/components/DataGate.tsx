"use client";

import type { ReactNode } from "react";
import { Notice, Skeleton } from "@/components/ui";
import { useT } from "@/lib/settings";

/** Placeholder, error with a retry button, or the content. An older copy says so. */
export function DataGate<T extends object>({
  state,
  skeleton,
  children,
}: {
  skeleton?: ReactNode;
  state: { data?: T; previous?: T; error?: string; loading: boolean; retry: () => void };
  children: (data: T) => ReactNode;
}) {
  const { t } = useT();
  const shown = state.data ?? state.previous;
  if (!shown && state.loading) {
    if (skeleton) return <div aria-busy aria-label={t("loading")}>{skeleton}</div>;
    return (
      <div className="space-y-3 sm:space-y-4" aria-busy aria-label={t("loading")}>
        <Skeleton className="h-16 w-full rounded-2xl" />
        <Skeleton className="card-hero w-full rounded-2xl" />
      </div>
    );
  }
  if (!shown) {
    return (
      <Notice tone="error">
        {t("error")}
        <button type="button" onClick={state.retry} className="ml-2 underline">
          {t("retry")}
        </button>
      </Notice>
    );
  }
  return (
    <>
      {"stale" in shown && shown.stale === true && <Notice tone="warn">{t("stale")}</Notice>}
      {children(shown)}
    </>
  );
}
