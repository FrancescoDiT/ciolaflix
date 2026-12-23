import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Logo } from "./logo";

export function Footer() {
  const t = useTranslations("footer");
  const tNav = useTranslations("nav");
  return (
    <footer className="page-gutter mt-20 border-t py-10">
      <div className="flex flex-wrap items-start justify-between gap-8">
        <div className="space-y-4">
          <Logo className="text-2xl" />
          <nav aria-label={t("sections")}>
            <ul className="flex flex-wrap gap-x-5 text-sm">
              {(["movies", "tv"] as const).map((section) => (
                <li key={section}>
                  <Link href={`/${section}`} className="inline-block py-2 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                    {tNav(section)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="max-w-sm space-y-3">
          <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer" className="inline-block py-2">
            <Image src="/tmdb.svg" alt={t("tmdbLogo")} width={154} height={20} unoptimized />
          </a>
          <p className="text-sm text-muted-foreground">{t("tmdb")}</p>
        </div>
      </div>
    </footer>
  );
}
