"use client";

import { cn } from "cn";
import { useTranslations } from "next-intl";
import { useChangeLocale } from "@/features/locale/use-change-locale";
import { routing } from "@/i18n/routing";

export function LocaleSwitch({ className }: { className?: string }) {
  const t = useTranslations("locale");
  const { changeLocale, isPending, current } = useChangeLocale();
  return (
    <div role="group" aria-label={t("label")} aria-busy={isPending} className={cn("flex rounded-full border border-input bg-background/60 p-0.5", className)}>
      {routing.locales.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          aria-pressed={locale === current}
          // Il nome comincia con il testo visibile, così funziona anche con i comandi vocali.
          aria-label={`${locale.toUpperCase()}, ${t(locale)}`}
          onClick={() => changeLocale(locale)}
          className="min-h-8 min-w-9 rounded-full px-2 text-xs font-bold text-muted-foreground uppercase transition hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-foreground aria-pressed:text-background"
        >
          {locale}
        </button>
      ))}
    </div>
  );
}
