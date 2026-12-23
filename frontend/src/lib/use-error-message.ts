"use client";

import { useTranslations } from "next-intl";
import { ApiError } from "./api/errors";
import type { FieldError } from "./api/types";

/** Translates the error code. The server's text never reaches the user. */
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

/** Translates the constraint violated on a field, with a generic text for unknown constraints. */
export function useRuleMessage() {
  const t = useTranslations("errors.rule");
  return ({ rule }: FieldError): string => t(RULES.find((known) => known === rule) ?? "unknown");
}
