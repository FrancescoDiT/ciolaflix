"use client";

import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { ApiError } from "@/lib/api/errors";
import { useErrorMessage, useRuleMessage } from "@/lib/use-error-message";

/** Porta gli errori del server sui campi quando li indicano, altrimenti in cima al modulo. */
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
