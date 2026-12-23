import Image from "next/image";
import { useTranslations } from "next-intl";

const LOGO_SIZE = { width: 123, height: 16 };

/**
 * Logo and notice required by the TMDB terms of use. The notice may not be changed; the logo may be black or white, with the same
 * shape and proportions. Of the two, the browser loads only the one that suits the theme.
 */
export function TmdbCredits() {
  const t = useTranslations("footer");
  return (
    <div className="page-gutter mt-12">
      <div className="flex flex-wrap items-center gap-x-5 border-t-2 border-card pt-3 text-[0.95rem] text-muted-foreground">
        <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer" className="flex min-h-11 items-center">
          <Image src="/tmdb-black.svg" alt={t("tmdbLogo")} {...LOGO_SIZE} unoptimized className="dark:hidden" />
          <Image src="/tmdb-white.svg" alt={t("tmdbLogo")} {...LOGO_SIZE} unoptimized className="hidden dark:block" />
        </a>
        <p lang="en">{t("tmdb")}</p>
      </div>
    </div>
  );
}
