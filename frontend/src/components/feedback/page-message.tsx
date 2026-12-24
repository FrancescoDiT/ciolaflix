import type { ReactNode } from "react";
import { DotGrid } from "@/components/react-bits/dot-grid";
import type { Figure } from "@/components/react-bits/dot-grid-engine";
import { FittedTitle } from "@/components/titles/fitted-title";

type PageMessageProps = { figure: Figure; title: string; text: string; action: ReactNode };

/** Message that takes the place of a whole page: large type on a field of dots, down to the footer, and one thing to do. */
export function PageMessage({ figure, title, text, action }: PageMessageProps) {
  return (
    <div className="relative isolate -mb-20 page-gutter grid min-h-[calc(100svh+5rem)] grid-rows-[max(8rem,21svh)_auto] content-start gap-8 bg-card pt-20 pb-16 split:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] split:grid-rows-1 split:content-stretch split:items-center lg:pt-28 short:items-start short:pt-20">
      <DotGrid figure={figure} />
      <div data-dots="figure" className="split:order-1 split:h-full short:h-[calc(100svh-var(--bottom-bar)-6.5rem)]" />
      <div className="dots-glass flex flex-col items-start gap-5 rounded-2xl p-4 sm:gap-6 sm:p-6 short:gap-2 short:p-4">
        <FittedTitle as="h1" title={title} className="short:max-w-[17rem]" />
        <p className="max-w-lg text-lg text-pretty sm:text-xl short:text-base">{text}</p>
        <div className="mt-2">{action}</div>
      </div>
    </div>
  );
}
