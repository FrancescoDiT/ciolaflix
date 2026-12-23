"use client";

import { Share2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getPathname } from "@/i18n/navigation";
import type { AppLocale } from "@/lib/api/types";

export function ShareButton({ title, href, locale }: { title: string; href: string; locale: AppLocale }) {
  const t = useTranslations("detail");

  const share = async () => {
    const url = `${window.location.origin}${getPathname({ href, locale })}`;
    if (navigator.share) {
      // Chiudere il pannello di condivisione rifiuta la promessa: non è un errore.
      await navigator.share({ title, url }).catch(() => undefined);
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("linkCopied"));
    } catch {
      toast.error(t("shareFailed"));
    }
  };

  return (
    <Button variant="outline" size="icon-lg" aria-label={t("share")} title={t("share")} onClick={share}>
      <Share2Icon aria-hidden="true" className="size-5" />
    </Button>
  );
}
