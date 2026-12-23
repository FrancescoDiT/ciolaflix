// Simulated TMDB: same format as the real responses, few titles, no images to download.
import { createServer } from "node:http";

const text = (it, en) => ({ it, en });
const TITLES = [
  { type: "movie", id: 603, name: text("Matrix", "The Matrix"), plot: text("Un hacker scopre la verità.", "A hacker learns the truth."), date: "1999-03-31" },
  { type: "movie", id: 155, name: text("Il cavaliere oscuro", "The Dark Knight"), plot: text("", "Batman faces the Joker."), date: "2008-07-16" },
  // Same number as The Matrix: TMDB numbers movies and TV shows separately
  { type: "tv", id: 603, name: text("Serie seicentotre", "Show six-oh-three"), plot: text("Una serie.", "A show."), date: "2001-01-01" },
  { type: "tv", id: 1396, name: text("Breaking Bad", "Breaking Bad"), plot: text("Un professore di chimica.", "A chemistry teacher."), date: "2008-01-20" },
];
const GENRES = [{ id: 28, name: text("Azione", "Action") }];
const PERSON = { id: 6384, media_type: "person", name: "Keanu Reeves" };

function summary(title, language) {
  const movie = title.type === "movie";
  return {
    id: title.id,
    media_type: title.type,
    [movie ? "title" : "name"]: title.name[language],
    [movie ? "release_date" : "first_air_date"]: title.date,
    overview: title.plot[language],
    poster_path: null,
    backdrop_path: null,
    vote_average: 8.2,
    genre_ids: [28],
  };
}

const page = (results) => ({ page: 1, results, total_pages: 1, total_results: results.length });

function detail(title, language) {
  const { genre_ids, media_type, ...rest } = summary(title, language);
  return {
    ...rest,
    genres: GENRES.map((genre) => ({ id: genre.id, name: genre.name[language] })),
    runtime: title.type === "movie" ? 136 : undefined,
    created_by: [],
    seasons: title.type === "tv" ? [{ season_number: 1, name: "1", episode_count: 2 }] : undefined,
    number_of_seasons: title.type === "tv" ? 1 : undefined,
    number_of_episodes: title.type === "tv" ? 2 : undefined,
    last_episode_to_air: title.type === "tv" ? { season_number: 1, episode_number: 2 } : undefined,
    credits: { cast: [{ name: "Performer", character: "Role", profile_path: null }], crew: [] },
    similar: page([]),
  };
}

function respond(path, query) {
  const language = query.get("language") === "en-US" ? "en" : "it";
  const list = (titles) => page(titles.map((title) => summary(title, language)));
  const [, first, second, third, fourth] = path.split("/");
  const ofType = (type) => TITLES.filter((title) => title.type === type);

  if (first === "trending") return list(second === "all" ? TITLES : ofType(second));
  if (first === "discover") return list(ofType(second));
  if (first === "genre") return { genres: GENRES.map((genre) => ({ id: genre.id, name: genre.name[language] })) };
  if (first === "search") {
    const q = query.get("query").toLowerCase();
    const found = list(TITLES.filter((title) => title.name[language].toLowerCase().includes(q)));
    return { ...found, results: [PERSON, ...found.results], total_results: found.total_results + 1 };
  }
  if (/^[a-z_]+$/.test(second ?? "")) return list(ofType(first));
  const title = TITLES.find((candidate) => candidate.type === first && candidate.id === Number(second));
  if (!title) return null;
  if (third !== "season") return detail(title, language);
  if (fourth !== "1") return null;
  return {
    season_number: 1,
    name: language === "it" ? "Stagione 1" : "Season 1",
    episodes: [1, 2].map((number) => ({
      season_number: 1,
      episode_number: number,
      name: language === "it" ? `Episodio ${number}` : `Episode ${number}`,
      overview: "",
      still_path: null,
      runtime: 45,
      air_date: title.date,
    })),
  };
}

createServer((request, response) => {
  const url = new URL(request.url, "http://tmdb");
  const send = (status, body) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
  };
  if (url.pathname === "/health") return send(200, {});
  if (!request.headers.authorization?.startsWith("Bearer ")) return send(401, {});
  const body = respond(url.pathname, url.searchParams);
  return body ? send(200, body) : send(404, {});
}).listen(4000);

process.on("SIGTERM", () => process.exit(0));
