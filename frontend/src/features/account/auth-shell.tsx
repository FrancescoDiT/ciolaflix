import type { ReactNode } from "react";
import { FittedTitle } from "@/components/titles/fitted-title";
import { AuthDots, AuthReason } from "./auth-reason";
import { GuestOnly } from "./guest-only";

type AuthShellProps = { title: string; intro: string; children: ReactNode };

/**
 * Title on a field of dots and form on a panel, which sits where the scenes of the site have their image: it runs off the right
 * edge, or off the bottom on narrow screens. The field is there also while GuestOnly checks the session and leads elsewhere, so the
 * page does not flash.
 */
export function AuthShell({ title, intro, children }: AuthShellProps) {
  return (
    <div className="relative isolate min-h-svh bg-card">
      <AuthDots />
      <GuestOnly>
        <div className="grid min-h-svh grid-rows-[auto_1fr] gap-x-[clamp(1rem,3vw,3rem)] pt-26 split:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] split:grid-rows-1 split:pl-gutter lg:pt-28 lg:pb-14 short:pt-22 short:pb-0">
          <div className="flex flex-col gap-10 px-gutter pb-8 split:px-0 split:pb-0">
            <div data-dots="figure" className="hidden flex-1 split:block short:hidden" />
            <div className="dots-glass rounded-2xl p-4 pb-2 sm:p-6 sm:pb-3 short:p-4 short:pb-2">
              <FittedTitle as="h1" title={title} />
            </div>
          </div>
          <div className="flex rounded-t-[30px] bg-background px-gutter py-9 split:items-center split:justify-center split:rounded-l-[44px] split:rounded-tr-none short:rounded-bl-none">
            {/* On medium screens the form is as wide as the title. */}
            <div className="w-full max-w-[44rem] split:max-w-md">
              <p className="mb-6 text-lg text-pretty short:mb-4 short:text-base">
                <AuthReason>{intro}</AuthReason>
              </p>
              {children}
            </div>
          </div>
        </div>
      </GuestOnly>
    </div>
  );
}
