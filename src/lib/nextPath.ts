/** Where to go after the login: a page of the hub, never another site. */
export function nextPath(wanted: string | null | undefined): string {
  const here = "https://hub.invalid";
  try {
    if (!wanted?.startsWith("/") || wanted.length > 500) return "/";
    const url = new URL(wanted, here);
    // "/x/..//site" has become "//site" by now, which a browser reads as another host.
    if (url.origin !== here || url.pathname.startsWith("//") || /^\/(?:api\/|(?:(?:en|uk|ru)\/)?login(?:\/|$)|_next\/)/.test(url.pathname)) return "/";
    return url.pathname + url.search;
  } catch {
    return "/";
  }
}
