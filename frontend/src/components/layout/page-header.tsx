import type { ReactNode } from "react";

/** Intestazione delle pagine senza immagine principale. */
export function PageHeader({ title, intro, children }: { title: string; intro?: string; children?: ReactNode }) {
  return (
    <header className="page-gutter pt-28 pb-8 sm:pt-32">
      <h1 className="font-display text-5xl leading-none font-black tracking-tight text-balance sm:text-7xl">{title}</h1>
      {intro ? <p className="mt-3 max-w-xl text-lg text-muted-foreground">{intro}</p> : null}
      {children}
    </header>
  );
}
