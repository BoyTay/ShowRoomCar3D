// CI only: writes .env.local from `supabase status -o json` of the local stack,
// and exports MAILPIT_URL for the e2e helper. Usage:
//   npx supabase status -o json | node scripts/ci/write-env-local.mjs
import { randomBytes } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";

const status = JSON.parse(readFileSync(0, "utf8"));
const env = {
  NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  SUPABASE_SECRET_KEY: status.SECRET_KEY,
  CRON_SECRET: randomBytes(24).toString("hex"),
};
const missing = Object.entries(env).filter(([, v]) => !v);
if (missing.length) {
  console.error(
    `missing from supabase status: ${missing.map(([k]) => k).join(", ")}`,
  );
  process.exit(1);
}
writeFileSync(
  ".env.local",
  Object.entries(env)
    .map(([k, v]) => `${k}=${v}`)
    .join("\n") + "\n",
);
if (process.env.GITHUB_ENV) {
  appendFileSync(process.env.GITHUB_ENV, `MAILPIT_URL=${status.MAILPIT_URL}\n`);
}
console.log(`wrote .env.local (${Object.keys(env).length} variables)`);
