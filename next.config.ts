import type { NextConfig } from "next";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots";
import createNextIntlPlugin from "next-intl/plugin";
import { securityHeaders } from "./src/lib/security-headers";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Right after a car was edited its page streams the name and picture for
  // links behind the <head>, where the apps' readers do not look. Those on this
  // list wait for them. Next's own list lacks the apps used here.
  htmlLimitedBots: new RegExp(
    `${HTML_LIMITED_BOT_UA_RE.source}|bot\\b|crawler|preview|Zalo|Viber|Telegram`,
    "i",
  ),
  partialPrefetching: true,
  experimental: {
    globalNotFound: true,
    inlineCss: true,
  },
  headers: async () => [
    {
      source: "/:path*",
      headers: securityHeaders({
        supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
        payUrl: process.env.VNPAY_PAY_URL,
        dev: process.env.NODE_ENV === "development",
      }),
    },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
