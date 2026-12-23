"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { useLogin } from "@/features/session/use-session";
import { ActionButton } from "./action-button";
import { FormAlert, FormField } from "./form-field";
import { loginSchema, type LoginValues } from "./schemas";
import { useServerErrors } from "./use-server-errors";

export function LoginForm() {
  const t = useTranslations("auth");
  const tValidation = useTranslations("validation");
  const login = useLogin();
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema(tValidation)),
    defaultValues: { email: "", password: "", rememberMe: false },
  });
  const showServerErrors = useServerErrors(form, ["email", "password"]);
  const { errors } = form.formState;
  const submit = form.handleSubmit((values) => login.mutateAsync(values).catch(showServerErrors));

  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-5">
      <FormAlert message={errors.root?.message} />
      <FormField label={t("email")} type="email" autoComplete="email" error={errors.email?.message} {...form.register("email")} />
      <FormField
        label={t("password")}
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...form.register("password")}
      />
      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3">
        <span className="relative grid shrink-0 place-items-center">
          <input
            type="checkbox"
            className="peer size-6 cursor-pointer appearance-none rounded-[6px] border-2 border-input checked:border-foreground checked:bg-foreground"
            {...form.register("rememberMe")}
          />
          <CheckIcon aria-hidden="true" strokeWidth={3} className="pointer-events-none absolute hidden size-4.5 text-background peer-checked:block" />
        </span>
        {t("rememberMe")}
      </label>
      <ActionButton type="submit" className="w-full" isOff={login.isPending}>
        {t("loginSubmit")}
      </ActionButton>
    </form>
  );
}
