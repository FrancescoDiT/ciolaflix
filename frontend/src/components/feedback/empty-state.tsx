import type { ReactNode } from "react";
import { DotGrid } from "@/components/react-bits/dot-grid";
import type { Figure } from "@/components/react-bits/dot-grid-engine";

type EmptyStateProps = { figure: Figure; title: string; text: string; action?: ReactNode };

/** Takes the place of a whole list: a panel where the dots draw what would fill it, or what went wrong. */
export function EmptyState({ figure, title, text, action }: EmptyStateProps) {
  return (
    <div className="relative isolate grid gap-3 overflow-hidden rounded-2xl bg-card p-3 sm:min-h-96 sm:grid-cols-2">
      <DotGrid figure={figure} />
      {/* Its corners follow those of the panel around it: the same centre, 0.75rem further in. */}
      <div className="dots-glass flex max-w-full flex-col items-start justify-self-start rounded-[calc(var(--radius-2xl)-0.75rem)] p-3 sm:self-center sm:p-7 lg:p-11">
        <h2 className="heading-section text-balance wrap-anywhere">{title}</h2>
        <p className="mt-3 max-w-md text-lg text-pretty">{text}</p>
        {action ? <div className="mt-6">{action}</div> : null}
      </div>
      <div data-dots="figure" className="max-sm:order-first max-sm:mx-3 max-sm:mt-3 max-sm:h-44 sm:my-7 sm:mr-7 sm:ml-3.5 lg:my-11 lg:mr-11" />
    </div>
  );
}
