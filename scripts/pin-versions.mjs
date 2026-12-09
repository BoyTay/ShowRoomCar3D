// Replace ^/~ ranges in package.json with the exact installed version.
import fs from "node:fs";

const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const p = read("package.json");
for (const k of ["dependencies", "devDependencies"])
  for (const n in p[k] ?? {})
    if (/^[\^~]/.test(p[k][n]))
      p[k][n] = read(`node_modules/${n}/package.json`).version;
fs.writeFileSync("package.json", JSON.stringify(p, null, 2) + "\n");
