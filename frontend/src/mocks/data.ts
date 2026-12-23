import type { AdminUser, AppLocale, CastMember, Episode, Genre, MediaSummary, MediaType, SeasonSummary } from "@/lib/api/types";

type Localized = Record<AppLocale, string>;

export type MockTitle = {
  mediaType: MediaType;
  tmdbId: number;
  title: Localized;
  overview: Localized;
  posterPath: string | null;
  backdropPath: string | null;
  voteAverage: number;
  year: number | null;
  genreIds: number[];
  people: string[];
  runtimeMinutes: number | null;
};

const GENRE_NAMES: Record<MediaType, Record<number, Localized>> = {
  movie: {
    28: { it: "Azione", en: "Action" },
    12: { it: "Avventura", en: "Adventure" },
    80: { it: "Crime", en: "Crime" },
    18: { it: "Dramma", en: "Drama" },
    14: { it: "Fantasy", en: "Fantasy" },
    878: { it: "Fantascienza", en: "Science Fiction" },
    53: { it: "Thriller", en: "Thriller" },
  },
  tv: {
    10765: { it: "Sci-Fi e Fantasy", en: "Sci-Fi & Fantasy" },
    18: { it: "Dramma", en: "Drama" },
    9648: { it: "Mistero", en: "Mystery" },
    80: { it: "Crime", en: "Crime" },
  },
};

const same = (value: string): Localized => ({ it: value, en: value });

export const TITLES: MockTitle[] = [
  {
    mediaType: "movie", tmdbId: 157336, title: same("Interstellar"),
    overview: {
      it: "Con la Terra ormai inospitale, un ex pilota attraversa un varco nello spazio in cerca di un nuovo mondo per l'umanità.",
      en: "With Earth turning inhospitable, a former pilot travels through a rift in space to find humanity a new world.",
    },
    posterPath: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg", backdropPath: "/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
    voteAverage: 8.5, year: 2014, genreIds: [12, 18, 878], people: ["Christopher Nolan"], runtimeMinutes: 169,
  },
  {
    mediaType: "tv", tmdbId: 1399, title: { it: "Il Trono di Spade", en: "Game of Thrones" },
    overview: {
      it: "Casate rivali si contendono un regno mentre una minaccia dimenticata si risveglia oltre il confine settentrionale.",
      en: "Rival houses fight over a realm while a forgotten threat stirs beyond its northern border.",
    },
    posterPath: "/1XS1oqL89opfnbLl8WnZY1O1uJx.jpg", backdropPath: "/suopoADq0k8YZr4dQXcU6pToj6s.jpg",
    voteAverage: 8.5, year: 2011, genreIds: [10765, 18], people: ["David Benioff", "D. B. Weiss"], runtimeMinutes: null,
  },
  {
    mediaType: "movie", tmdbId: 27205, title: same("Inception"),
    overview: {
      it: "Un ladro capace di entrare nei sogni riceve l'incarico opposto al solito: lasciare un'idea invece di rubarla.",
      en: "A thief who can enter dreams is hired to do the reverse of his usual job: plant an idea instead of stealing one.",
    },
    posterPath: "/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg", backdropPath: "/s3TBrRGB1iav7gFOCNx3H31MoES.jpg",
    voteAverage: 8.4, year: 2010, genreIds: [28, 878, 12], people: ["Christopher Nolan"], runtimeMinutes: 148,
  },
  {
    mediaType: "tv", tmdbId: 66732, title: same("Stranger Things"),
    overview: {
      it: "In una cittadina degli anni Ottanta la scomparsa di un ragazzo porta alla luce esperimenti segreti e un mondo parallelo.",
      en: "In a small Eighties town, a boy's disappearance exposes secret experiments and a parallel world.",
    },
    posterPath: "/49WJfeN0moxb9IPfGn8AIqMGskD.jpg", backdropPath: "/56v2KjBlU4XaOv9rVYEQypROD7P.jpg",
    voteAverage: 8.6, year: 2016, genreIds: [10765, 9648, 18], people: ["Matt Duffer", "Ross Duffer"], runtimeMinutes: null,
  },
  {
    mediaType: "movie", tmdbId: 603, title: same("Matrix"),
    overview: {
      it: "Un programmatore scopre che la realtà in cui vive è una simulazione e deve scegliere se svegliarsi.",
      en: "A programmer learns that the reality he lives in is a simulation and must choose whether to wake up.",
    },
    posterPath: "/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg", backdropPath: "/fNG7i7RqMErkcqhohV2a6cV1Ehy.jpg",
    voteAverage: 8.2, year: 1999, genreIds: [28, 878], people: ["Lana Wachowski", "Lilly Wachowski"], runtimeMinutes: 136,
  },
  {
    mediaType: "tv", tmdbId: 1396, title: same("Breaking Bad"),
    overview: {
      it: "Un professore di chimica con poco da perdere mette il suo talento al servizio di un'attività molto meno rispettabile.",
      en: "A chemistry teacher with little to lose puts his talent to work in a far less respectable trade.",
    },
    posterPath: "/ztkUQFLlC19CCMYHW9o1zWhJRNq.jpg", backdropPath: "/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg",
    voteAverage: 8.9, year: 2008, genreIds: [18, 80], people: ["Vince Gilligan"], runtimeMinutes: null,
  },
  {
    mediaType: "movie", tmdbId: 155, title: { it: "Il cavaliere oscuro", en: "The Dark Knight" },
    overview: {
      it: "Un criminale senza regole trascina la città nel caos e costringe il suo difensore a chiedersi fin dove può spingersi.",
      en: "A criminal with no rules drags the city into chaos and forces its defender to ask how far he can go.",
    },
    posterPath: "/qJ2tW6WMUDux911r6m7haRef0WH.jpg", backdropPath: "/nMKdUUepR0i5zn0y1T4CsSB5chy.jpg",
    voteAverage: 8.5, year: 2008, genreIds: [28, 80, 18, 53], people: ["Christopher Nolan"], runtimeMinutes: 152,
  },
  {
    mediaType: "movie", tmdbId: 438631, title: same("Dune"),
    overview: {
      it: "L'erede di una casata nobile arriva sul pianeta più conteso della galassia e scopre un destino che non ha scelto.",
      en: "The heir of a noble house reaches the most contested planet in the galaxy and finds a destiny he did not choose.",
    },
    posterPath: "/d5NXSklXo0qyIYkgV94XAgMIckC.jpg", backdropPath: "/jYEW5xZkZk2WTrdbMGAPFuBqbDc.jpg",
    voteAverage: 7.8, year: 2021, genreIds: [878, 12], people: ["Denis Villeneuve"], runtimeMinutes: 155,
  },
  {
    mediaType: "movie", tmdbId: 550, title: same("Fight Club"),
    overview: {
      it: "Un impiegato insonne e un venditore di sapone fondano un club clandestino che sfugge presto di mano.",
      en: "A sleepless office worker and a soap salesman start an underground club that soon gets out of hand.",
    },
    posterPath: "/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg", backdropPath: null,
    voteAverage: 8.4, year: 1999, genreIds: [18, 53], people: ["David Fincher"], runtimeMinutes: 139,
  },
  {
    mediaType: "movie", tmdbId: 120,
    title: { it: "Il Signore degli Anelli - La Compagnia dell'Anello", en: "The Lord of the Rings: The Fellowship of the Ring" },
    overview: {
      it: "Un giovane hobbit eredita un anello pericoloso e parte con otto compagni per distruggerlo.",
      en: "A young hobbit inherits a dangerous ring and sets out with eight companions to destroy it.",
    },
    posterPath: "/6oom5QYQ2yQTMJIbnvbkBL9cHo6.jpg", backdropPath: null,
    voteAverage: 8.4, year: 2001, genreIds: [12, 14, 28], people: ["Peter Jackson"], runtimeMinutes: 179,
  },
  {
    mediaType: "movie", tmdbId: 475557, title: same("Joker"),
    overview: {
      it: "Un comico fallito e isolato scivola lentamente nella violenza in una città che non lo vede.",
      en: "A failed, isolated comedian slowly slides into violence in a city that does not see him.",
    },
    posterPath: "/udDclJoHjfjb8Ekgsd4FDteOkCU.jpg", backdropPath: null,
    voteAverage: 8.1, year: 2019, genreIds: [80, 53, 18], people: ["Todd Phillips"], runtimeMinutes: 122,
  },
  // Dati mancanti: servono a verificare che l'interfaccia non inventi nulla.
  {
    mediaType: "movie", tmdbId: 999001, title: { it: "Film senza locandina", en: "Movie without a poster" },
    overview: same(""), posterPath: null, backdropPath: null, voteAverage: 0, year: null, genreIds: [], people: [],
    runtimeMinutes: null,
  },
];

export const SEASONS: Record<AppLocale, SeasonSummary[]> = {
  it: [
    { seasonNumber: 0, name: "Speciali", episodeCount: 1 },
    { seasonNumber: 1, name: "Stagione 1", episodeCount: 3 },
    { seasonNumber: 2, name: "Stagione 2", episodeCount: 2 },
  ],
  en: [
    { seasonNumber: 0, name: "Specials", episodeCount: 1 },
    { seasonNumber: 1, name: "Season 1", episodeCount: 3 },
    { seasonNumber: 2, name: "Season 2", episodeCount: 2 },
  ],
};

export function mockEpisodes(locale: AppLocale, seasonNumber: number): Episode[] {
  const count = SEASONS[locale].find((season) => season.seasonNumber === seasonNumber)?.episodeCount ?? 0;
  return Array.from({ length: count }, (_, index) => ({
    seasonNumber,
    episodeNumber: index + 1,
    title: locale === "it" ? `Episodio ${index + 1}` : `Episode ${index + 1}`,
    overview: locale === "it" ? "Trama di esempio dell'episodio." : "Sample episode overview.",
    stillPath: null,
    runtimeMinutes: index === 2 ? null : 47 + index,
  }));
}

export const CAST: CastMember[] = [
  { name: "Ada Esempio", character: "Protagonista", profilePath: null },
  { name: "Bruno Prova", character: "Antagonista", profilePath: null },
  { name: "Carla Test", character: null, profilePath: null },
];

export function mockGenres(locale: AppLocale, mediaType: MediaType): Genre[] {
  return Object.entries(GENRE_NAMES[mediaType]).map(([id, name]) => ({ id: Number(id), name: name[locale] }));
}

export function toSummary(entry: MockTitle, locale: AppLocale): MediaSummary {
  return {
    mediaType: entry.mediaType,
    tmdbId: entry.tmdbId,
    title: entry.title[locale],
    overview: entry.overview[locale],
    posterPath: entry.posterPath,
    backdropPath: entry.backdropPath,
    voteAverage: entry.voteAverage,
    year: entry.year,
    genreIds: entry.genreIds,
  };
}

export function findTitle(mediaType: string, tmdbId: number): MockTitle | undefined {
  return TITLES.find((entry) => entry.mediaType === mediaType && entry.tmdbId === tmdbId);
}

/** Utenti di esempio per l'elenco degli amministratori, dal più recente. */
export const MOCK_USERS: AdminUser[] = Array.from({ length: 43 }, (_, index) => ({
  id: 1000 - index,
  email: `utente${43 - index}@example.com`,
  firstName: ["Ada", "Bruno", "Carla", "Dario"][index % 4] ?? "Ada",
  lastName: `Esempio ${43 - index}`,
  preferredLocale: index % 3 === 0 ? "en" : "it",
  role: "user",
  createdAt: new Date(Date.UTC(2026, 10, 30) - index * 86_400_000).toISOString(),
}));
