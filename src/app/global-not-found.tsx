import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { fontSans } from "./fonts";
import "./globals.css";

export const metadata: Metadata = { title: "404" };

// Rendered outside the [locale] layout, so it cannot use translations: show both languages.
export default function GlobalNotFound() {
  return (
    <html lang="vi" className={`${fontSans} h-full antialiased`}>
      <body className="flex min-h-full flex-col justify-center">
        {/* eslint-disable i18next/no-literal-string */}
        <main className="mx-auto flex w-full max-w-xl flex-col items-start gap-4 px-5 py-24">
          <h1 className="text-3xl sm:text-4xl">Không tìm thấy trang</h1>
          <p className="text-muted-foreground">
            Trang bạn tìm không tồn tại hoặc đã bị chuyển đi.{" "}
            <span lang="en">This page does not exist or has moved.</span>
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link href="/" className={buttonVariants({ size: "lg" })}>
              Về trang chủ
            </Link>
            <Link
              href="/en"
              lang="en"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              Home in English
            </Link>
          </div>
        </main>
        {/* eslint-enable i18next/no-literal-string */}
      </body>
    </html>
  );
}
