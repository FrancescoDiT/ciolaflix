"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { useLogin } from "@/features/session/use-session";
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
      <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm">
        <input type="checkbox" className="size-5 accent-purple-500" {...form.register("rememberMe")} />
        {t("rememberMe")}
      </label>
      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={login.isPending}>
        {t("loginSubmit")}
      </Button>
    </form>
  );
}
