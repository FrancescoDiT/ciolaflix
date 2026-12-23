import { notFound } from "next/navigation";
import { positiveInt } from "@/lib/params";
import { PlayerPage } from "../../player-page";

export default async function MoviePlayerPage({ params, searchParams }: PageProps<"/embed/movie/[id]">) {
  const tmdbId = positiveInt((await params).id);
  if (!tmdbId) notFound();
  return <PlayerPage tmdbId={tmdbId} episode={null} query={await searchParams} />;
}
