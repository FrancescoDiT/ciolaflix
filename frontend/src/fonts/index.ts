import { cn } from "cn";
import localFont from "next/font/local";

/** Fonts live in the repository: the build does not depend on the network. */

/** Titles. Its width can go from 50% to 150%, so short and long titles both fill their line. */
const anybody = localFont({
  src: "./anybody-latin-wdth-normal.woff2",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "50% 150%" }],
  variable: "--font-anybody",
  display: "swap",
});

/** Everything else. */
const instrumentSans = localFont({
  src: "./instrument-sans-latin-wght-normal.woff2",
  weight: "400 700",
  variable: "--font-instrument-sans",
  display: "swap",
});

/*
 * The letters of the other European languages and of Turkish. The browser downloads these files only for a page that has one of the
 * characters in unicode-range. In globals.css they come before the files above: next/font puts Arial right after each of those, and
 * Arial has these letters too.
 */

/** The accents, from U+0300 to U+0323, are there because the browser puts most Vietnamese letters together from two characters. */
const anybodyExt = localFont({
  src: "./anybody-latin-ext-wdth-normal.woff2",
  weight: "100 900",
  declarations: [
    { prop: "font-stretch", value: "50% 150%" },
    {
      prop: "unicode-range",
      value: "U+0100-0130, U+0132-0151, U+0154-024F, U+0259, U+02C7, U+02C9, U+02DD, U+0300-0301, U+0303, U+0309, U+0323, U+1E00-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0",
    },
  ],
  variable: "--font-anybody-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

const instrumentSansExt = localFont({
  src: "./instrument-sans-latin-ext-wght-normal.woff2",
  weight: "400 700",
  declarations: [{ prop: "unicode-range", value: "U+0100-0130, U+0132-0151, U+0154-024F, U+02C7, U+02DD, U+1E80-1E85, U+1E9E, U+1EF2-1EF3" }],
  variable: "--font-instrument-sans-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

/** The variables that globals.css needs. They go on the root element of every layout. */
export const fontVariables = cn(anybody.variable, anybodyExt.variable, instrumentSans.variable, instrumentSansExt.variable);
