"use client";

import { useTranslations } from "next-intl";
import { useEffect, type ReactNode } from "react";
import { PageErrorState } from "@/components/feedback/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { loginHref } from "@/features/session/safe-next";
import { useCurrentPath } from "@/features/session/use-current-path";
import { useSession } from "@/features/session/use-session";
import { useRouter } from "@/i18n/navigation";
import type { UserProfile } from "@/lib/api/types";

/** Shows the content only with a session. A guest goes to the login page and then returns here. */
export function ProtectedPage({ children }: { children: (user: UserProfile) => ReactNode }) {
  const t = useTranslations("common");
  const session = useSession();
  const router = useRouter();
  const path = useCurrentPath();
  const isGuest = session.status === "guest";

  useEffect(() => {
    if (isGuest) router.replace(loginHref(path));
  }, [isGuest, router, path]);

  if (session.status === "user") return children(session.user);
  if (session.status === "error") return <PageErrorState onRetry={session.retry} />;
  return (
    <div className="page-gutter space-y-6 pt-28 sm:pt-32">
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      <Skeleton className="h-20 max-w-xl" />
      <Skeleton className="h-12 max-w-sm" />
      <Skeleton className="h-72" />
    </div>
  );
}
