"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { ErrorState } from "@/components/feedback/error-state";

export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("errors");
  useEffect(() => console.error(error), [error]);
  return <ErrorState title={t("pageTitle")} onRetry={retry} className="min-h-[70svh] justify-center pt-28" />;
}
