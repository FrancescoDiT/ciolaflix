"use client";

import { cn } from "cn";
import { MenuIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Link, usePathname } from "@/i18n/navigation";
import { AccountMenu } from "./account-menu";
import { LocaleSwitch } from "./locale-switch";
import { Logo } from "./logo";
import { SearchField } from "./search-field";
import { ThemeToggle } from "./theme-toggle";

const LINKS = [
  { href: "/", label: "home" },
  { href: "/movies", label: "movies" },
  { href: "/tv", label: "tv" },
] as const;

function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 16);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return scrolled;
}

export function Navbar() {
  const t = useTranslations("nav");
  const tCommon = useTranslations("common");
  const pathname = usePathname();
  const scrolled = useScrolled();
  // Il menu è aperto solo sulla pagina in cui è stato aperto: qualsiasi navigazione lo chiude.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const setMenuOpen = (open: boolean) => setMenuPath(open ? pathname : null);
  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const links = (className: string, onNavigate?: () => void) =>
    LINKS.map(({ href, label }) => (
      <li key={href}>
        <Link
          href={href}
          onClick={onNavigate}
          aria-current={isCurrent(href) ? "page" : undefined}
          className={cn(
            "rounded-md font-medium text-foreground/85 underline-offset-8 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-[current=page]:text-foreground aria-[current=page]:underline aria-[current=page]:decoration-purple-400 aria-[current=page]:decoration-2",
            className,
          )}
        >
          {t(label)}
        </Link>
      </li>
    ));

  return (
    <header
      data-scrolled={scrolled}
      // In cima è trasparente solo nel tema scuro: su un'immagine scura il testo del tema chiaro non si leggerebbe.
      className="glass fixed inset-x-0 top-0 z-40 border-b transition-colors duration-300 dark:data-[scrolled=false]:border-transparent dark:data-[scrolled=false]:bg-transparent dark:data-[scrolled=false]:bg-linear-to-b dark:data-[scrolled=false]:from-background/85 dark:data-[scrolled=false]:to-transparent dark:data-[scrolled=false]:backdrop-filter-none"
    >
      <nav aria-label={t("main")} className="page-gutter flex h-16 items-center gap-3 lg:gap-6">
        <Link href="/" className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
          <Logo />
        </Link>
        <ul className="hidden items-center gap-1 lg:flex">{links("px-3 py-2 whitespace-nowrap")}</ul>
        <SearchField shortcut className="ml-auto hidden w-full max-w-xs lg:block" />
        <LocaleSwitch className="ml-auto lg:ml-0" />
        <div className="hidden items-center gap-2 lg:flex">
          <ThemeToggle />
          <AccountMenu />
        </div>
        <Sheet open={menuPath === pathname} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t("openMenu")} className="lg:hidden">
              <MenuIcon aria-hidden="true" className="size-6" />
            </Button>
          </SheetTrigger>
          <SheetContent closeLabel={tCommon("close")} className="w-[min(22rem,88vw)] gap-6 overflow-y-auto p-6">
            <SheetTitle className="font-display text-3xl leading-none font-extrabold">{t("menu")}</SheetTitle>
            <SheetDescription className="sr-only">{t("main")}</SheetDescription>
            <SearchField onSubmitted={() => setMenuOpen(false)} />
            <ul className="space-y-1">{links("block py-3 text-xl", () => setMenuOpen(false))}</ul>
            <div className="mt-auto flex items-center justify-between border-t pt-4">
              <ThemeToggle />
              <AccountMenu />
            </div>
          </SheetContent>
        </Sheet>
      </nav>
    </header>
  );
}
