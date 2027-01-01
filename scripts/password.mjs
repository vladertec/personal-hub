#!/usr/bin/env node
/**
 * Sets the password of the hub. Nobody can read it back: only its Argon2id hash is kept.
 *   npm run password             asks for it and saves the hash and a new secret in .env.local
 *   npm run password -- --print  writes the two lines out instead, for the settings of a host
 * Every device has to log in again afterwards.
 */
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import readline from "node:readline";
import { hash } from "@node-rs/argon2";

const FILE = ".env.local";
const LEAST = 10;
/** The same cost as in src/lib/server/password.ts. */
const COST = { algorithm: 2, memoryCost: 65_536, timeCost: 3, parallelism: 1 };

function ask(question) {
  const { stdin, stderr } = process;
  const lines = readline.createInterface({ input: stdin, output: stdin.isTTY ? stderr : undefined, terminal: stdin.isTTY });
  return new Promise((resolve) => {
    lines.question(question, (answer) => {
      lines.close();
      if (stdin.isTTY) stderr.write("\n");
      resolve(answer);
    });
    // What is typed stays off the screen.
    if (stdin.isTTY) lines._writeToOutput = (text) => text.startsWith(question) && stderr.write(question);
  });
}

const password = await ask("New password: ");
if (password.length < LEAST) {
  console.error(`At least ${LEAST} characters, please.`);
  process.exit(1);
}
const values = {
  HUB_PASSWORD_HASH: Buffer.from(await hash(password, COST)).toString("base64url"),
  HUB_SESSION_SECRET: randomBytes(32).toString("base64url"),
};
const lines = Object.entries(values).map(([name, value]) => `${name}=${value}`);

if (process.argv.includes("--print")) console.log(lines.join("\n"));
else {
  const old = existsSync(FILE) ? readFileSync(FILE, "utf8").split("\n").filter((l) => !Object.keys(values).some((name) => l.startsWith(`${name}=`))) : [];
  writeFileSync(FILE, `${[...old.join("\n").trim().split("\n").filter(Boolean), ...lines].join("\n")}\n`, { mode: 0o600 });
  chmodSync(FILE, 0o600);
  console.error(`Saved in ${FILE}. Restart the server. A host such as Vercel needs both values among its environment variables.`);
}
