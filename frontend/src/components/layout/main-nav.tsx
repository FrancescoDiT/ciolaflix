"use client";

import { FilmIcon, HouseIcon, SearchIcon, TvIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useIsAuthPage } from "./use-is-auth-page";

const LINKS = [
  { href: "/", label: "home", Icon: HouseIcon },
  { href: "/movies", label: "movies", Icon: FilmIcon },
  { href: "/tv", label: "tv", Icon: TvIcon },
] as const;

const BOTTOM_LINKS = [...LINKS, { href: "/search", label: "search", Icon: SearchIcon }] as const;

function useAriaCurrent() {
  const pathname = usePathname();
  return (href: string) => ((href === "/" ? pathname === "/" : pathname.startsWith(href)) ? "page" : undefined);
}

/** The two navigations have the same name: only one at a time is displayed, so assistive technologies find only one. */
export function TopNav() {
  const t = useTranslations("nav");
  const ariaCurrent = useAriaCurrent();
  const isAuthPage = useIsAuthPage();
  if (isAuthPage) return null;
  return (
    <nav aria-label={t("main")} className="hidden no-bottom-bar:block">
      <ul className="flex lg:gap-1">
        {LINKS.map(({ href, label }) => (
          // On the smallest screens the logo beside it is enough to go home.
          <li key={href} className={href === "/" ? "max-sm:hidden" : undefined}>
            <Link
              href={href}
              aria-current={ariaCurrent(href)}
              className="flex h-11 items-center rounded-md px-2.5 font-semibold whitespace-nowrap -outline-offset-3 hover:text-play aria-[current=page]:bg-card lg:px-3.5"
            >
              {t(label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Sticky and last in the page. The footer leaves room for it, so that its own colour reaches the end of the page. */
export function BottomBar() {
  const t = useTranslations("nav");
  const ariaCurrent = useAriaCurrent();
  const isAuthPage = useIsAuthPage();
  if (isAuthPage) return null;
  return (
    <nav
      aria-label={t("main")}
      className="dark sticky bottom-0 z-40 -mt-(--bottom-bar) -mr-[env(safe-area-inset-right)] -ml-[env(safe-area-inset-left)] h-(--bottom-bar) border-t-2 border-card bg-background px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] text-foreground short:pt-1 short:pb-[calc(0.25rem+env(safe-area-inset-bottom))] no-bottom-bar:hidden"
    >
      <ul className="mx-auto grid h-full max-w-xl grid-cols-4 gap-1">
        {BOTTOM_LINKS.map(({ href, label, Icon }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={ariaCurrent(href)}
              className="flex h-full flex-col items-center justify-center gap-0.5 rounded-md text-sm font-semibold whitespace-nowrap -outline-offset-3 aria-[current=page]:bg-card short:flex-row short:gap-2"
            >
              <Icon aria-hidden="true" className="size-5.5" />
              {t(label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
