import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { siteMessages } from "@/i18n/site-messages";
import messages from "../../messages/vi.json";

function* sources(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* sources(path);
    else if (path.endsWith(".tsx") || path.endsWith(".ts")) yield path;
  }
}

describe("siteMessages", () => {
  it("keeps every namespace a client component outside admin reads", () => {
    const site = siteMessages(messages);
    const missing = [];
    for (const file of sources("src")) {
      if (/[\\/]admin[\\/]/.test(file)) continue;
      const code = readFileSync(file, "utf8");
      if (!code.startsWith('"use client"')) continue;
      for (const [, name = ""] of code.matchAll(/useTranslations\("(\w+)/g)) {
        if (!(name in site)) missing.push(`${file}: ${name}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("drops the admin texts", () => {
    expect(siteMessages(messages)).not.toHaveProperty("AdminCars");
  });
});
