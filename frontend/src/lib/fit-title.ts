/**
 * Makes a title fill its column by choosing line breaks and letter width (the title font goes from 50% to 150%).
 * It is computed from the length of the letters, not measured in the page, so the server already sends the final result and
 * nothing moves after loading.
 */

/** Size of the title font, as a share of the column width. The column has to be a container (container-type: inline-size). */
export const TITLE_FONT_SHARE = 0.17;

const MIN_STRETCH = 62;
const MAX_STRETCH = 150;
/** At this size the text is still easy to read: a word that does not fit breaks instead of getting smaller. */
const MIN_SCALE = 0.4;
/** Width of the column in em, at scale 1. A bit less than the whole line: the widths below are rounded. */
const LINE_WIDTH = 0.96 / TITLE_FONT_SHARE;
/** Width in em of an ordinary letter at weight 900: 0.72 at 100%, then it grows evenly. */
const STRETCH_STEP = 0.0071;
const letterWidth = (stretch: number) => 0.72 + STRETCH_STEP * (stretch - 100);
/** How much wider than the narrowest the letters of another line can be. Beyond this they look like a mistake. */
const MAX_CONTRAST = 1.6;

/**
 * Title of a page on wide screens: a size that is the same on every page, as a share of the column, and a letter width that changes
 * only as much as it can without looking like another font.
 */
export const PAGE_TITLE_FONT_SHARE = 0.1;
const PAGE_TITLE_STRETCH = { min: 90, max: 125 };

/** How large the text can be on one line, on two and so on, compared with TITLE_FONT_SHARE. */
const SCALES = [1, 1, 0.75, 0.6, 0.5];

/** Between two parts of a title. Where a line ends there the dash is not drawn: the new line already says it. */
const DASH = /\s+([-–—:])\s+/;

/** The characters in the two files of the title font. The others come from a system font, which has a single width. */
const IN_TITLE_FONT =
  /[ -ÿĀ-ňŊ-žƏƒƠơƯưǄ-ǜǞǟǢǣǦǧǪǫǴǵǸ-țȪ-ȭȰ-ȳȷəḄḅḈḉḌ-ḏḔ-ḗḜḝḠḡḤ-ḧḪḫḮ-ḳḶ-ḻḾḿṂ-ṉṌ-ṕṚ-ṩṬ-ṯṸ-ẅẈẉẌ-ẏẒẓẗẞẠ-ẫẮ-ẵẸ-ễỈ-ỗỚ-ỹ–-…€™]/;
/** Chinese and Japanese: no spaces between words, and lines can break between almost any two characters. */
const WITHOUT_SPACES = /[\u3040-\u30ff\u3400-\u9fff]/;
/** Those, and Korean, are as wide as they are tall. */
const SQUARE = /[\u1100-\u11ff\u2e80-\ud7af\uf900-\ufaff\uff00-\uff60]/;
const SYSTEM_LETTER_WIDTH = 0.65;
/** Scripts with wider letters. Many of their vowels stand beside a letter, even if they count as marks. */
const WIDE_SCRIPTS: [RegExp, number][] = [
  [/\p{Script=Georgian}/u, 0.7],
  [/[\p{Script=Armenian}\p{Script=Tamil}]/u, 0.76],
  [/[\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}]/u, 0.95],
];
/**
 * What stays on one line in a title without spaces: words in Latin letters, and katakana, most often a foreign name. The smallest
 * text has room for 14 characters as wide as they are tall.
 */
export const WHOLE_WORD = /([ァ-ヺー-ヾ]{2,14}|[0-9A-Za-zÀ-ž]{2,14})/;

/** Width of a character of the title font compared with an ordinary letter. */
function relativeWidth(character: string): number {
  // Here the caron is beside the letter.
  if (/[ďťĽ]/.test(character)) return 1.22;
  if (/[\s.:;!'‘’·]/.test(character)) return 0.42;
  if (/[iljIìíîïıÌÍÎÏ,"“”()[\]]/.test(character)) return 0.52;
  if (/[ftLłŁ/–-]/.test(character)) return 0.8;
  if (/[EFZz7]/.test(character)) return 0.9;
  if (/[WÆæŒœ]/.test(character)) return 1.6;
  if (/[Mmw@]/.test(character)) return 1.5;
  if (/[N&#%…]/.test(character)) return 1.22;
  if (/[A-ZÀ-Þ]/.test(character)) return 1.06;
  // What is above or below a letter does not make it wider.
  const letter = character.normalize("NFD")[0]!;
  return letter === character ? 1 : relativeWidth(letter);
}

/** Width in em of a character that the title font does not have. */
function systemWidth(character: string): number {
  const wide = WIDE_SCRIPTS.find(([script]) => script.test(character));
  if (wide) return /\p{Mn}/u.test(character) ? 0 : wide[1];
  // Accents written on their own sit over the letter before them.
  if (/\p{M}/u.test(character)) return 0;
  return SQUARE.test(character) ? 1 : SYSTEM_LETTER_WIDTH;
}

/** `letters` is counted in ordinary letters, which grow with the stretch. `fixed` is in em. */
function measure(text: string): { letters: number; fixed: number } {
  let letters = 0;
  let fixed = 0;
  for (const character of text) {
    if (IN_TITLE_FONT.test(character)) letters += relativeWidth(character);
    else fixed += systemWidth(character);
  }
  return { letters, fixed };
}

function widthAt(stretch: number, text: string): number {
  const { letters, fixed } = measure(text);
  return letters * letterWidth(stretch) + fixed;
}

/** The stretch that makes the text this wide, in em. It can be out of the range of the font. */
function stretchToFill(width: number, text: string): number {
  const { letters, fixed } = measure(text);
  return 100 + ((width - fixed) / (letters || 1) - letterWidth(100)) / STRETCH_STEP;
}

type Word = { text: string; width: number; dash?: string };

function toWords(title: string): Word[] {
  return title.split(DASH).flatMap((part, index, parts) => {
    // The dashes are in the odd places.
    if (index % 2 === 1) return [];
    const words: Word[] = part.split(/\s+/).map((text) => ({ text, width: widthAt(MIN_STRETCH, text) }));
    words.at(-1)!.dash = parts[index + 1];
    return words;
  });
}

const toText = (line: Word[]) => line.map(({ text, dash }, index) => (dash && index < line.length - 1 ? `${text} ${dash}` : text)).join(" ");

/**
 * Where a line has to end, if the text is then at least this large compared with lines that can end anywhere. The first that is,
 * wins. A colon is not worth one more line.
 */
const BREAKS: { after: (word: Word) => boolean; share: number; moreLines: number }[] = [
  { after: ({ text, dash }) => dash !== undefined || text.endsWith(":"), share: 0.9, moreLines: 0 },
  { after: ({ dash }) => dash !== undefined, share: 0.8, moreLines: Infinity },
  { after: () => false, share: 0, moreLines: 0 },
];

type Way = { longest: number; lines: Word[][] };

/** The ways of splitting the words that give the shortest longest line: on one line, on two at most and so on. */
function split(words: Word[], isLast: (word: Word) => boolean): Way[] {
  const space = widthAt(MIN_STRETCH, " ");
  // For each word, the best way of splitting the text from there on, and nothing after the last one. Every round adds a line.
  let ways: Way[] = [...words.map(() => ({ longest: Infinity, lines: [] })), { longest: 0, lines: [] }];
  return SCALES.map(() => {
    ways = ways.map((way, start) => {
      let best = way;
      let width = -space;
      for (let end = start + 1; end <= words.length; end++) {
        const before = end > start + 1 ? words[end - 2] : undefined;
        if (before && isLast(before)) break;
        const dash = before?.dash;
        width += space + words[end - 1]!.width + (dash ? space + widthAt(MIN_STRETCH, dash) : 0);
        const rest = ways[end]!;
        const longest = Math.max(width, rest.longest);
        if (longest < best.longest) best = { longest, lines: [words.slice(start, end), ...rest.lines] };
      }
      return best;
    });
    return ways[0]!;
  });
}

/** The way that allows the largest text. Where even the narrowest letters are too wide, the text gets smaller. */
function largest(ways: Way[]) {
  return ways
    .map(({ lines, longest }, index) => ({ lines, scale: Math.max(MIN_SCALE, Math.min(SCALES[index]!, LINE_WIDTH / longest)) }))
    .reduce((best, option) => (option.scale > best.scale ? option : best));
}

/** The largest text whose whole words fit on a line, and that takes no more lines than its size allows. */
function scaleWithoutSpaces(text: string): number {
  // The whole words are in the odd places.
  const parts = text.split(WHOLE_WORD).flatMap((part, index) => (index % 2 === 1 ? part : [...part]));
  const widths = parts.map((part) => widthAt(100, part));
  const longest = Math.max(...widths);
  const fits = (size: number, index: number) => {
    const room = Math.floor(LINE_WIDTH / size);
    let lines = 1;
    let used = 0;
    for (const width of widths) {
      if (used + width > room) {
        lines++;
        used = 0;
      }
      used += width;
    }
    return longest <= room && lines <= index + 1;
  };
  return SCALES.find(fits) ?? Math.max(MIN_SCALE, Math.min(SCALES.at(-1)!, LINE_WIDTH / longest));
}

type FittedTitle = {
  scale: number;
  /** `dash` is one that ends the line: it is not drawn. */
  lines: { text: string; stretch: number; dash?: string }[];
};

export function fitTitle(title: string): FittedTitle {
  const text = title.trim();

  // The browser knows better where these lines can break: here only the size is chosen.
  if (WITHOUT_SPACES.test(text)) return { scale: scaleWithoutSpaces(text), lines: [{ text, stretch: 100 }] };

  const words = toWords(text);
  const options = BREAKS.map(({ after, ...limits }) => ({ ...largest(split(words, after)), ...limits }));
  const free = options.at(-1)!;
  const { lines, scale } =
    options.find((option) => option.scale >= free.scale * option.share && option.lines.length <= free.lines.length + option.moreLines) ?? free;

  const stretches = lines.map((line) => Math.min(MAX_STRETCH, Math.max(MIN_STRETCH, stretchToFill(LINE_WIDTH / scale, toText(line)))));
  const widest = 100 + (letterWidth(Math.min(...stretches)) * MAX_CONTRAST - letterWidth(100)) / STRETCH_STEP;

  return {
    scale: Number(scale.toFixed(3)),
    lines: lines.map((line, index) => ({
      text: toText(line),
      stretch: Math.round(Math.min(widest, stretches[index]!)),
      dash: line.at(-1)?.dash,
    })),
  };
}

/** Letter width that keeps the title of a page on one line, or an ordinary one where it takes more lines anyway. */
export function pageTitleStretch(title: string): number {
  const stretch = stretchToFill(0.96 / PAGE_TITLE_FONT_SHARE, title.trim());
  return stretch < PAGE_TITLE_STRETCH.min ? 100 : Math.round(Math.min(PAGE_TITLE_STRETCH.max, stretch));
}
