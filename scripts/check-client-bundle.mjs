// Fails the build if a secret reached the browser bundle (secret keys stay on the
// server). Run after `npm run build`.
//
// It looks for key *values*, not the bare words: supabase-js and src/lib/env.ts
// legitimately contain the strings "sb_secret_" and "service_role" as guards.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = ".next/static";
if (!existsSync(ROOT)) {
  console.error(
    `check-client-bundle: ${ROOT} not found, run npm run build first`,
  );
  process.exit(2);
}
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

/** New-style secret key: the prefix followed by a key body. */
const SECRET_KEY = /sb_secret_[A-Za-z0-9_-]{16,}/;
/** Any JWT; flagged when its payload claims the service_role. */
const JWT = /eyJ[A-Za-z0-9_-]{8,}\.(eyJ[A-Za-z0-9_-]{8,})\.[A-Za-z0-9_-]{8,}/g;

const exactValues = [
  "SUPABASE_SECRET_KEY",
  "CRON_SECRET",
  "VNPAY_HASH_SECRET",
  "CHATBOT_API_KEY",
]
  .map((name) => ({ name, value: process.env[name] }))
  .filter(({ value }) => value && value.length >= 8);

function isServiceRoleJwt(payloadB64) {
  try {
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString());
    return payload?.role === "service_role";
  } catch {
    return false;
  }
}

function* jsFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* jsFiles(path);
    else if (entry.name.endsWith(".js")) yield path;
  }
}

let files = 0;
const leaks = [];
for (const file of jsFiles(ROOT)) {
  files++;
  const text = readFileSync(file, "utf8");
  if (SECRET_KEY.test(text)) leaks.push(`${file}: contains an sb_secret_ key`);
  for (const [, payload] of text.matchAll(JWT)) {
    if (isServiceRoleJwt(payload))
      leaks.push(`${file}: contains a service_role JWT`);
  }
  for (const { name, value } of exactValues) {
    if (text.includes(value))
      leaks.push(`${file}: contains the value of ${name}`);
  }
}

if (leaks.length) {
  console.error(leaks.join("\n"));
  process.exit(1);
}
console.log(`client bundle clean (${files} files)`);
