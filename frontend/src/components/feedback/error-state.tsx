"use client";

import { cn } from "cn";
import { CloudOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { EmptyState } from "./empty-state";
import { PageMessage } from "./page-message";

type SectionError = {
  title?: string;
  /** What is missing is what the page is for, not one part among others. */
  isMain?: boolean;
};

/** Error in one part of the page. The rest keeps working. */
export function ErrorState({ title, isMain = false, onRetry }: SectionError & { onRetry: () => void }) {
  const t = useTranslations();
  const heading = title ?? t("errors.sectionTitle");
  const text = t("errors.generic");
  if (isMain) {
    return (
      <div role="alert">
        <EmptyState figure="broken" title={heading} text={text} action={<Button onClick={onRetry}>{t("common.retry")}</Button>} />
      </div>
    );
  }
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl bg-card p-5 sm:p-6">
      <CloudOffIcon aria-hidden="true" className="size-7 shrink-0" />
      <div className="min-w-48 flex-1">
        <h2 className="text-lg leading-snug font-semibold text-balance wrap-anywhere">{heading}</h2>
        <p className="mt-1 text-pretty text-muted-foreground">{text}</p>
      </div>
      <Button variant="outline" onClick={onRetry}>
        {t("common.retry")}
      </Button>
    </div>
  );
}

/** Error of the whole page. */
export function PageErrorState({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations();
  return (
    <div role="alert">
      <PageMessage
        figure="broken"
        title={t("errors.pageTitle")}
        text={t("errors.pageText")}
        action={<Button onClick={onRetry}>{t("common.retry")}</Button>}
      />
    </div>
  );
}

/** Error in a section produced by the server: "try again" requests the page from the server again. */
export function ServerErrorState(props: SectionError) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  // The pressed button goes away when the section arrives.
  useLayoutEffect(() => {
    const section = ref.current;
    return () => {
      if (section?.contains(document.activeElement)) document.querySelector("main")?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div ref={ref} aria-busy={isPending} className={cn(isPending && "opacity-60")}>
      <ErrorState {...props} onRetry={() => startTransition(() => router.refresh())} />
    </div>
  );
}
