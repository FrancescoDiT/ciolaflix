import type { AppLocale } from "@/lib/api/types";

const KEY = "ciolaflix.chosen-locale";

/** Language chosen by hand during this visit. It lasts as long as the tab and holds no personal data. */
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
    // Storage disabled: the choice stays in the language cookie.
  }
}
