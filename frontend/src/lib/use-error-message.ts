"use client";

import { useTranslations } from "next-intl";
import { ApiError } from "./api/errors";
import type { FieldError } from "./api/types";

/** Traduce il codice dell'errore. Il testo del server non arriva mai all'utente. */
export function useErrorMessage() {
  const t = useTranslations("errors");
  return (error: unknown): string => {
    if (!(error instanceof ApiError)) return t("generic");
    if (error.code === "RATE_LIMITED" && error.retryAfterSeconds) {
      return t("rateLimited", { seconds: error.retryAfterSeconds });
    }
    return t.has(`code.${error.code}`) ? t(`code.${error.code}`) : t("generic");
  };
}

const RULES = ["NotBlank", "NotNull", "NotEmpty", "Size", "Email", "Pattern", "Min", "Max"] as const;

/** Traduce il vincolo violato su un campo, con un testo generico per i vincoli sconosciuti. */
export function useRuleMessage() {
  const t = useTranslations("errors.rule");
  return ({ rule }: FieldError): string => t(RULES.find((known) => known === rule) ?? "unknown");
}
