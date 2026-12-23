"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { useSignup } from "@/features/session/use-session";
import { ApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/use-error-message";
import { FormAlert, FormField } from "./form-field";
import { signupSchema, type SignupValues } from "./schemas";
import { useServerErrors } from "./use-server-errors";

export function SignupForm() {
  const t = useTranslations("auth");
  const tValidation = useTranslations("validation");
  const signup = useSignup();
  const errorMessage = useErrorMessage();
  const form = useForm<SignupValues>({
    resolver: zodResolver(signupSchema(tValidation)),
    defaultValues: { firstName: "", lastName: "", email: "", password: "" },
  });
  const showServerErrors = useServerErrors(form, ["firstName", "lastName", "email", "password"]);
  const { errors } = form.formState;

  const submit = form.handleSubmit((values) =>
    signup.mutateAsync(values).catch((error: unknown) => {
      if (error instanceof ApiError && error.code === "EMAIL_TAKEN") {
        form.setError("email", { message: errorMessage(error) }, { shouldFocus: true });
      } else {
        showServerErrors(error);
      }
    }),
  );

  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-5">
      <FormAlert message={errors.root?.message} />
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label={t("firstName")} autoComplete="given-name" error={errors.firstName?.message} {...form.register("firstName")} />
        <FormField label={t("lastName")} autoComplete="family-name" error={errors.lastName?.message} {...form.register("lastName")} />
      </div>
      <FormField label={t("email")} type="email" autoComplete="email" error={errors.email?.message} {...form.register("email")} />
      <FormField
        label={t("password")}
        type="password"
        autoComplete="new-password"
        hint={t("passwordHint")}
        error={errors.password?.message}
        {...form.register("password")}
      />
      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={signup.isPending}>
        {t("signupSubmit")}
      </Button>
    </form>
  );
}
