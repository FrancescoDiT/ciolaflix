/**
 * Attributes for the heading that shows a title, which is often in another language than the page. The direction of the text comes
 * from its letters. Japanese has to be declared, or the browser takes the characters it shares with Chinese from a Chinese typeface.
 */
export function titleLanguage(title: string) {
  return { dir: "auto", lang: /[\u3040-\u30ff]/.test(title) ? "ja" : undefined } as const;
}

/** Scripts with marks above and below their letters, and those that also have whole letters there. */
const TALL_SCRIPT =
  /[\p{Script=Arabic}\p{Script=Thai}\p{Script=Lao}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Tamil}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Sinhala}]/u;
const TALLEST_SCRIPT = /[\p{Script=Telugu}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Tibetan}]/u;

/** Line height that a title needs because of its script. The others have the one of their heading. */
export function scriptLeading(title: string): number | undefined {
  if (TALLEST_SCRIPT.test(title)) return 1.5;
  return TALL_SCRIPT.test(title) ? 1.3 : undefined;
}
