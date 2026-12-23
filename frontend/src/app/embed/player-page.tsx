import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { loadPlayback } from "@/features/detail/load";
import { LoadError } from "@/features/player/load-error";
import { playableSource } from "@/features/player/playable-source";
import { PlayerNotice } from "@/features/player/player-notice";
import { VideoPlayer } from "@/features/player/video-player";
import { routing } from "@/i18n/routing";
import type { EpisodeRef } from "@/lib/api/types";
import { firstParam, positiveInt } from "@/lib/params";

type PlayerPageProps = {
  tmdbId: number;
  /** null for a movie. */
  episode: EpisodeRef | null;
  query: Record<string, string | string[] | undefined>;
};

/** Plays what the operator's manifest lists for the title, and nothing else. */
export async function PlayerPage({ tmdbId, episode, query }: PlayerPageProps) {
  const lang = firstParam(query.lang);
  const locale = hasLocale(routing.locales, lang) ? lang : routing.defaultLocale;
  const [source, { player }, t] = await Promise.all([
    loadPlayback({ mediaType: episode ? "tv" : "movie", tmdbId }, episode),
    getMessages({ locale }),
    getTranslations({ locale, namespace: "player" }),
  ]);
  const file = source && playableSource(source);

  return (
    // Named, because the page around the frame has a main part of its own.
    <main lang={locale} aria-labelledby="player" className="relative size-full">
      <h1 id="player" className="sr-only">
        {t("page")}
      </h1>
      <NextIntlClientProvider locale={locale} messages={{ player }}>
        {file ? (
          <VideoPlayer source={file} startAt={positiveInt(query.startAt) ?? 0} videoId={tmdbId} />
        ) : source ? (
          <PlayerNotice title={t("unavailableTitle")} text={t("unavailableText")} />
        ) : (
          <LoadError />
        )}
      </NextIntlClientProvider>
    </main>
  );
}
