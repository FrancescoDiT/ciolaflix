import type { ReactNode } from "react";
import { AuroraVeil } from "@/features/catalog/aurora-veil";
import { GuestOnly } from "./guest-only";

type AuthShellProps = { title: string; intro: string; children: ReactNode; footer: ReactNode };

export function AuthShell({ title, intro, children, footer }: AuthShellProps) {
  return (
    <GuestOnly>
      <div className="page-gutter relative isolate grid items-center gap-x-16 gap-y-8 pt-28 pb-8 lg:min-h-[86svh] lg:grid-cols-[1fr_27rem]">
        <AuroraVeil className="h-full opacity-40 dark:opacity-60" />
        <div className="max-w-xl">
          <h1 className="text-brand pb-1 font-display text-6xl leading-[0.9] font-black tracking-tight text-balance sm:text-8xl">{title}</h1>
          <p className="mt-4 max-w-md text-lg text-pretty">{intro}</p>
        </div>
        <div className="glass rounded-2xl border p-6 sm:p-8">
          {children}
          <p className="mt-6 text-center text-sm">{footer}</p>
        </div>
      </div>
    </GuestOnly>
  );
}
