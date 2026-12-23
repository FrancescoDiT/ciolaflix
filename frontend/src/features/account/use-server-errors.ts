"use client";

import { useTranslations } from "next-intl";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { ApiError } from "@/lib/api/errors";
import { useErrorMessage, useRuleMessage } from "@/lib/use-error-message";

/** Puts server errors on the fields when they name them, otherwise at the top of the form. */
export function useServerErrors<Values extends FieldValues>(form: UseFormReturn<Values>, fields: Path<Values>[]) {
  const errorMessage = useErrorMessage();
  const ruleMessage = useRuleMessage();

  return (error: unknown) => {
    const fieldErrors = error instanceof ApiError ? error.fieldErrors : [];
    const matched = fieldErrors.flatMap((fieldError) => {
      const name = fields.find((field) => field === fieldError.field);
      return name ? [{ name, message: ruleMessage(fieldError) }] : [];
    });
    matched.forEach(({ name, message }, index) => form.setError(name, { message }, { shouldFocus: index === 0 }));
    if (matched.length === 0) form.setError("root", { message: errorMessage(error) });
  };
}

/** For the forms that ask for the password again: a wrong one and too many attempts are shown next to its field. */
export function usePasswordErrors<Values extends FieldValues>(form: UseFormReturn<Values>, password: Path<Values>, others: Path<Values>[] = []) {
  const t = useTranslations("settings");
  const errorMessage = useErrorMessage();
  const showServerErrors = useServerErrors(form, [password, ...others]);

  return (error: unknown) => {
    const code = error instanceof ApiError ? error.code : null;
    if (code !== "BAD_CREDENTIALS" && code !== "RATE_LIMITED") return showServerErrors(error);
    const message = code === "BAD_CREDENTIALS" ? t("wrongPassword") : errorMessage(error);
    form.setError(password, { message }, { shouldFocus: true });
  };
}
