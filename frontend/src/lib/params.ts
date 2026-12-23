/** Limits from the contract. */
export const MAX_PAGE = 500;
export const MAX_QUERY_LENGTH = 100;

type SearchParam = string | string[] | undefined;

export function firstParam(value: SearchParam): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Positive integer, or undefined. Accepts digits only: "1e3" and "0x10" are not page numbers. */
export function positiveInt(value: SearchParam): number | undefined {
  const text = firstParam(value);
  if (!text || !/^\d{1,15}$/.test(text)) return undefined;
  const number = Number(text);
  return number > 0 ? number : undefined;
}

/** Like positiveInt but allows zero: season 0 holds the specials. */
export function nonNegativeInt(value: SearchParam): number | undefined {
  return firstParam(value) === "0" ? 0 : positiveInt(value);
}

/** Page number always within the contract's limits. */
export function pageParam(value: SearchParam): number {
  return Math.min(positiveInt(value) ?? 1, MAX_PAGE);
}
