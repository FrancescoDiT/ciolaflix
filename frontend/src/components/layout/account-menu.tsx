"use client";

import { cn } from "cn";
import { LogOutIcon, SettingsIcon, SlidersHorizontalIcon, UserIcon, UsersIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useForgetSaveElsewhere } from "@/features/session/pending-save";
import { loginHref } from "@/features/session/safe-next";
import { useCurrentPath } from "@/features/session/use-current-path";
import { useLogout, useSession } from "@/features/session/use-session";
import { Link } from "@/i18n/navigation";
import type { UserProfile } from "@/lib/api/types";
import { initialsOf } from "@/lib/initials";
import { isAdmin } from "@/lib/roles";
import { useErrorMessage } from "@/lib/use-error-message";
import { barBlock } from "./bar-block";
import { PreferenceItems } from "./preference-items";
import { useIsAuthPage } from "./use-is-auth-page";

const SQUARE = cn(barBlock, "grid w-12 place-items-center lg:w-13");

export function LoginLink() {
  const t = useTranslations("nav");
  const session = useSession();
  const path = useCurrentPath();
  const isAuthPage = useIsAuthPage();
  useForgetSaveElsewhere(isAuthPage);
  if (isAuthPage || session.status === "loading" || session.status === "user") return null;
  return (
    <Link
      href={loginHref(path)}
      className={cn(
        barBlock,
        "flex items-center border-background bg-primary px-4 font-semibold whitespace-nowrap text-primary-foreground hover:bg-accent hover:text-accent-foreground lg:px-5",
      )}
    >
      {t("login")}
    </Link>
  );
}

function UserItems({ user }: { user: UserProfile }) {
  const t = useTranslations("nav");
  return (
    <>
      <DropdownMenuLabel>
        <span className="block truncate">{`${user.firstName} ${user.lastName}`}</span>
        <span className="block truncate text-sm font-normal text-muted-foreground">{user.email}</span>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild>
        <Link href="/profile">
          <UserIcon aria-hidden="true" /> {t("profile")}
        </Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild>
        <Link href="/settings">
          <SettingsIcon aria-hidden="true" /> {t("settings")}
        </Link>
      </DropdownMenuItem>
      {isAdmin(user.role) ? (
        <DropdownMenuItem asChild>
          <Link href="/admin/users">
            <UsersIcon aria-hidden="true" /> {t("users")}
          </Link>
        </DropdownMenuItem>
      ) : null}
      <DropdownMenuSeparator />
    </>
  );
}

/** A new language mounts the whole page again, this menu included: focus has to go back to its button. */
let hasJustChangedLocale = false;

function useFocusAfterLocaleChange() {
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!hasJustChangedLocale) return;
    hasJustChangedLocale = false;
    if (document.activeElement === document.body) triggerRef.current?.focus();
  }, []);
  return triggerRef;
}

/** Until the session is known, and for a guest, only language and theme. A square of the same size in every state. */
export function AccountMenu() {
  const t = useTranslations("nav");
  const { user } = useSession();
  const triggerRef = useFocusAfterLocaleChange();
  // Not inside the menu: it closes before the answer, and the error would go unseen.
  const logout = useLogout();
  const errorMessage = useErrorMessage();

  const initials = user ? initialsOf(user) : "";
  return (
    // Not modal: the page can still scroll and stays available to assistive technologies.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        ref={triggerRef}
        aria-label={user ? t("account", { name: user.firstName, initials }) : t("preferences")}
        className={cn(SQUARE, "hover:text-play", user && "border-0")}
      >
        {user ? (
          <Avatar className="size-full">
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
        ) : (
          <SlidersHorizontalIcon aria-hidden="true" className="size-5" />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} collisionPadding={8} className="w-64">
        {user ? <UserItems user={user} /> : null}
        <PreferenceItems
          onLocaleChange={() => {
            hasJustChangedLocale = true;
          }}
        />
        {user ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => logout.mutate(undefined, { onError: (error) => toast.error(errorMessage(error)) })}
            >
              <LogOutIcon aria-hidden="true" /> {t("logout")}
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
