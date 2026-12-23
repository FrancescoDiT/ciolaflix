import { cn } from "cn";
import { StarIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

/** Zero significa che nessuno ha ancora votato: in quel caso non si mostra nulla. */
export function RatingBadge({ value, className }: { value: number; className?: string }) {
  const t = useTranslations("media");
  const format = useFormatter();
  if (value <= 0) return null;
  const text = format.number(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm font-semibold tabular-nums", className)}>
      <StarIcon aria-hidden="true" className="size-3.5 fill-current text-amber-600 dark:text-amber-400" />
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">{t("rating", { value: text })}</span>
    </span>
  );
}
