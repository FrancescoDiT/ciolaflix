import localFont from "next/font/local";

/** Caratteri nel repository: la build non dipende dalla rete. */
export const bigShoulders = localFont({
  src: "./big-shoulders-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-big-shoulders",
  display: "swap",
});

export const figtree = localFont({
  src: "./figtree-latin-wght-normal.woff2",
  weight: "300 900",
  variable: "--font-figtree",
  display: "swap",
});
