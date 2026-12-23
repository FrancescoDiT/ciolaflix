"use client";

import { cn } from "cn";
import { useTranslations } from "next-intl";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { SeasonSummary } from "@/lib/api/types";
import { seasonLabel } from "@/lib/media-format";
import type { SeasonPart } from "./seasons";

type NumberSelectProps = {
  label: string;
  options: { value: number; text: string }[];
  value: number;
  /** In place of the text of the option, where there is little room. */
  shortText?: string;
  onOpen?: () => void;
  onChange: (value: number) => void;
  className?: string;
};

function NumberSelect({ label, options, value, shortText, onOpen, onChange, className }: NumberSelectProps) {
  return (
    <Select
      value={String(value)}
      onValueChange={(chosen) => onChange(Number(chosen))}
      onOpenChange={(isOpen) => {
        if (isOpen) onOpen?.();
      }}
    >
      <SelectTrigger aria-label={label} className={cn("font-semibold", className)}>
        <SelectValue>{shortText}</SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" collisionPadding={16} className="max-w-(--radix-select-content-available-width)">
        {options.map((option) => (
          <SelectItem key={option.value} value={String(option.value)}>
            {option.text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type SeasonSelectProps = Pick<NumberSelectProps, "value" | "shortText" | "onOpen" | "onChange"> & { seasons: SeasonSummary[] };

export function SeasonSelect({ seasons, ...props }: SeasonSelectProps) {
  const t = useTranslations("detail");
  return (
    <NumberSelect
      label={t("season")}
      options={seasons.map((season) => ({ value: season.seasonNumber, text: seasonLabel(season) }))}
      // TMDB names can be long: here they are cut, in the list they take more lines.
      className="max-w-full min-w-0 *:data-[slot=select-value]:block *:data-[slot=select-value]:truncate"
      {...props}
    />
  );
}

type GroupSelectProps = Pick<NumberSelectProps, "value" | "onOpen" | "onChange" | "className"> & Pick<SeasonPart, "groups">;

/** The groups of a long season. The value is the index of one. */
export function GroupSelect({ groups, className, ...props }: GroupSelectProps) {
  const t = useTranslations("detail");
  return (
    <NumberSelect
      label={t("episodeGroup")}
      options={groups.map(([first, last], value) => ({ value, text: `Ep ${first === last ? first : `${first}–${last}`}` }))}
      className={cn("shrink-0", className)}
      {...props}
    />
  );
}
