"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { watchVisit } from "@/lib/visit";
import { HOME } from "@/workspaces/registry";

/** Brings a reader who comes back after a while to the first page. The Back button still leads to where they were. */
export function Visit() {
  const router = useRouter();
  useEffect(() => watchVisit(() => {
    if (window.location.pathname === HOME) window.scrollTo(0, 0);
    else router.push(HOME);
  }), [router]);
  return null;
}
