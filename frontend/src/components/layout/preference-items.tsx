"use client";

import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useId } from "react";
import {
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useChangeLocale } from "@/features/locale/use-change-locale";
import { routing } from "@/i18n/routing";

const THEMES = ["dark", "light", "system"] as const;

type ChoiceProps<Value extends string> = {
  label: string;
  value: string | undefined;
  options: { value: Value; label: string; lang?: string }[];
  onChange: (value: Value) => void;
};

function Choice<Value extends string>({ label, value, options, onChange }: ChoiceProps<Value>) {
  const labelId = useId();
  return (
    <DropdownMenuRadioGroup aria-labelledby={labelId} value={value} onValueChange={(next) => onChange(next as Value)}>
      <DropdownMenuLabel id={labelId}>{label}</DropdownMenuLabel>
      {options.map((option) => (
        <DropdownMenuRadioItem key={option.value} value={option.value} lang={option.lang}>
          {option.label}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}

/** Language and theme, inside the account menu. */
export function PreferenceItems({ onLocaleChange }: { onLocaleChange: () => void }) {
  const tLocale = useTranslations("locale");
  const tTheme = useTranslations("theme");
  const { theme, setTheme } = useTheme();
  const { changeLocale, current } = useChangeLocale();
  return (
    <>
      <Choice
        label={tLocale("label")}
        value={current}
        options={routing.locales.map((value) => ({ value, label: tLocale(value), lang: value }))}
        onChange={(next) => {
          if (changeLocale(next) && next !== current) onLocaleChange();
        }}
      />
      <DropdownMenuSeparator />
      <Choice
        label={tTheme("label")}
        value={theme}
        options={THEMES.map((value) => ({ value, label: tTheme(value) }))}
        onChange={setTheme}
      />
    </>
  );
}
