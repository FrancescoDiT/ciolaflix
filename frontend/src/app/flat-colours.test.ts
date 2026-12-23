// @vitest-environment node
import { globSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

/**
 * The site uses flat colours only. This covers CSS functions, SVG and canvas gradients, and Tailwind's gradient and fading
 * mask classes.
 */
const GRADIENT =
  /(?:linear|radial|conic)-?gradient|\b(?:bg|mask)-(?:linear|radial|conic|gradient)\b|\bmask-(?:[trblxy]|circle|ellipse)-(?:from|to)\b|\bbackdrop-blur/i;

it("no gradient in the source or in the images", () => {
  const files = globSync(["src/**/*.{ts,tsx,css,svg}", "public/**/*.svg"]).filter((file) => !file.endsWith("flat-colours.test.ts"));
  expect(files.length).toBeGreaterThan(50);
  expect(files).toContain("public/tmdb-white.svg");
  const found = files.flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .flatMap((line, index) => (GRADIENT.test(line) ? [`${file}:${index + 1}`] : [])),
  );
  expect(found).toEqual([]);
});

it.each(["linear-gradient(red, blue)", "<radialGradient>", "createLinearGradient(", "bg-linear-to-r", "bg-gradient-to-t", "mask-b-from-50%"])(
  "%s would be caught",
  (sample) => expect(sample).toMatch(GRADIENT),
);
