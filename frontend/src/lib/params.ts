export const MAX_PAGE = 500;

type SearchParam = string | string[] | undefined;

export function firstParam(value: SearchParam): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Intero positivo, oppure undefined. Accetta solo cifre: "1e3" e "0x10" non sono numeri di pagina. */
export function positiveInt(value: SearchParam): number | undefined {
  const text = firstParam(value);
  if (!text || !/^\d{1,15}$/.test(text)) return undefined;
  const number = Number(text);
  return number > 0 ? number : undefined;
}

/** Come positiveInt ma ammette lo zero: la stagione 0 contiene gli speciali. */
export function nonNegativeInt(value: SearchParam): number | undefined {
  return firstParam(value) === "0" ? 0 : positiveInt(value);
}

/** Numero di pagina sempre dentro i limiti del contratto. */
export function pageParam(value: SearchParam): number {
  return Math.min(positiveInt(value) ?? 1, MAX_PAGE);
}
