import { Geist_Mono } from "next/font/google";
import localFont from "next/font/local";

// Archivo (SIL Open Font License, see content-licensing.md), cut down for the
// 60 KB of fonts a page may preload: the text face keeps weights 400 to 700 at
// normal width, the heading face is one cut, 118% wide at weight 600.
// Each is split like Google Fonts does. In Google's own CSS the large
// latin-ext file also claims đ, ă, ơ, ư and ₫, so every Vietnamese page would
// download it. Here the Vietnamese file comes first in the stack
// (globals.css) and latin-ext loads only for what is left.
const latin = localFont({
  src: "./fonts-archivo/latin.woff2",
  variable: "--font-archivo",
  weight: "400 700",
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
  src: "./fonts-archivo/vietnamese.woff2",
  variable: "--font-archivo-vietnamese",
  weight: "400 700",
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB",
    },
  ],
});
// Last in the stack: it also brings the Arial fallback sized like Archivo.
const latinExt = localFont({
  src: "./fonts-archivo/latin-ext.woff2",
  variable: "--font-archivo-ext",
  weight: "400 700",
  preload: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF",
    },
  ],
});

const wideLatin = localFont({
  src: "./fonts-archivo/wide-latin.woff2",
  variable: "--font-wide",
  weight: "600",
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
    },
  ],
});
const wideVietnamese = localFont({
  src: "./fonts-archivo/wide-vietnamese.woff2",
  variable: "--font-wide-vietnamese",
  weight: "600",
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB",
    },
  ],
});
const wideLatinExt = localFont({
  src: "./fonts-archivo/wide-latin-ext.woff2",
  variable: "--font-wide-ext",
  weight: "600",
  preload: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF",
    },
  ],
});

/** Class names that define what `--font-sans` and `--font-heading` are made of. */
export const fontSans = [
  latin,
  vietnamese,
  latinExt,
  wideLatin,
  wideVietnamese,
  wideLatinExt,
]
  .map((font) => font.variable)
  .join(" ");

export const fontMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  // Only a few admin fields use it: not worth a download on every page.
  preload: false,
});
