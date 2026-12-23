import { cn } from "cn";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Genre } from "@/lib/api/types";

export function GenreFilter({ genres, basePath, selected }: { genres: Genre[]; basePath: string; selected?: number }) {
  const t = useTranslations("catalog");
  const chip = (href: string, name: string, isCurrent: boolean) => (
    <li key={href}>
      <Link
        href={href}
        aria-current={isCurrent ? "page" : undefined}
        className={cn(
          "inline-flex min-h-10 items-center rounded-full border border-input px-4 text-sm font-medium transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          isCurrent && "border-transparent bg-foreground text-background hover:bg-foreground",
        )}
      >
        {name}
      </Link>
    </li>
  );
  return (
    <nav aria-label={t("genres")} className="mt-7">
      <ul className="flex flex-wrap gap-2">
        {chip(basePath, t("allGenres"), selected === undefined)}
        {genres.map((genre) => chip(`${basePath}?genre=${genre.id}`, genre.name, genre.id === selected))}
      </ul>
    </nav>
  );
}
