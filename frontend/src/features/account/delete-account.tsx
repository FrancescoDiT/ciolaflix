"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { api, csrf } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { DeleteAccountRequest } from "@/lib/api/types";
import { ActionButton } from "./action-button";
import { FormAlert, FormField } from "./form-field";
import { deleteAccountSchema, type DeleteAccountValues } from "./schemas";
import { usePasswordErrors } from "./use-server-errors";

type DeletionFormProps = { isPending: boolean; onConfirm: (values: DeleteAccountValues, onError: (error: unknown) => void) => void };

function DeletionForm({ isPending, onConfirm }: DeletionFormProps) {
  const t = useTranslations("settings");
  const tAuth = useTranslations("auth");
  const tValidation = useTranslations("validation");
  const form = useForm<DeleteAccountValues>({
    resolver: zodResolver(deleteAccountSchema(tValidation)),
    defaultValues: { password: "" },
  });
  const showErrors = usePasswordErrors(form, "password");
  const { errors } = form.formState;

  return (
    <form method="post" noValidate onSubmit={form.handleSubmit((values) => onConfirm(values, showErrors))} className="space-y-6">
      <FormAlert message={errors.root?.message} />
      <FormField
        label={tAuth("password")}
        type="password"
        autoComplete="current-password"
        hint={t("deletePasswordHint")}
        error={errors.password?.message}
        {...form.register("password")}
      />
      <AlertDialogFooter>
        <AlertDialogCancel aria-disabled={isPending} className="aria-disabled:pointer-events-none aria-disabled:opacity-50">
          {t("deleteCancel")}
        </AlertDialogCancel>
        <ActionButton type="submit" variant="destructive" isOff={isPending}>
          {t("deleteConfirm")}
        </ActionButton>
      </AlertDialogFooter>
    </form>
  );
}

export function DeleteAccount({ onDeleted }: { onDeleted: () => void }) {
  const t = useTranslations("settings");
  const [isOpen, setIsOpen] = useState(false);
  const deletion = useMutation({
    mutationFn: (body: DeleteAccountRequest) => unwrap(api.POST("/me/deletion", { body, params: csrf })),
    onSuccess: onDeleted,
    gcTime: 0,
  });

  return (
    // Once the request has left it cannot be called off: a dialog that closes would say the opposite.
    <AlertDialog open={isOpen} onOpenChange={(open) => !deletion.isPending && setIsOpen(open)}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">{t("delete")}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("deleteWarning")}</AlertDialogDescription>
        </AlertDialogHeader>
        <DeletionForm
          isPending={deletion.isPending}
          // The password does not stay in memory once the answer is here.
          onConfirm={(values, onError) => deletion.mutate(values, { onError, onSettled: deletion.reset })}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}
