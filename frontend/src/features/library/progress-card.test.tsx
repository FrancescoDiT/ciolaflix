import { expect, it } from "vitest";
import type { ProgressItem } from "@/lib/api/types";
import { mockApi } from "@/test/api";
import { renderApp } from "@/test/render";
import { ProgressCard } from "./progress-card";

const itemWith = (images: Pick<ProgressItem["media"], "backdropPath" | "posterPath">): ProgressItem => ({
  media: { mediaType: "movie", tmdbId: 603, title: "Matrix", overview: "", voteAverage: 8.2, year: 1999, genreIds: [], ...images },
  progress: {
    mediaType: "movie", tmdbId: 603, seasonNumber: null, episodeNumber: null, positionSeconds: 600, durationSeconds: 8000,
    status: "watching", updatedAt: "2026-12-20T20:00:00Z",
  },
});

it.each([
  ["the backdrop", { backdropPath: "/wide.jpg", posterPath: "/tall.jpg" }, "wide.jpg"],
  ["without it the poster", { backdropPath: null, posterPath: "/tall.jpg" }, "tall.jpg"],
])("a title to resume shows %s", (_, images, file) => {
  mockApi();
  const { container } = renderApp(<ProgressCard item={itemWith(images)} />);
  expect(container.querySelector("img")?.getAttribute("src")).toContain(file);
});
