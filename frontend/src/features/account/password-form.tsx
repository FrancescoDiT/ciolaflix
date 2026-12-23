"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { api, csrf } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { ChangePasswordRequest } from "@/lib/api/types";
import { ActionButton } from "./action-button";
import { FormAlert, FormField } from "./form-field";
import { changePasswordSchema, type ChangePasswordValues } from "./schemas";
import { usePasswordErrors } from "./use-server-errors";

export function PasswordForm({ email }: { email: string }) {
  const t = useTranslations("settings");
  const tAuth = useTranslations("auth");
  const tValidation = useTranslations("validation");
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema(tValidation)),
    defaultValues: { currentPassword: "", newPassword: "" },
  });
  const showErrors = usePasswordErrors(form, "currentPassword", ["newPassword"]);
  const { errors } = form.formState;

  const change = useMutation({
    mutationFn: (body: ChangePasswordRequest) => unwrap(api.PUT("/me/password", { body, params: csrf })),
    onSuccess: () => {
      form.reset();
      toast.success(t("passwordChanged"));
    },
    onError: showErrors,
    gcTime: 0,
  });
  // The passwords do not stay in memory once the answer is here.
  const submit = form.handleSubmit((values) => change.mutate(values, { onSettled: change.reset }));

  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-5">
      <FormAlert message={errors.root?.message} />
      {/* Tells password managers which account to update. */}
      <input type="text" autoComplete="username" value={email} readOnly hidden />
      <FormField
        label={t("currentPassword")}
        type="password"
        autoComplete="current-password"
        error={errors.currentPassword?.message}
        {...form.register("currentPassword")}
      />
      <FormField
        label={t("newPassword")}
        type="password"
        autoComplete="new-password"
        hint={tAuth("passwordHint")}
        error={errors.newPassword?.message}
        {...form.register("newPassword")}
      />
      <ActionButton type="submit" isOff={change.isPending}>
        {t("changePassword")}
      </ActionButton>
    </form>
  );
}
