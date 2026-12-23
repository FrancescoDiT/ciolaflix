import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

type PaginationProps = {
  page: number;
  totalPages: number;
  /** With hrefFor the pages are links; with onChange they are buttons, for lists loaded in the browser. */
  hrefFor?: (page: number) => string;
  onChange?: (page: number) => void;
};

export function Pagination({ page, totalPages, hrefFor, onChange }: PaginationProps) {
  const t = useTranslations("pagination");
  if (totalPages <= 1) return null;

  const step = (target: number, label: string, icon: ReactNode) => {
    const isAvailable = target >= 1 && target <= totalPages;
    if (!isAvailable || !hrefFor) {
      return (
        <Button variant="secondary" size="icon" aria-label={label} disabled={!isAvailable} onClick={onChange && (() => onChange(target))}>
          {icon}
        </Button>
      );
    }
    return (
      <Button variant="secondary" size="icon" asChild>
        <Link href={hrefFor(target)} aria-label={label}>
          {icon}
        </Link>
      </Button>
    );
  };

  return (
    <nav aria-label={t("label")} className="mt-12 flex items-center justify-center gap-4">
      {step(page - 1, t("previous"), <ChevronLeftIcon aria-hidden="true" />)}
      <span className="font-semibold tabular-nums">{t("status", { page, total: totalPages })}</span>
      {step(page + 1, t("next"), <ChevronRightIcon aria-hidden="true" />)}
    </nav>
  );
}
