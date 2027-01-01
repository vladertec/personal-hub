import { clearStored } from "./clientStore";
import { forgetGoodUntil } from "./early";
import { visiblePath } from "./lang";

/** Set when somebody leaves, so that other tabs and pages kept for the Back button close too. It is no proof of anything. */
const LEFT = "ph.left";

/**
 * Runs first in every page behind the login. The Back button takes a page and its figures out of the
 * browser's cache without asking the server, so after leaving such a page shows the login instead.
 */
export const BACK_SCRIPT = `try{if(localStorage.getItem("${LEFT}")&&performance.getEntriesByType("navigation")[0].type==="back_forward"){document.documentElement.style.visibility="hidden";location.replace("/login")}}catch(e){}`;

let leaving = false;

/** The session has ended. The login brings the reader back to the same page. The promise never settles, so no error flashes up. */
export function toLogin(): Promise<never> {
  if (!leaving) {
    leaving = true;
    const { pathname, search } = window.location;
    window.location.replace(`/login?next=${encodeURIComponent(visiblePath(pathname) + search)}`);
  }
  return new Promise(() => undefined);
}

/** Nobody is inside, so nothing that was seen inside stays on the device. */
export async function forgetFigures() {
  forgetGoodUntil();
  await clearStored();
}

/** Ends the session on this device and removes the stored figures. False when the server did not answer. */
export async function logOut(): Promise<boolean> {
  try {
    const res = await fetch("/api/session", { method: "DELETE", headers: { Accept: "application/json" } });
    if (!res.ok) return false;
  } catch {
    return false;
  }
  await forgetFigures();
  try {
    localStorage.setItem(LEFT, "1");
  } catch {
    // Without storage only this tab closes at once. The others ask for the password at their next request.
  }
  window.location.replace("/login");
  return true;
}

/** Called after the right password. */
export function cameIn() {
  try {
    localStorage.removeItem(LEFT);
  } catch {
    // See above.
  }
}

export function watchDoor(): () => void {
  const onStorage = (e: StorageEvent) => e.key === LEFT && e.newValue && window.location.replace("/login");
  const onShow = (e: PageTransitionEvent) => {
    if (!e.persisted) return;
    leaving = false;
    if (localStorage.getItem(LEFT)) window.location.replace("/login");
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener("pageshow", onShow);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("pageshow", onShow);
  };
}
