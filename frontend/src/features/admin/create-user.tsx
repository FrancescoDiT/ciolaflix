"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlusIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ActionButton } from "@/features/account/action-button";
import { FormAlert, FormField } from "@/features/account/form-field";
import { createUserSchema, type CreateUserValues } from "@/features/account/schemas";
import { useServerErrors } from "@/features/account/use-server-errors";
import { ApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/use-error-message";
import { useCreateUser } from "./use-users";

type UserDialogProps = {
  title: string;
  text?: string;
  isOpen: boolean;
  isPending: boolean;
  onClose: () => void;
  /** Takes the focus back. */
  openerRef: RefObject<HTMLElement | null>;
  children: ReactNode;
};

export function UserDialog({ title, text, isOpen, isPending, onClose, openerRef, children }: UserDialogProps) {
  return (
    // Once the request has left it cannot be called off: a dialog that closes would say the opposite.
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent
        {...(!text && { "aria-describedby": undefined })}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          openerRef.current?.focus();
        }}
        className="max-h-[calc(100svh-2rem)] overflow-y-auto"
      >
        <DialogTitle className="wrap-anywhere">{title}</DialogTitle>
        {text ? <DialogPrimitive.Description className="text-pretty text-muted-foreground">{text}</DialogPrimitive.Description> : null}
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** The two buttons at the end of a form in a dialog. */
export function UserDialogActions({ submit, isOff, isPending }: { submit: string; isOff?: boolean; isPending: boolean }) {
  const t = useTranslations("admin");
  return (
    <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
      <DialogClose asChild>
        <Button type="button" variant="outline" aria-disabled={isPending} className="aria-disabled:pointer-events-none aria-disabled:opacity-50">
          {t("cancel")}
        </Button>
      </DialogClose>
      <ActionButton type="submit" isOff={isOff || isPending}>
        {submit}
      </ActionButton>
    </div>
  );
}

function CreateUserForm({ canCreateAdmins, create, onCreated }: { canCreateAdmins: boolean; create: ReturnType<typeof useCreateUser>; onCreated: () => void }) {
  const t = useTranslations("admin");
  const tAuth = useTranslations("auth");
  const tValidation = useTranslations("validation");
  const locale = useLocale();
  const roleId = useId();
  const errorMessage = useErrorMessage();
  const form = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema(tValidation)),
    defaultValues: { firstName: "", lastName: "", email: "", password: "", role: "user" },
  });
  const showServerErrors = useServerErrors(form, ["firstName", "lastName", "email", "password"]);
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await create.mutateAsync({ ...values, preferredLocale: locale });
      toast.success(t("created", { name: `${values.firstName} ${values.lastName}` }));
      onCreated();
    } catch (error) {
      if (error instanceof ApiError && error.code === "EMAIL_TAKEN") {
        form.setError("email", { message: errorMessage(error) }, { shouldFocus: true });
      } else {
        showServerErrors(error);
      }
    } finally {
      create.reset();
    }
  });

  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-5">
      <FormAlert message={errors.root?.message} />
      {/* These are the details of somebody else: the browser has nothing to suggest. */}
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label={tAuth("firstName")} autoComplete="off" error={errors.firstName?.message} {...form.register("firstName")} />
        <FormField label={tAuth("lastName")} autoComplete="off" error={errors.lastName?.message} {...form.register("lastName")} />
      </div>
      <FormField label={tAuth("email")} type="email" autoComplete="off" error={errors.email?.message} {...form.register("email")} />
      <FormField
        label={tAuth("password")}
        type="password"
        autoComplete="new-password"
        hint={tAuth("passwordHint")}
        error={errors.password?.message}
        {...form.register("password")}
      />
      {canCreateAdmins ? (
        <div className="space-y-2">
          <Label htmlFor={roleId}>{t("role")}</Label>
          <Controller
            name="role"
            control={form.control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id={roleId} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">{t("roles.user")}</SelectItem>
                  <SelectItem value="admin">{t("roles.admin")}</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
        </div>
      ) : null}
      <UserDialogActions submit={t("createSubmit")} isPending={create.isPending} />
    </form>
  );
}

/** Only the superadmin chooses the role: whoever an administrator creates is a user. */
export function CreateUser({ canCreateAdmins }: { canCreateAdmins: boolean }) {
  const t = useTranslations("admin");
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const create = useCreateUser();
  const close = () => setIsOpen(false);

  return (
    <>
      <Button ref={buttonRef} variant="outline" aria-haspopup="dialog" aria-expanded={isOpen} onClick={() => setIsOpen(true)}>
        <UserPlusIcon aria-hidden="true" />
        {t("create")}
      </Button>
      <UserDialog
        title={t("create")}
        text={t("createText")}
        isOpen={isOpen}
        isPending={create.isPending}
        onClose={close}
        openerRef={buttonRef}
      >
        <CreateUserForm canCreateAdmins={canCreateAdmins} create={create} onCreated={close} />
      </UserDialog>
    </>
  );
}
