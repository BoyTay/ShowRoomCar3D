import type { Metadata } from "next";
import Link from "next/link";
import { fontSans } from "./fonts";
import "./globals.css";

export const metadata: Metadata = { title: "404" };

// Rendered outside the [locale] layout, so it cannot use translations: show both languages.
export default function GlobalNotFound() {
  return (
    <html lang="vi" className={`${fontSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col items-center justify-center gap-2 text-center">
        {/* eslint-disable i18next/no-literal-string */}
        <h1 className="text-3xl font-semibold">404</h1>
        <p>Không tìm thấy trang · Page not found</p>
        <Link className="underline" href="/">
          Trang chủ · Home
        </Link>
        {/* eslint-enable i18next/no-literal-string */}
      </body>
    </html>
  );
}
