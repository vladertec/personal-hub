import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BottomBar, TopBar } from "@/components/shell/TopBar";
import { isLang, LANGS } from "@/lib/lang";
import { QueryWatcher } from "@/lib/query";
import { SettingsProvider } from "@/lib/settings";
import { SITE_NAME, siteUrl } from "@/lib/site";
import { Words } from "@/shared/i18n/Words";
import "../globals.css";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  applicationName: SITE_NAME,
  robots: { index: false, follow: false, noarchive: true, nosnippet: true, noimageindex: true },
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b1220",
};

export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

/** Runs before the first paint, so a saved light theme never flashes dark. */
const THEME_SCRIPT = `try{if(localStorage.getItem("ph.theme")==="light")document.documentElement.classList.replace("dark","light")}catch(e){}`;

export default async function RootLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <html lang={lang} className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {/* Browsers ask for this file without the sign-in cookie unless told otherwise. */}
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
      </head>
      <body className="antialiased">
        <Suspense>
          <QueryWatcher />
        </Suspense>
        <Words lang={lang}>
          <SettingsProvider>
            <TopBar />
            {children}
            <BottomBar />
          </SettingsProvider>
        </Words>
      </body>
    </html>
  );
}
