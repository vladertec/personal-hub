/** Raise when a downloaded series is read or corrected in a new way, so old copies on the server are not used. */
export const DATA_VERSION = "v12";

/**
 * A fingerprint of the program, set by next.config.ts. Answers calculated here, and
 * the copies of them in every reader's browser, carry it. A new version of the hub
 * therefore never meets an answer written by an old one.
 */
export const BUILD = `${DATA_VERSION}-${process.env.NEXT_PUBLIC_BUILD ?? "dev"}`;
