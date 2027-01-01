"use client";

import { PageMessage } from "@/components/PageMessage";
import { useT } from "@/lib/settings";

export default function NotFound() {
  const { t } = useT();
  return <PageMessage title={t("notFoundTitle")} body={t("notFoundBody")} />;
}
