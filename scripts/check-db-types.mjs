// Fails when src/types/database.ts is out of date with the local database schema.
import { execSync } from "node:child_process";
import fs from "node:fs";

const generated = execSync(
  "npx supabase gen types typescript --schema public",
  {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  },
);
const committed = fs.readFileSync("src/types/database.ts", "utf8");
const normalize = (s) => s.replace(/\r\n/g, "\n").trim();

if (normalize(generated) !== normalize(committed)) {
  console.error("src/types/database.ts is out of date. Run: npm run db:types");
  process.exit(1);
}
console.log("database types are up to date");
