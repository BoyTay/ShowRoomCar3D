import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { notFound } from "next/navigation";
import * as rootParams from "next/root-params";
import { routing } from "./routing";

/** Root params exist while rendering a route, but not inside a Server Action. */
async function rootLocale(): Promise<string | undefined> {
  try {
    return await rootParams.locale();
  } catch {
    return undefined;
  }
}

export default getRequestConfig(async ({ locale, requestLocale }) => {
  if (!locale) {
    // In a Server Action, fall back to the locale header the proxy sets on every request.
    const candidate = (await rootLocale()) ?? (await requestLocale);
    if (hasLocale(routing.locales, candidate)) locale = candidate;
    else notFound();
  }
  return {
    locale,
    // The showroom is in Vietnam: render dates in its time zone on server and client.
    timeZone: "Asia/Ho_Chi_Minh",
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
