import { cn } from "cn";
import type { CSSProperties } from "react";
import { fitTitle, PAGE_TITLE_FONT_SHARE, pageTitleStretch, TITLE_FONT_SHARE, WHOLE_WORD } from "@/lib/fit-title";
import { scriptLeading, titleLanguage } from "./title-language";

/** Letters as tall as the line. The browser chooses where these titles break, so all their lines are looser. */
const FULL_HEIGHT = /[\u3040-\u30ff\p{Script=Han}]/u;

/** These two are for text with the accents written apart from the letters. */
const BELOW_THE_LINE = /[gjŋpqyŊQ,;„()[\]βγζημξρςφχψДЦЩдруфцщ\p{Script=Georgian}\p{Script=Armenian}\p{Script=Hebrew}\u0323-\u0331]/u;
const ABOVE_CAPITALS = /[A-ZЀ-Яhl]\p{M}*[\u0300-\u0314]|[\u0300-\u0314]{2}/u;

const cqi = (share: number) => `${(share * 100).toFixed(2)}cqi`;

/** Line height. The lines are close together, but not so much that their letters touch. */
function leadingOf(title: string, lines: string[]): number {
  const texts = lines.map((line) => line.normalize("NFD"));
  const isLoose =
    FULL_HEIGHT.test(title) || texts.slice(1).some((text, index) => BELOW_THE_LINE.test(texts[index]!) || ABOVE_CAPITALS.test(text));
  return scriptLeading(title) ?? (isLoose ? 1.08 : 0.92);
}

type FittedTitleProps = {
  as: "h1" | "h2";
  id?: string;
  title: string;
  /** From tablets up it has the size of every other page title instead of filling its column. */
  isPageTitle?: boolean;
  className?: string;
};

/** Title as wide as its column. */
export function FittedTitle({ as: Heading, id, title, isPageTitle = false, className }: FittedTitleProps) {
  const { lines, scale } = fitTitle(title);
  const leading = leadingOf(title, lines.map(({ text }) => text));
  const language = titleLanguage(title);
  const isJapanese = language.lang === "ja";
  return (
    <div className={cn("@container w-full max-w-[44rem] short:max-w-[21rem]", className)}>
      <Heading
        id={id}
        {...language}
        className={cn(
          // At the left edge in every language, like everything else in the page.
          "text-left text-(length:--size) leading-(--leading) font-black text-balance wrap-break-word",
          isJapanese ? "font-display-ja [word-break:auto-phrase]" : "font-display",
          isPageTitle && "sm:text-(length:--page-size) sm:font-stretch-(--page-stretch)",
          isPageTitle && leading < 1.2 && "sm:leading-none",
        )}
        style={
          {
            "--size": cqi(TITLE_FONT_SHARE * scale),
            "--leading": leading,
            ...(isPageTitle && { "--page-size": cqi(PAGE_TITLE_FONT_SHARE), "--page-stretch": `${pageTitleStretch(title)}%` }),
          } as CSSProperties
        }
      >
        {lines.map(({ text, stretch, dash }, index) => (
          <span
            key={index}
            className={cn("block [font-stretch:var(--stretch)]", isPageTitle && "sm:inline sm:[font-stretch:inherit]")}
            style={{ "--stretch": `${stretch}%` } as CSSProperties}
          >
            {isJapanese ? <JapaneseText text={text} /> : text}
            {dash ? <span className={cn("sr-only", isPageTitle && "sm:not-sr-only")}> {dash}</span> : null}{" "}
          </span>
        ))}
      </Heading>
    </div>
  );
}

/** Its whole words do not break. Not every browser has auto-phrase, and those that do break the long ones. */
function JapaneseText({ text }: { text: string }) {
  // They are in the odd places.
  return text.split(WHOLE_WORD).map((part, index) => (index % 2 === 1 ? <span key={index} className="whitespace-nowrap">{part}</span> : part));
}
