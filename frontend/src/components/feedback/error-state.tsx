"use client";

import { cn } from "cn";
import { CloudOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { EmptyState } from "./empty-state";

/** Errore di una parte della pagina. Il resto continua a funzionare. */
export function ErrorState({ title, onRetry, className }: { title?: string; onRetry: () => void; className?: string }) {
  const t = useTranslations();
  return (
    <div role="alert">
      <EmptyState
        icon={CloudOffIcon}
        title={title ?? t("errors.sectionTitle")}
        text={t("errors.generic")}
        className={className}
        action={
          <Button variant="outline" onClick={onRetry}>
            {t("common.retry")}
          </Button>
        }
      />
    </div>
  );
}

/** Errore di una sezione prodotta dal server: "riprova" chiede di nuovo la pagina al server. */
export function ServerErrorState({ className }: { className?: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <div aria-busy={isPending} className={cn(isPending && "opacity-60")}>
      <ErrorState className={className} onRetry={() => startTransition(() => router.refresh())} />
    </div>
  );
}
