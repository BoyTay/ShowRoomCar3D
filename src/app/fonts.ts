import { Geist_Mono } from "next/font/google";
import localFont from "next/font/local";

// Inter 4.001 as Google Fonts splits it, self-hosted as three families. In
// Google's own CSS the large latin-ext file also claims đ, ă, ơ, ư and ₫, so
// every Vietnamese page downloaded it. Here the Vietnamese file comes first
// in the stack (globals.css) and latin-ext loads only for what is left.
// Inter is under the SIL Open Font License, see content-licensing.md.
const latin = localFont({
  src: "./fonts-inter/latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
    },
  ],
});
const vietnamese = localFont({
  src: "./fonts-inter/vietnamese.woff2",
  variable: "--font-inter-vietnamese",
  weight: "100 900",
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB",
    },
  ],
});
// Last in the stack: it also brings the Arial fallback sized like Inter.
const latinExt = localFont({
  src: "./fonts-inter/latin-ext.woff2",
  variable: "--font-inter-ext",
  weight: "100 900",
  preload: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF",
    },
  ],
});

/** Class names that define the variables `--font-sans` is made of. */
export const fontSans = `${latin.variable} ${vietnamese.variable} ${latinExt.variable}`;

export const fontMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  // Only a few admin fields use it: not worth a download on every page.
  preload: false,
});
