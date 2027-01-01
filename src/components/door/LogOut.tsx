"use client";

import { LogOut as Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { logOut, watchDoor } from "@/lib/door";
import { useT } from "@/lib/settings";

/** Ends the session on this device. `bare` leaves only the icon, for the narrow side menu. */
export function LogOut({ bare = false, className = "" }: { bare?: boolean; className?: string }) {
  const { t } = useT();
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  useEffect(watchDoor, []);

  const leave = async () => {
    setState("busy");
    if (!(await logOut())) setState("failed");
  };

  return (
    <button type="button" onClick={() => void leave()} disabled={state === "busy"} aria-label={t("door.leave")} title={t("door.leave")} className={`flex min-h-10 items-center gap-2 text-xs text-faint transition-colors hover:text-text disabled:opacity-60 ${className}`}>
      <Icon size={16} aria-hidden className="shrink-0" />
      {!bare && <span aria-live="polite">{t(state === "failed" ? "door.leaveFailed" : "door.leave")}</span>}
    </button>
  );
}
