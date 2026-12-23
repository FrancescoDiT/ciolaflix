import type { ReactNode } from "react";
import { DotGrid } from "@/components/react-bits/dot-grid";
import type { Figure } from "@/components/react-bits/dot-grid-engine";

type EmptyStateProps = { figure: Figure; title: string; text: string; action?: ReactNode };

/** Takes the place of a whole list: a panel where the dots draw what would fill it, or what went wrong. */
export function EmptyState({ figure, title, text, action }: EmptyStateProps) {
  return (
    <div className="relative isolate grid gap-6 overflow-hidden rounded-2xl bg-card p-6 sm:min-h-96 sm:grid-cols-2 sm:gap-10 sm:p-10 lg:p-14">
      <DotGrid figure={figure} />
      <div data-dots="clear" className="flex flex-col items-start justify-center sm:self-center">
        <h2 className="heading-section text-balance wrap-anywhere">{title}</h2>
        <p className="mt-3 max-w-md text-lg text-pretty text-muted-foreground">{text}</p>
        {action ? <div className="mt-6">{action}</div> : null}
      </div>
      <div data-dots="figure" className="max-sm:order-first max-sm:h-44" />
    </div>
  );
}
