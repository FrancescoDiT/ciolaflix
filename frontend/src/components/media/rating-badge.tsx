import { cn } from "cn";
import { StarIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

/** Zero means nobody has voted yet: in that case nothing is shown. */
export function RatingBadge({ value, className }: { value: number; className?: string }) {
  const t = useTranslations("media");
  const format = useFormatter();
  if (value <= 0) return null;
  // A full ten has no decimals: under a poster there is room for three characters.
  const text = format.number(value, { minimumFractionDigits: value < 9.95 ? 1 : 0, maximumFractionDigits: 1 });
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm font-semibold tabular-nums", className)}>
      <StarIcon aria-hidden="true" className="size-3.5 fill-current" />
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">{t("rating", { value: text })}</span>
    </span>
  );
}
