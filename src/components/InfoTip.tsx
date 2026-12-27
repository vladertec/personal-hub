"use client";

import { Info } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useT } from "@/lib/settings";

const MARGIN = 12;

/** Details that most visits do without: they open on hover, on a tap or with the keyboard. */
export function InfoTip({ children, label }: { children: ReactNode; label?: string }) {
  const { t } = useT();
  const box = useRef<HTMLSpanElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  // Next to the edge of a phone the bubble moves inwards instead of widening the page.
  useLayoutEffect(() => {
    const el = bubble.current;
    if (!open || !el) return;
    const { left, right } = el.getBoundingClientRect();
    const shift = Math.min(0, document.documentElement.clientWidth - MARGIN - right) + Math.max(0, MARGIN - left);
    if (shift) el.style.translate = `${shift}px 0`;
  }, [open]);

  return (
    <span ref={box} className="relative inline-flex shrink-0" onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)} onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}>
      <button
        type="button"
        aria-label={label ?? t("details")}
        aria-expanded={open}
        // With a mouse the bubble is already open by the time of the click.
        onClick={(e) => setOpen((was) => (e.detail > 0 && matchMedia("(hover: hover)").matches ? true : !was))}
        className="grid h-6 w-6 place-items-center rounded-full text-faint transition-colors hover:text-text aria-expanded:text-text pointer-coarse:h-9 pointer-coarse:w-9"
      >
        <Info size={15} aria-hidden />
      </button>
      {open && (
        <span ref={bubble} role="note" className="copy absolute left-1/2 top-full z-30 -ml-36 block w-72 max-w-[calc(100vw-1.5rem)] space-y-1.5 whitespace-normal rounded-xl border border-border bg-panel-2 p-3 text-left text-xs font-normal text-text shadow-lg">
          {children}
        </span>
      )}
    </span>
  );
}
