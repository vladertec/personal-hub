import "server-only";
import { hash, verify } from "@node-rs/argon2";

/** Algorithm 2 is Argon2id. 64 MB and three passes: about a tenth of a second for one login, and expensive for anybody who tries millions. */
const COST = { algorithm: 2, memoryCost: 65_536, timeCost: 3, parallelism: 1 };

/** The hash is stored in base64url. As it is, its dollar signs would be read as names of variables in an .env file. */
export const hashPassword = async (password: string) => Buffer.from(await hash(password, COST)).toString("base64url");

/** Each check takes 64 MB for a moment. A flood of them must not take the memory of the whole server. */
const AT_ONCE = 2;
const IN_LINE = 8;
let running = 0;
const line: (() => void)[] = [];

export class Busy extends Error {}

export async function isPassword(given: string): Promise<boolean> {
  const stored = process.env.HUB_PASSWORD_HASH;
  if (!stored) return false;
  if (running >= AT_ONCE) {
    if (line.length >= IN_LINE) throw new Busy();
    await new Promise<void>((resolve) => line.push(resolve));
  } else running++;
  try {
    return await verify(Buffer.from(stored, "base64url").toString("utf8"), given);
  } catch (error) {
    console.error("Login: the stored hash cannot be read:", error instanceof Error ? error.message : error);
    return false;
  } finally {
    const next = line.shift();
    if (next) next();
    else running--;
  }
}
