import type { AppLocale } from "@/lib/api/types";

const KEY = "ciolaflix.chosen-locale";

/** Lingua scelta a mano in questa visita. Dura quanto la scheda e non contiene dati personali. */
export function chosenLocale(): AppLocale | null {
  try {
    const value = window.sessionStorage.getItem(KEY);
    return value === "it" || value === "en" ? value : null;
  } catch {
    return null;
  }
}

export function rememberChosenLocale(locale: AppLocale) {
  try {
    window.sessionStorage.setItem(KEY, locale);
  } catch {
    // Archiviazione disattivata: la scelta resta nel cookie della lingua.
  }
}
