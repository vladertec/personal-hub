/**
 * Who is inside. There are no accounts and no database: a signed cookie says when the
 * right password was typed on this device, and it is good for 30 days from then.
 * The signature needs both the secret and the hash of the password, so changing either
 * of them ends every session at once. Runs in the middleware and in the routes.
 */
export const SESSION_DAYS = 30;
const LIFE_MS = SESSION_DAYS * 86_400_000;
/** Two servers never agree on the time to the second. */
const SKEW_MS = 60_000;

const encoder = new TextEncoder();

/** The prefix makes a browser take the cookie only over https, from this host and for all of it. */
export const sessionCookie = (secure: boolean) => (secure ? "__Host-ph.session" : "ph.session");

/**
 * The cookie as the browser gets it. It is sent once more with every page that is opened, because some
 * browsers keep a cookie from a page longer than one from a script's request. Its life is counted
 * from the login each time, so sending it again never makes it longer.
 */
export const cookieOf = (token: string, secure: boolean, now = Date.now()) => ({
  name: sessionCookie(secure),
  value: token,
  path: "/",
  httpOnly: true,
  secure,
  sameSite: "lax" as const,
  maxAge: Math.round(Math.max(0, Math.min(LIFE_MS, parseInt(token, 36) + LIFE_MS - now)) / 1000),
});

/** Only a local copy runs without https. */
export const isSecure = (url: { protocol: string }) => url.protocol === "https:" || !!process.env.VERCEL;

function material(): string | null {
  const { HUB_SESSION_SECRET: secret, HUB_PASSWORD_HASH: hash } = process.env;
  return secret && secret.length >= 32 && hash ? `${secret}\n${hash}` : null;
}

/** Without a password nobody gets in. Only the development server, which nobody else can reach, stays open. */
export const isOpen = () => material() === null && process.env.NODE_ENV === "development";
export const isConfigured = () => material() !== null;

let signer: { from: string; key: Promise<CryptoKey> } | null = null;

function signingKey(): Promise<CryptoKey> | null {
  const from = material();
  if (!from) return null;
  if (signer?.from !== from) signer = { from, key: crypto.subtle.importKey("raw", encoder.encode(from), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]) };
  return signer.key;
}

const toText = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function toBytes(text: string): Uint8Array<ArrayBuffer> | null {
  try {
    return Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

const signed = (issued: string, nonce: string) => encoder.encode(`personal-hub session v1 ${issued}.${nonce}`);

export async function createSession(now = Date.now()): Promise<string> {
  const key = signingKey();
  if (!key) throw new Error("No password is set");
  const issued = now.toString(36);
  const nonce = toText(crypto.getRandomValues(new Uint8Array(16)));
  return `${issued}.${nonce}.${toText(await crypto.subtle.sign("HMAC", await key, signed(issued, nonce)))}`;
}

/** True for a cookie this server signed less than 30 days ago. */
export async function isSession(token: string | undefined, now = Date.now()): Promise<boolean> {
  const key = signingKey();
  const parts = token && token.length < 200 ? token.split(".") : [];
  if (!key || parts.length !== 3) return false;
  const [issued, nonce, signature] = parts;
  const mark = toBytes(signature);
  if (!mark || !/^[0-9a-z]{1,11}$/.test(issued)) return false;
  // The browser drops an old cookie by itself. This is for one that was copied out of it.
  const age = now - parseInt(issued, 36);
  if (age > LIFE_MS || age < -SKEW_MS) return false;
  return crypto.subtle.verify("HMAC", await key, mark, signed(issued, nonce));
}
