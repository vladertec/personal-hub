import type { ReactNode } from "react";

/** A picture in the topic's colour. Decoration only: the title next to it says the same in words. */
export function EmojiTile({ emoji, size = "md" }: { emoji: string; size?: "sm" | "md" }) {
  const box = { sm: "h-7 w-7 text-sm rounded-lg", md: "h-9 w-9 text-lg rounded-xl" }[size];
  return <span aria-hidden className={`tile grid shrink-0 select-none place-items-center leading-none ${box}`}>{emoji}</span>;
}

/** One line on top of a page: its picture, its name, its state, and its filters on the right. The first chart follows at once. */
export function PageHeader({ emoji, title, state, children }: { emoji: string; title: string; state?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
      <div className="flex min-w-0 flex-1 basis-80 flex-wrap items-center gap-x-3 gap-y-1.5 short:basis-0">
        <h1 className="flex items-center gap-2.5 text-lg font-semibold leading-tight tracking-tight sm:text-xl"><EmojiTile emoji={emoji} size="sm" />{title}</h1>
        {/* It claims the same width before and after the verdict has arrived, so the page below never moves. */}
        {state && <div className={`max-sm:w-full sm:grow sm:basis-84 ${children ? "short:hidden" : ""}`}>{state}</div>}
      </div>
      {children && <div className="flex max-w-full items-center gap-2">{children}</div>}
    </header>
  );
}
