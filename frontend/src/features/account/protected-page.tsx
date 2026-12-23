"use client";

import { useTranslations } from "next-intl";
import { useEffect, type ReactNode } from "react";
import { ErrorState } from "@/components/feedback/error-state";
import { GridSkeleton } from "@/components/media/skeletons";
import { loginHref } from "@/features/session/safe-next";
import { useCurrentPath } from "@/features/session/use-current-path";
import { useSession } from "@/features/session/use-session";
import { useRouter } from "@/i18n/navigation";
import type { UserProfile } from "@/lib/api/types";

/** Shows the content only with a session. A guest goes to the login page and then returns here. */
export function ProtectedPage({ children }: { children: (user: UserProfile) => ReactNode }) {
  const t = useTranslations("errors");
  const session = useSession();
  const router = useRouter();
  const path = useCurrentPath();
  const isGuest = session.status === "guest";

  useEffect(() => {
    if (isGuest) router.replace(loginHref(path));
  }, [isGuest, router, path]);

  if (session.status === "user") return children(session.user);
  if (session.status === "error") {
    return <ErrorState title={t("pageTitle")} onRetry={session.retry} className="min-h-[70svh] justify-center pt-28" />;
  }
  return (
    <div className="page-gutter pt-32">
      <GridSkeleton />
    </div>
  );
}
