import { ProjectShell } from "@/components/shell/ProjectShell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ProjectShell slug="crypto-intelligence">{children}</ProjectShell>;
}
