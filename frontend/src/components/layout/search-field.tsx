"use client";

import { cn } from "cn";
import { SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, type FormEvent } from "react";
import { Input } from "@/components/ui/input";
import { useRouter } from "@/i18n/navigation";
import { MAX_QUERY_LENGTH } from "@/lib/params";

/** Path of the full results, without the language. */
export const searchHref = (query: string) => `/search?${new URLSearchParams({ q: query })}`;

export function SearchField({ defaultValue = "", className }: { defaultValue?: string; className?: string }) {
  const t = useTranslations("search");
  const router = useRouter();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = inputRef.current?.value.trim();
    if (query) router.push(searchHref(query));
  };

  return (
    <form role="search" aria-label={t("title")} onSubmit={submit} className={cn("relative", className)}>
      <label htmlFor={id} className="sr-only">
        {t("label")}
      </label>
      <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2" />
      <Input
        ref={inputRef}
        id={id}
        type="search"
        name="q"
        key={defaultValue}
        defaultValue={defaultValue}
        maxLength={MAX_QUERY_LENGTH}
        placeholder={t("placeholder")}
        enterKeyHint="search"
        className="h-14 pl-12 text-lg"
      />
    </form>
  );
}
