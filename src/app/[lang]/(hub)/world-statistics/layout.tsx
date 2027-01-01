import { ProjectShell } from "@/components/shell/ProjectShell";

/** The terms of the FRED API ask for this sentence, word for word. */
const FRED_NOTICE = "This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis.";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ProjectShell slug="world-statistics">
      {children}
      {process.env.FRED_API_KEY && <p lang="en" className="mt-6 text-xs text-muted">{FRED_NOTICE}</p>}
    </ProjectShell>
  );
}
