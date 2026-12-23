"use client";

import { LogOutIcon, SettingsIcon, UserIcon, UsersIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { loginHref } from "@/features/session/safe-next";
import { useCurrentPath } from "@/features/session/use-current-path";
import { useLogout, useSession } from "@/features/session/use-session";
import { Link } from "@/i18n/navigation";
import { useErrorMessage } from "@/lib/use-error-message";

export function AccountMenu() {
  const t = useTranslations("nav");
  const session = useSession();
  const path = useCurrentPath();
  const logout = useLogout();
  const errorMessage = useErrorMessage();

  // Stessa misura in ogni stato: la barra non si sposta quando la sessione è nota.
  if (session.status === "loading") return <Skeleton className="h-10 w-24 rounded-full" />;
  if (session.status !== "user") {
    return (
      <Button asChild variant="outline" className="w-24 rounded-full">
        <Link href={loginHref(path)}>{t("login")}</Link>
      </Button>
    );
  }

  const { firstName, lastName, email, role } = session.user;
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  return (
    <div className="flex w-24 justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t("account", { name: firstName, initials })}
          className="grid size-10 place-items-center rounded-full border border-input bg-secondary text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {initials}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel>
            <span className="block truncate">{`${firstName} ${lastName}`}</span>
            <span className="block truncate font-normal text-muted-foreground">{email}</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild className="min-h-10">
            <Link href="/profile">
              <UserIcon aria-hidden="true" /> {t("profile")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className="min-h-10">
            <Link href="/settings">
              <SettingsIcon aria-hidden="true" /> {t("settings")}
            </Link>
          </DropdownMenuItem>
          {role === "admin" ? (
            <DropdownMenuItem asChild className="min-h-10">
              <Link href="/admin/users">
                <UsersIcon aria-hidden="true" /> {t("users")}
              </Link>
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="min-h-10"
            onSelect={() => logout.mutate(undefined, { onError: (error) => toast.error(errorMessage(error)) })}
          >
            <LogOutIcon aria-hidden="true" /> {t("logout")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
