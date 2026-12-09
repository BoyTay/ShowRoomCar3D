import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["vi", "en"],
  defaultLocale: "vi",
  // Vietnamese URLs keep the SRS paths (/login); English gets a prefix (/en/login).
  localePrefix: "as-needed",
});

export type Locale = (typeof routing.locales)[number];
