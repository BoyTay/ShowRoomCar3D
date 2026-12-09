import { Geist_Mono, Inter } from "next/font/google";

// Inter ships a Vietnamese subset; Geist does not.
export const fontSans = Inter({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
});
export const fontMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});
