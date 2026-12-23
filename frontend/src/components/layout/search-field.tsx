"use client";

import { cn } from "cn";
import { SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";

const MAX_LENGTH = 100;

type SearchFieldProps = {
  defaultValue?: string;
  /** The field that receives focus with the "/" key. */
  shortcut?: boolean;
  onSubmitted?: () => void;
  className?: string;
};

export function SearchField({ defaultValue = "", shortcut = false, onSubmitted, className }: SearchFieldProps) {
  const t = useTranslations("search");
  const router = useRouter();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!shortcut) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const isTyping = target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName ?? "");
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || isTyping) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [shortcut]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = inputRef.current?.value.trim();
    if (!query) return;
    router.push({ pathname: "/search", query: { q: query } });
    onSubmitted?.();
  };

  return (
    <form role="search" aria-label={t(shortcut ? "label" : "title")} onSubmit={submit} className={cn("relative", className)}>
      <label htmlFor={id} className="sr-only">
        {t("label")}
      </label>
      <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        id={id}
        type="search"
        name="q"
        key={defaultValue}
        defaultValue={defaultValue}
        maxLength={MAX_LENGTH}
        placeholder={t("placeholder")}
        aria-keyshortcuts={shortcut ? "/" : undefined}
        enterKeyHint="search"
        className="h-10 w-full rounded-full border border-input bg-background/60 pr-4 pl-10 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
      />
    </form>
  );
}
