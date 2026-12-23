"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { api, csrf } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { UpdateProfileRequest, UserProfile } from "@/lib/api/types";
import { queryKeys } from "@/lib/query-keys";
import { ActionButton } from "./action-button";
import { FormAlert, FormField } from "./form-field";
import { profileSchema, type ProfileValues } from "./schemas";
import { useServerErrors } from "./use-server-errors";

export function NameForm({ user }: { user: UserProfile }) {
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
      <ActionButton type="submit" isOff={!isDirty || update.isPending}>
        {t("save")}
      </ActionButton>
    </form>
  );
}
