import { cn } from "cn";
import { Link } from "@/i18n/navigation";
import { AccountMenu, LoginLink } from "./account-menu";
import { barBlock } from "./bar-block";
import { BarStrip } from "./bar-strip";
import { Logo } from "./logo";
import { TopNav } from "./main-nav";
import { SearchDialog } from "./search-dialog";

/**
 * Separate blocks over the top of the page, and on a strip once the page scrolls. A phone held sideways has no height to spare:
 * there the bar goes away with the page. The class right-scroll-bar-position keeps the blocks still when an open dialog hides
 * the scroll bar (react-remove-scroll-bar); inside the page they already are.
 */
export function Navbar() {
  return (
    <header className="right-scroll-bar-position dark pointer-events-none fixed inset-x-0 top-0 z-40 pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-foreground short:absolute short:right-0! short:px-0">
      <BarStrip />
      <div className="page-gutter flex items-center justify-between gap-2 py-3 lg:py-4.5">
        <div className={cn(barBlock, "flex items-center no-bottom-bar:pr-0.5 lg:gap-1")}>
          <Link href="/" className="flex h-full items-center rounded-lg px-2 -outline-offset-3 sm:px-3 lg:px-4">
            <Logo className="text-[clamp(1rem,4.6vw,1.2rem)] max-lg:translate-y-px lg:text-[1.35rem]" />
          </Link>
          <TopNav />
        </div>
        {/* The login link comes first, on the free side: when it appears nothing else moves. Half of the bar, whatever the logo takes. */}
        <div className="flex w-1/2 justify-end gap-1.5 lg:gap-3">
          <LoginLink />
          <SearchDialog />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
