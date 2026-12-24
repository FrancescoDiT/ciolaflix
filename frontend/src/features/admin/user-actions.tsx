"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { EllipsisVerticalIcon, KeyRoundIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, type RefObject } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ActionButton } from "@/features/account/action-button";
import { FormAlert, FormField } from "@/features/account/form-field";
import { profileSchema, setPasswordSchema, type ProfileValues, type SetPasswordValues } from "@/features/account/schemas";
import { useServerErrors } from "@/features/account/use-server-errors";
import type { AdminUser } from "@/lib/api/types";
import { useErrorMessage } from "@/lib/use-error-message";
import { UserDialog, UserDialogActions } from "./create-user";
import { useDeleteUser, useRenameUser, useSetUserPassword } from "./use-users";

const nameOf = ({ firstName, lastName }: Pick<AdminUser, "firstName" | "lastName">) => `${firstName} ${lastName}`;

type ActionProps = { user: AdminUser; isOpen: boolean; onClose: () => void; openerRef: RefObject<HTMLElement | null> };

function RenameForm({ user, rename, onClose }: Pick<ActionProps, "user" | "onClose"> & { rename: ReturnType<typeof useRenameUser> }) {
  const t = useTranslations("admin");
  const tAuth = useTranslations("auth");
  const tValidation = useTranslations("validation");
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema(tValidation)),
    defaultValues: { firstName: user.firstName, lastName: user.lastName },
  });
  const showServerErrors = useServerErrors(form, ["firstName", "lastName"]);
  const { errors, isDirty } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await rename.mutateAsync(values);
      toast.success(t("renamed", { name: nameOf(values) }));
      onClose();
    } catch (error) {
      showServerErrors(error);
    }
  });

  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-5">
      <FormAlert message={errors.root?.message} />
      <FormField label={tAuth("firstName")} autoComplete="off" error={errors.firstName?.message} {...form.register("firstName")} />
      <FormField label={tAuth("lastName")} autoComplete="off" error={errors.lastName?.message} {...form.register("lastName")} />
      <UserDialogActions submit={t("renameSubmit")} isOff={!isDirty} isPending={rename.isPending} />
    </form>
  );
}

function RenameUser({ user, isOpen, onClose, openerRef }: ActionProps) {
  const t = useTranslations("admin");
  const rename = useRenameUser(user.id);
  return (
    <UserDialog title={t("rename")} text={user.email} isOpen={isOpen} isPending={rename.isPending} onClose={onClose} openerRef={openerRef}>
      <RenameForm user={user} rename={rename} onClose={onClose} />
    </UserDialog>
  );
}

function PasswordForm({ user, change, onClose }: Pick<ActionProps, "user" | "onClose"> & { change: ReturnType<typeof useSetUserPassword> }) {
  const t = useTranslations("admin");
  const tAuth = useTranslations("auth");
  const tValidation = useTranslations("validation");
  const form = useForm<SetPasswordValues>({ resolver: zodResolver(setPasswordSchema(tValidation)), defaultValues: { password: "" } });
  const showServerErrors = useServerErrors(form, ["password"]);
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await change.mutateAsync(values);
      toast.success(t("passwordSet", { name: nameOf(user) }));
      onClose();
    } catch (error) {
      showServerErrors(error);
    } finally {
      change.reset();
    }
  });

  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-5">
      <FormAlert message={errors.root?.message} />
      {/* Tells password managers whose it is. */}
      <input type="text" autoComplete="username" value={user.email} readOnly hidden />
      <FormField
        label={tAuth("password")}
        type="password"
        autoComplete="new-password"
        hint={tAuth("passwordHint")}
        error={errors.password?.message}
        {...form.register("password")}
      />
      <UserDialogActions submit={t("passwordSubmit")} isPending={change.isPending} />
    </form>
  );
}

function SetPassword({ user, isOpen, onClose, openerRef }: ActionProps) {
  const t = useTranslations("admin");
  const change = useSetUserPassword(user.id);
  return (
    <UserDialog
      title={t("password")}
      text={t("passwordText", { name: nameOf(user) })}
      isOpen={isOpen}
      isPending={change.isPending}
      onClose={onClose}
      openerRef={openerRef}
    >
      <PasswordForm user={user} change={change} onClose={onClose} />
    </UserDialog>
  );
}

function DeleteUser({ user, isOpen, onClose, openerRef }: ActionProps) {
  const t = useTranslations("admin");
  const errorMessage = useErrorMessage();
  const deletion = useDeleteUser(user.id);

  const confirm = async () => {
    try {
      await deletion.mutateAsync();
    } catch {
      // The dialog says what went wrong.
      return;
    }
    toast.success(t("deleted", { name: nameOf(user) }));
    onClose();
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && !deletion.isPending && onClose()}>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          // The button has gone with the row of the deleted account.
          const opener = openerRef.current ?? document.querySelector("main");
          opener?.focus({ preventScroll: true });
        }}
        className="max-h-[calc(100svh-2rem)] overflow-y-auto"
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-anywhere">{t("deleteTitle", { name: nameOf(user) })}</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">{t("deleteText", { email: user.email })}</AlertDialogDescription>
        </AlertDialogHeader>
        <FormAlert message={deletion.error ? errorMessage(deletion.error) : undefined} />
        <AlertDialogFooter>
          <AlertDialogCancel aria-disabled={deletion.isPending} className="aria-disabled:pointer-events-none aria-disabled:opacity-50">
            {t("cancel")}
          </AlertDialogCancel>
          <ActionButton variant="destructive" isOff={deletion.isPending} onClick={() => void confirm()}>
            {t("deleteSubmit")}
          </ActionButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const ACTIONS = {
  rename: { Icon: PencilIcon, ActionDialog: RenameUser },
  password: { Icon: KeyRoundIcon, ActionDialog: SetPassword },
  delete: { Icon: Trash2Icon, ActionDialog: DeleteUser },
};
type Action = keyof typeof ACTIONS;

/** What can be done to an account. Only on those that whoever is looking can manage. */
export function UserActions({ user }: { user: AdminUser }) {
  const t = useTranslations("admin");
  const triggerRef = useRef<HTMLButtonElement>(null);
  // The last one stays while its dialog closes.
  const [action, setAction] = useState<Action>("rename");
  const [isOpen, setIsOpen] = useState(false);
  const { ActionDialog } = ACTIONS[action];

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button ref={triggerRef} variant="ghost" size="icon-sm" aria-label={t("actionsFor", { name: nameOf(user) })}>
            <EllipsisVerticalIcon aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" collisionPadding={8}>
          {(Object.keys(ACTIONS) as Action[]).map((name) => {
            const { Icon } = ACTIONS[name];
            return (
              <DropdownMenuItem
                key={name}
                onSelect={() => {
                  setAction(name);
                  setIsOpen(true);
                }}
              >
                <Icon aria-hidden="true" /> {t(name)}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      <ActionDialog user={user} isOpen={isOpen} onClose={() => setIsOpen(false)} openerRef={triggerRef} />
    </>
  );
}
