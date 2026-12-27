"use client";

import { useEffect } from "react";
import { PageMessage } from "@/components/PageMessage";
import { Button } from "@/components/ui";
import { useT } from "@/lib/settings";

export default function PageError({ error, reset }: { error: Error; reset: () => void }) {
  const { t } = useT();
  useEffect(() => console.error(error), [error]);
  return <PageMessage title={t("errorTitle")} body={t("errorBody")} action={<Button onClick={reset}>{t("retry")}</Button>} />;
}
