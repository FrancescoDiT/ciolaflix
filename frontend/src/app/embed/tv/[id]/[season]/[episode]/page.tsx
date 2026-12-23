import { notFound } from "next/navigation";
import { nonNegativeInt, positiveInt } from "@/lib/params";
import { PlayerPage } from "../../../../player-page";

type Props = PageProps<"/embed/tv/[id]/[season]/[episode]">;

export default async function EpisodePlayerPage({ params, searchParams }: Props) {
  const { id, season, episode } = await params;
  const tmdbId = positiveInt(id);
  const seasonNumber = nonNegativeInt(season);
  const episodeNumber = positiveInt(episode);
  if (!tmdbId || seasonNumber === undefined || !episodeNumber) notFound();
  return <PlayerPage tmdbId={tmdbId} episode={{ seasonNumber, episodeNumber }} query={await searchParams} />;
}
