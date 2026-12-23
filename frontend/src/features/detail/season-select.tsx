"use client";

import { useTranslations } from "next-intl";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRouter } from "@/i18n/navigation";
import type { SeasonSummary } from "@/lib/api/types";

export function SeasonSelect({ basePath, seasons, current }: { basePath: string; seasons: SeasonSummary[]; current: number }) {
  const t = useTranslations("detail");
  const router = useRouter();
  return (
    <Select
      value={String(current)}
      onValueChange={(season) => router.push(`${basePath}?season=${season}`, { scroll: false })}
    >
      <SelectTrigger aria-label={t("season")} className="min-w-44 text-base">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        {seasons.map(({ seasonNumber, name }) => (
          <SelectItem key={seasonNumber} value={String(seasonNumber)} className="min-h-10 text-base">
            {seasonNumber === 0 ? t("specials") : name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
