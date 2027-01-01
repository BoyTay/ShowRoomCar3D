import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { ChatBox } from "@/components/chat/chat-box";
import { SettingsPanel } from "@/components/settings";
import { SiteEffects } from "@/components/site-effects";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { routing } from "@/i18n/routing";
import { siteMessages } from "@/i18n/site-messages";
import { shareMeta } from "@/lib/share";
import { absoluteUrl } from "@/lib/site-url";
import { fontMono, fontSans } from "../fonts";
import "../globals.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Metadata" });
  return {
    title: { default: t("title"), template: `%s | ${t("name")}` },
    description: t("description"),
    metadataBase: new URL(absoluteUrl("/")),
    ...shareMeta(),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const messages = siteMessages(await getMessages({ locale }));

  return (
    <html
      lang={locale}
      className={`${fontSans} ${fontMono.variable} h-full antialiased`}
    >
      <body className="group/site flex min-h-full flex-col">
        <NextIntlClientProvider messages={messages}>
          <SiteHeader />
          {/* Pages come in one after the other; the header stays where it is. */}
          <ViewTransition
            update={{ page: "page", room: "room", default: "none" }}
            default="none"
          >
            {children}
          </ViewTransition>
          <SiteFooter />
          <Suspense fallback={null}>
            <SettingsPanel />
          </Suspense>
          <Suspense fallback={null}>
            <ChatBox />
          </Suspense>
          <SiteEffects />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
