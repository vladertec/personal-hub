import { HOME } from "@/workspaces/registry";
import { onWake } from "./wake";

/** Nobody has looked at the hub for this long: whoever comes back starts a new visit. */
const AWAY_MS = 10 * 60_000;
/** When somebody last looked at the hub, in any tab of this browser. */
const SEEN = "ph.seen";
/** This tab belongs to a visit. A tab that was closed, or brought back after the browser was closed, has lost it. */
const VISIT = "ph.visit";

/**
 * A new visit starts on the first page, at its top. Runs in the page before everything else and is
 * true when the first page is about to open. Reloading, the Back button and a link of the hub opened
 * in a new tab belong to the same visit, so there the reader stays where they were. The first page
 * itself opens anew when the browser has brought it back, because it would also bring back how far
 * down it was.
 */
export const VISIT_SCRIPT = `(function(home,away){try{var s=sessionStorage,l=localStorage,now=Date.now(),opened=performance.getEntriesByType("navigation")[0].type==="navigate",link=opened&&document.referrer.indexOf(location.origin+"/")===0,same=(s.getItem("${VISIT}")||link)&&now-l.getItem("${SEEN}")<away;s.setItem("${VISIT}","1");l.setItem("${SEEN}",now);if(same||opened&&location.pathname.replace(/^\\/(en|uk|ru)(?=\\/)/,"")===home)return false;document.documentElement.style.visibility="hidden";location.replace(home);return true}catch(e){return false}})(${JSON.stringify(HOME)},${AWAY_MS})`;

/**
 * The same for a page that stayed open. `start` opens the first page. Before that the server is asked
 * for it: a phone that has just been unlocked may have no connection yet, and then the page stays.
 */
export function watchVisit(start: () => void): () => void {
  const look = async () => {
    try {
      const away = Date.now() - Number(localStorage.getItem(SEEN)) >= AWAY_MS;
      localStorage.setItem(SEEN, String(Date.now()));
      if (away && (await fetch(HOME, { method: "HEAD", redirect: "manual", cache: "no-store" })).ok) start();
    } catch {
      // No storage or no connection. The reader stays on the page.
    }
  };
  // A page that the Back button takes out of the browser's memory has been asleep as well.
  const onShow = (e: PageTransitionEvent) => e.persisted && void look();
  window.addEventListener("pageshow", onShow);
  const sleep = onWake(() => void look());
  return () => {
    window.removeEventListener("pageshow", onShow);
    sleep();
  };
}
