import { BottomBar, TopBar } from "@/components/shell/TopBar";
import { Visit } from "@/components/shell/Visit";
import { BACK_SCRIPT } from "@/lib/door";
import { EARLY_SCRIPT } from "@/lib/early";
import { VISIT_SCRIPT } from "@/lib/visit";

/** Everything behind the login: the switcher between projects stays while its pages change. */
export default function HubLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `${BACK_SCRIPT}if(!${VISIT_SCRIPT})${EARLY_SCRIPT}` }} />
      <Visit />
      <TopBar />
      {children}
      <BottomBar />
    </>
  );
}
