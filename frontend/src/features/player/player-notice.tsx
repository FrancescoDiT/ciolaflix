import type { ReactNode } from "react";

/** A message in the place of the video. */
export function PlayerNotice({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="grid size-full place-items-center overflow-y-auto bg-card">
      <div className="flex max-w-xl flex-col items-center p-4 text-center">
        <h2 className="heading-section text-balance">{title}</h2>
        <p className="mt-3 max-w-md text-lg text-pretty text-muted-foreground">{text}</p>
        {action ? <div className="mt-6">{action}</div> : null}
      </div>
    </div>
  );
}
