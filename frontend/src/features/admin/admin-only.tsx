"use client";

import { LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { ProtectedPage } from "@/features/account/protected-page";
import { Link } from "@/i18n/navigation";

export function Forbidden() {
  const t = useTranslations();
  return (
    <EmptyState
      icon={LockIcon}
      title={t("admin.forbiddenTitle")}
      text={t("admin.forbiddenText")}
      className="min-h-[70svh] justify-center pt-28"
      action={
        <Button asChild variant="outline">
          <Link href="/">{t("common.backHome")}</Link>
        </Button>
      }
    />
  );
}

/** A guest goes to the login page; a non-administrator sees a refusal and no restricted request is sent. */
export function AdminOnly({ children }: { children: ReactNode }) {
  return <ProtectedPage>{(user) => (user.role === "admin" ? children : <Forbidden />)}</ProtectedPage>;
}
