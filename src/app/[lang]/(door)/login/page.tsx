import type { Metadata } from "next";
import { LoginForm } from "@/components/door/LoginForm";
import { AppIcon } from "@/components/icons";
import { Preferences } from "@/components/shell/Preferences";
import { toneStyle } from "@/components/tones";
import { PREVIEW, SITE_NAME, pageMeta } from "@/lib/site";
import type { L10n, Lang } from "@/lib/types";

const TITLE: L10n = { en: "Log in", uk: "Вхід", ru: "Вход" };
const INTRO: L10n = { en: PREVIEW.description, uk: PREVIEW.description, ru: PREVIEW.description };

export async function generateMetadata({ params }: { params: Promise<{ lang: Lang }> }): Promise<Metadata> {
  return pageMeta((await params).lang, "/login", { title: TITLE, intro: INTRO });
}

/** A quiet chart line behind the card. It carries no data. */
const LINE = "M0 210C90 205 120 150 200 158S330 232 420 196S560 96 660 118S800 178 890 132S1040 30 1200 52";

export default function LoginPage() {
  return (
    <div style={toneStyle("markets")} className="relative flex min-h-dvh flex-col overflow-hidden">
      <svg aria-hidden viewBox="0 0 1200 260" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-[45svh] w-full">
        <defs>
          <linearGradient id="door-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--tone)" stopOpacity="0.08" /><stop offset="1" stopColor="var(--tone)" stopOpacity="0" /></linearGradient>
        </defs>
        <path d={`${LINE}V260H0Z`} fill="url(#door-fill)" />
        <path d={LINE} fill="none" stroke="var(--tone)" strokeOpacity="0.45" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="relative flex justify-end p-3 sm:p-4"><Preferences /></div>
      <main className="relative grid flex-1 place-items-center px-4 pb-24 pt-4">
        <div className="appear relative w-full max-w-[22rem] rounded-2xl border border-border bg-panel p-6 sm:p-7">
          <span className="tile grid h-11 w-11 place-items-center rounded-xl"><AppIcon name="hub" size={24} /></span>
          <h1 className="mt-4 text-xl font-semibold tracking-tight">{SITE_NAME}</h1>
          <LoginForm />
        </div>
      </main>
    </div>
  );
}
