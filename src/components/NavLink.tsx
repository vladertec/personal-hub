"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useSettled } from "@/lib/useSettled";

/** A link whose page is fetched ahead, but only when this page has everything it needs. */
export function NavLink(props: ComponentProps<typeof Link>) {
  const settled = useSettled();
  return <Link prefetch={settled ? null : false} {...props} />;
}
