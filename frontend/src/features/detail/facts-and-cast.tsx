import { useTranslations } from "next-intl";
import { TmdbImage } from "@/components/media/tmdb-image";
import SpotlightCard from "@/components/react-bits/spotlight-card";
import { Link } from "@/i18n/navigation";
import type { CastMember, Genre } from "@/lib/api/types";

type FactsAndCastProps = {
  people: { label: string; names: string[] };
  genres: Genre[];
  genreBasePath: "/movies" | "/tv";
  cast: CastMember[];
};

/** Mostra solo i dati presenti: una voce vuota sparisce insieme alla sua etichetta. */
export function FactsAndCast({ people, genres, genreBasePath, cast }: FactsAndCastProps) {
  const t = useTranslations("detail");
  const hasFacts = people.names.length > 0 || genres.length > 0;
  if (!hasFacts && cast.length === 0) return null;

  return (
    <div className="page-gutter grid items-start gap-8 lg:grid-cols-[20rem_1fr]">
      {hasFacts ? (
        <SpotlightCard>
          <h2 className="mb-5 font-display text-3xl leading-none font-extrabold tracking-tight">{t("facts")}</h2>
          <dl className="space-y-4">
            {people.names.length > 0 ? (
              <div>
                <dt className="text-sm text-muted-foreground">{people.label}</dt>
                <dd className="font-medium">{people.names.join(", ")}</dd>
              </div>
            ) : null}
            {genres.length > 0 ? (
              <div>
                <dt className="mb-2 text-sm text-muted-foreground">{t("genres")}</dt>
                <dd className="flex flex-wrap gap-2">
                  {genres.map((genre) => (
                    <Link
                      key={genre.id}
                      href={`${genreBasePath}?genre=${genre.id}`}
                      className="inline-flex min-h-9 items-center rounded-full border border-input px-3 text-sm font-medium transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      {genre.name}
                    </Link>
                  ))}
                </dd>
              </div>
            ) : null}
          </dl>
        </SpotlightCard>
      ) : null}
      {cast.length > 0 ? (
        <section aria-labelledby="cast-title">
          <h2 id="cast-title" className="mb-5 font-display text-3xl leading-none font-extrabold tracking-tight sm:text-4xl">
            {t("cast")}
          </h2>
          <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
            {cast.map((member, index) => (
              // La stessa persona può comparire due volte con ruoli diversi.
              <li key={`${member.name}-${index}`} className="flex items-center gap-3.5">
                <div className="relative size-16 shrink-0 overflow-hidden rounded-full bg-muted">
                  <TmdbImage path={member.profilePath} kind="profile" sizes="64px" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold">{member.name}</p>
                  {member.character ? (
                    <p className="text-sm text-muted-foreground">{t("characterAs", { character: member.character })}</p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
