"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useId } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useChangeLocale } from "@/features/locale/use-change-locale";
import { csrf } from "@/features/session/use-session";
import { routing } from "@/i18n/routing";
import { api } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { UpdateProfileRequest, UserProfile } from "@/lib/api/types";
import { queryKeys } from "@/lib/query-keys";
import { FormAlert, FormField } from "./form-field";
import { ProtectedPage } from "./protected-page";
import { profileSchema, type ProfileValues } from "./schemas";
import { useServerErrors } from "./use-server-errors";

const THEMES = ["dark", "light", "system"] as const;

function ProfileForm({ user }: { user: UserProfile }) {
  const t = useTranslations("settings");
  const tAuth = useTranslations("auth");
  const tValidation = useTranslations("validation");
  const queryClient = useQueryClient();
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema(tValidation)),
    values: { firstName: user.firstName, lastName: user.lastName },
  });
  const showServerErrors = useServerErrors(form, ["firstName", "lastName"]);
  const { errors, isDirty, dirtyFields } = form.formState;

  const update = useMutation({
    mutationFn: (body: UpdateProfileRequest) => unwrap(api.PATCH("/me", { body, params: csrf })),
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKeys.session, profile);
      toast.success(t("saved"));
    },
    onError: showServerErrors,
  });

  const submit = form.handleSubmit((values) =>
    update.mutate({
      ...(dirtyFields.firstName && { firstName: values.firstName }),
      ...(dirtyFields.lastName && { lastName: values.lastName }),
    }),
  );

  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-5">
      <FormAlert message={errors.root?.message} />
      <FormField label={tAuth("firstName")} autoComplete="given-name" error={errors.firstName?.message} {...form.register("firstName")} />
      <FormField label={tAuth("lastName")} autoComplete="family-name" error={errors.lastName?.message} {...form.register("lastName")} />
      <FormField label={tAuth("email")} type="email" value={user.email} readOnly hint={t("emailNote")} />
      <Button type="submit" disabled={!isDirty || update.isPending}>
        {t("save")}
      </Button>
    </form>
  );
}

type ChoiceProps<Value extends string> = {
  label: string;
  help: string;
  value: Value;
  options: { value: Value; label: string }[];
  onChange: (value: Value) => void;
};

function Choice<Value extends string>({ label, help, value, options, onChange }: ChoiceProps<Value>) {
  const id = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={(next) => onChange(next as Value)}>
        <SelectTrigger id={id} aria-describedby={`${id}-help`} className="w-full text-base">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value} className="min-h-10 text-base">
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p id={`${id}-help`} className="text-sm text-muted-foreground">
        {help}
      </p>
    </div>
  );
}

function Preferences() {
  const t = useTranslations("settings");
  const tLocale = useTranslations("locale");
  const tTheme = useTranslations("theme");
  const { theme, setTheme } = useTheme();
  const { changeLocale, current } = useChangeLocale();
  return (
    <div className="space-y-5">
      <Choice
        label={tLocale("label")}
        help={t("localeHelp")}
        value={current}
        options={routing.locales.map((value) => ({ value, label: tLocale(value) }))}
        onChange={changeLocale}
      />
      <Choice
        label={tTheme("label")}
        help={t("themeHelp")}
        value={THEMES.find((name) => name === theme) ?? "dark"}
        options={THEMES.map((value) => ({ value, label: tTheme(value) }))}
        onChange={setTheme}
      />
    </div>
  );
}

export function SettingsView() {
  const t = useTranslations("settings");
  const heading = "mb-6 font-display text-3xl leading-none font-extrabold tracking-tight";
  return (
    <ProtectedPage>
      {(user) => (
        <>
          <PageHeader title={t("title")} />
          <div className="page-gutter grid max-w-5xl gap-x-20 gap-y-14 md:grid-cols-2">
            <section>
              <h2 className={heading}>{t("account")}</h2>
              <ProfileForm user={user} />
            </section>
            <section>
              <h2 className={heading}>{t("preferences")}</h2>
              <Preferences />
            </section>
          </div>
        </>
      )}
    </ProtectedPage>
  );
}
