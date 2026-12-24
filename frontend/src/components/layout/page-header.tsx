import { cn } from "cn";
import type { ReactNode } from "react";
import { DotGrid } from "@/components/react-bits/dot-grid";
import type { Figure } from "@/components/react-bits/dot-grid-engine";
import { FittedTitle } from "@/components/titles/fitted-title";
import { scriptLeading } from "@/components/titles/title-language";
import type { MediaType } from "@/lib/api/types";

type PageHeaderProps = {
  title: string;
  /** The title has words of the user, any number of them: always the same size, on two lines at most, to leave room for the rest. */
  isCompact?: boolean;
  intro?: string;
  /** Puts the header on the field of movies or of TV shows. */
  mediaType?: MediaType;
  /** Puts the header on a neutral field, where the dots draw this. */
  figure?: Figure;
  children?: ReactNode;
};

/** Header of pages without a main image. */
export function PageHeader({ title, isCompact = false, intro, mediaType, figure, children }: PageHeaderProps) {
  const heading = (
    <>
      {isCompact ? (
        <h1
          className="line-clamp-2 font-display text-[clamp(1.625rem,2.8vw,2.5rem)] leading-[1.1] font-black wrap-break-word font-stretch-[90%]"
          style={{ lineHeight: scriptLeading(title) }}
        >
          {title}
        </h1>
      ) : (
        <FittedTitle as="h1" isPageTitle title={title} className="max-w-[36rem] sm:max-w-[60rem] short:max-w-[22rem] sm:short:max-w-[36rem]" />
      )}
      {intro ? <p className={cn("mt-3 max-w-xl text-lg text-pretty", !figure && "text-muted-foreground")}>{intro}</p> : null}
      {children}
    </>
  );
  return (
    <header
      className={cn(
        "page-gutter pt-28 pb-8 sm:pt-32 short:pt-24",
        mediaType === "movie" && "field-film",
        mediaType === "tv" && "field-show",
        // On a phone held sideways what follows is beside the title.
        isCompact && "short:pt-20 short:pb-4 split:short:grid split:short:grid-cols-2 split:short:items-center split:short:gap-6",
        figure && "relative isolate mb-12 bg-card lg:grid lg:min-h-92 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-10 lg:pt-26",
      )}
    >
      {figure ? (
        <>
          <DotGrid figure={figure} />
          <div className="dots-glass rounded-2xl p-4 sm:p-6 short:p-4">{heading}</div>
          <div data-dots="figure" className="hidden h-full w-80 lg:block" />
        </>
      ) : (
        heading
      )}
    </header>
  );
}
