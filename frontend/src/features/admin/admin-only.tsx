"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { PageMessage } from "@/components/feedback/page-message";
import { Button } from "@/components/ui/button";
import { ProtectedPage } from "@/features/account/protected-page";
import { Link } from "@/i18n/navigation";

export function Forbidden() {
  const t = useTranslations();
  return (
    <PageMessage
      figure="lock"
      title={t("admin.forbiddenTitle")}
      text={t("admin.forbiddenText")}
      action={
        <Button asChild>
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
