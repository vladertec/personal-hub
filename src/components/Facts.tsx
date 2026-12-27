import type { ReactNode } from "react";

/** A number with its label, for the row above a chart. */
export function Fact({ label, value, hint, strong = false }: { label: string; value: ReactNode; hint?: ReactNode; strong?: boolean }) {
  return (
    <div className="min-w-0 sm:max-w-60">
      <dt className="text-xs text-muted">{label}</dt>
      <dd>
        <span className={`block font-semibold tabular-nums leading-8 ${strong ? "text-2xl" : "text-lg"}`}>{value}</span>
        {hint && <span className="block text-xs leading-snug text-muted">{hint}</span>}
      </dd>
    </div>
  );
}

export const Facts = ({ children }: { children: ReactNode }) => <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:flex-wrap sm:gap-x-10">{children}</dl>;
