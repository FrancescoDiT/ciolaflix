"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Children, useId, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

type MediaRowProps = { title: string; seeAllHref?: string; children: ReactNode };

/** Riga a scorrimento nativo: funziona con tocco, trackpad e tastiera. I pulsanti sono un aiuto per il mouse. */
export function MediaRow({ title, seeAllHref, children }: MediaRowProps) {
  const t = useTranslations("media");
  const headingId = useId();
  const listRef = useRef<HTMLUListElement>(null);

  const scroll = (direction: 1 | -1) => {
    const list = listRef.current;
    list?.scrollBy({ left: direction * list.clientWidth * 0.85 });
  };

  return (
    <section aria-labelledby={headingId}>
      <div className="page-gutter mb-4 flex items-end gap-4">
        <h2 id={headingId} className="font-display text-3xl leading-none font-extrabold tracking-tight sm:text-4xl">
          {title}
        </h2>
        {seeAllHref ? (
          <Link
            href={seeAllHref}
            aria-label={t("seeAllOf", { row: title })}
            className="rounded-sm text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("seeAll")}
          </Link>
        ) : null}
        <div className="ml-auto hidden gap-1 sm:flex">
          <Button variant="ghost" size="icon" aria-label={t("previous", { row: title })} onClick={() => scroll(-1)}>
            <ChevronLeftIcon aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" aria-label={t("next", { row: title })} onClick={() => scroll(1)}>
            <ChevronRightIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
      <ul
        ref={listRef}
        className="page-gutter flex snap-x gap-4 overflow-x-auto scroll-smooth pt-1 pb-4 [scroll-padding-inline:clamp(1rem,4vw,3.5rem)] [scrollbar-width:thin]"
      >
        {Children.map(children, (child) => (
          <li className="w-[42vw] max-w-52 shrink-0 snap-start sm:w-44 xl:w-52">{child}</li>
        ))}
      </ul>
    </section>
  );
}
