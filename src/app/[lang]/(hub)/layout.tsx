import { BottomBar, TopBar } from "@/components/shell/TopBar";
import { BACK_SCRIPT } from "@/lib/door";
import { EARLY_SCRIPT } from "@/lib/early";

/** Everything behind the login: the switcher between projects stays while its pages change. */
export default function HubLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: BACK_SCRIPT + EARLY_SCRIPT }} />
      <TopBar />
      {children}
      <BottomBar />
    </>
  );
}
