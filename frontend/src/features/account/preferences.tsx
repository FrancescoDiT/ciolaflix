"use client";

import { cn } from "cn";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { RubberSegment, segmentChoice, segmentRow } from "@/components/react-bits/rubber-segment";
import { useChangeLocale } from "@/features/locale/use-change-locale";
import { routing } from "@/i18n/routing";
import type { AppLocale } from "@/lib/api/types";

const THEMES = ["dark", "light", "system"] as const;

type ChoiceProps<Value extends string> = {
  label: string;
  help: string;
  options: { value: Value; label: string; lang?: string }[];
  value: string | undefined;
  onChange: (value: Value) => void;
  /** The chosen one takes the focus when the choice appears. */
  takesFocus?: boolean;
};

function Choice<Value extends string>({ label, help, options, value, onChange, takesFocus }: ChoiceProps<Value>) {
  const id = useId();
  const chosenRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (takesFocus && document.activeElement === document.body) chosenRef.current?.focus({ preventScroll: true });
  }, [takesFocus]);

  return (
    <fieldset aria-describedby={`${id}-help`}>
      <legend className="mb-2 font-semibold">{label}</legend>
      <RubberSegment
        labels={options.map((option) => option.label)}
        index={options.findIndex((option) => option.value === value)}
        onSelect={(index) => onChange(options[index]!.value)}
        className="max-sm:w-full"
      >
        <div className={segmentRow}>
          {options.map((option) => (
            <label
              key={option.value}
              lang={option.lang}
              className={cn(segmentChoice, "relative outline-offset-3 outline-ring has-checked:cursor-grab has-focus-visible:outline-3")}
            >
              <input
                ref={option.value === value ? chosenRef : undefined}
                type="radio"
                name={id}
                value={option.value}
                checked={option.value === value}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
        </div>
      </RubberSegment>
      <p id={`${id}-help`} className="mt-2 text-muted-foreground">
        {help}
      </p>
    </fieldset>
  );
}

/** The whole page is built again in the new language, this choice included: the note survives and gives the focus back to it. */
let hasJustChosenLanguage = false;

function LanguageChoice() {
  const t = useTranslations("settings");
  const tLocale = useTranslations("locale");
  const { changeLocale, current } = useChangeLocale();
  // The thumb moves at once, while the page in the new language is on its way.
  const [chosen, setChosen] = useState<AppLocale>(current);
  const [takesFocus] = useState(hasJustChosenLanguage);
  useEffect(() => {
    hasJustChosenLanguage = false;
  }, []);

  return (
    <Choice
      label={tLocale("label")}
      help={t("localeHelp")}
      options={routing.locales.map((locale) => ({ value: locale, label: tLocale(locale), lang: locale }))}
      value={chosen}
      onChange={(next) => {
        // Drawn before anything else: after a drag the thumb is already there, and only a second change brings it back.
        flushSync(() => setChosen(next));
        hasJustChosenLanguage = changeLocale(next) && next !== current;
        if (!hasJustChosenLanguage) setChosen(current);
      }}
      takesFocus={takesFocus}
    />
  );
}

function ThemeChoice() {
  const t = useTranslations("settings");
  const tTheme = useTranslations("theme");
  const { theme, setTheme } = useTheme();
  return (
    <Choice
      label={tTheme("label")}
      help={t("themeHelp")}
      options={THEMES.map((value) => ({ value, label: tTheme(value) }))}
      value={theme}
      onChange={setTheme}
    />
  );
}

export function Preferences() {
  return (
    <div className="space-y-7">
      <LanguageChoice />
      <ThemeChoice />
    </div>
  );
}
