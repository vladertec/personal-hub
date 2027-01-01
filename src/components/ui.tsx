"use client";

import { Component, useEffect, useRef, type ReactNode } from "react";
import { useT } from "@/lib/settings";
import { InfoTip } from "./InfoTip";

export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={`rounded-2xl border border-border bg-panel ${className}`}><Boundary>{children}</Boundary></section>;
}

/** A card that fails to draw says so itself, and the rest of the page goes on. */
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("Card:", error);
  }
  render() {
    return this.state.failed ? <Failed onRetry={() => this.setState({ failed: false })} /> : this.props.children;
  }
}

function Failed({ onRetry }: { onRetry: () => void }) {
  const { t } = useT();
  return (
    <div className="p-3 sm:p-4">
      <Notice tone="error">{t("chartFailed")} <button type="button" className="underline" onClick={onRetry}>{t("retry")}</button></Notice>
    </div>
  );
}

/** Name of a card, its explanation behind an "i", and its controls. */
export function CardHeader({ title, info, right }: { title: ReactNode; info?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-3 pt-3 sm:px-4">
      <h2 className="flex min-w-0 flex-[1_1_12rem] items-center gap-1 text-[15px] font-semibold leading-snug sm:text-base">{title}{info && <InfoTip>{typeof info === "string" ? <p>{info}</p> : info}</InfoTip>}</h2>
      {right && <div className="flex max-w-full flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

interface SegmentedOption<T extends string> {
  id: T;
  label: ReactNode;
  disabled?: boolean;
  /** Can be chosen, but there is nothing to see: the page then explains why. */
  faint?: boolean;
  title?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = "md",
  fixed = false,
  label,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (v: T) => void;
  size?: "sm" | "md";
  /** Keeps its full width next to a neighbour that scrolls. */
  fixed?: boolean;
  label?: string;
}) {
  const box = useRef<HTMLDivElement>(null);

  // One row that scrolls on a phone, so sixteen periods do not push the chart off the screen.
  useEffect(() => {
    const on = box.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (box.current && on) box.current.scrollLeft = on.offsetLeft - (box.current.clientWidth - on.offsetWidth) / 2;
  }, [value]);

  return (
    <div ref={box} role="group" aria-label={label} className={`relative inline-flex w-fit gap-0.5 rounded-lg border border-border bg-panel p-0.5 ${fixed ? "shrink-0" : "min-w-0 max-w-full max-sm:overflow-x-auto max-sm:[scrollbar-width:none] sm:flex-wrap"}`}>
      {options.map((o) => {
        const selected = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            disabled={o.disabled}
            aria-pressed={selected}
            title={o.title ?? (typeof o.label === "string" ? o.label : undefined)}
            onClick={() => onChange(o.id)}
            className={`shrink-0 whitespace-nowrap rounded-md font-medium transition-colors duration-150 pointer-coarse:min-h-9 pointer-coarse:px-3 ${size === "sm" ? "px-2 py-1 text-[11px] leading-4" : "px-2.5 py-1.5 text-xs"} ${
              o.disabled
                ? `cursor-not-allowed text-faint/50 ${selected ? "bg-panel-2" : ""}`
                : selected
                  ? "bg-panel-2 text-text"
                  : o.faint
                    ? "text-faint hover:bg-panel-2/60 hover:text-muted"
                    : "text-muted hover:bg-panel-2/60 hover:text-text"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Holds the space of content that is on its way. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`skeleton ${className}`} />;
}

export function Button({ children, onClick, disabled, title, pressed, tone = "plain" }: { children: ReactNode; onClick: () => void; disabled?: boolean; title?: string; pressed?: boolean; tone?: "plain" | "accent" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-pressed={pressed}
      className={`inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:min-h-10 ${
        tone === "accent" ? "border-accent bg-accent text-white hover:opacity-90 dark:text-bg" : pressed ? "border-accent/50 bg-accent/10 text-text" : "border-border bg-panel text-muted hover:text-text"
      }`}
    >
      {children}
    </button>
  );
}

/** A picture next to a word. The word carries the meaning. */
export function Emoji({ children }: { children: ReactNode }) {
  return <span aria-hidden className="mr-[0.4em] inline-block w-[1.25em] text-center">{children}</span>;
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-muted">
      <span aria-hidden className="h-3 w-3 animate-spin rounded-full border-2 border-border border-t-accent motion-reduce:animate-none" />
      {label}
    </div>
  );
}

export function Notice({ tone = "info", className = "", children }: { tone?: "info" | "warn" | "error"; className?: string; children: ReactNode }) {
  const styles = {
    info: "border-border bg-panel-2 text-muted",
    warn: "border-warn/30 bg-warn/10 text-warn",
    error: "border-down/30 bg-down/10 text-down",
  }[tone];
  return <div className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${styles} ${className}`}>{children}</div>;
}

export function Change({ value, children }: { value: number | null; children: ReactNode }) {
  const color = value === null ? "text-muted" : value >= 0 ? "text-up" : "text-down";
  return <span className={`tabular-nums ${color}`}>{children}</span>;
}

export function Pill({ children }: { children: ReactNode }) {
  return <span className="rounded-md border border-border px-1.5 py-0.5 text-[11px] text-muted">{children}</span>;
}
