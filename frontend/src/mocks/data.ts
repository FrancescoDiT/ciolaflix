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

/** As TMDB sends them, in its own order. The site shows its own names: the ones here are not always the same. */
const GENRE_NAMES: Record<MediaType, [id: number, name: Localized][]> = {
  movie: [
    [28, { it: "Azione", en: "Action" }],
    [12, { it: "Avventura", en: "Adventure" }],
    [16, { it: "Animazione", en: "Animation" }],
    [35, { it: "Commedia", en: "Comedy" }],
    [80, { it: "Crime", en: "Crime" }],
    [99, { it: "Documentario", en: "Documentary" }],
    [18, { it: "Dramma", en: "Drama" }],
    [10751, { it: "Famiglia", en: "Family" }],
    [14, { it: "Fantasy", en: "Fantasy" }],
    [36, { it: "Storia", en: "History" }],
    [27, { it: "Horror", en: "Horror" }],
    [10402, { it: "Musica", en: "Music" }],
    [9648, { it: "Mistero", en: "Mystery" }],
    [10749, { it: "Romance", en: "Romance" }],
    [878, { it: "Fantascienza", en: "Science Fiction" }],
    [10770, { it: "televisione film", en: "TV Movie" }],
    [53, { it: "Thriller", en: "Thriller" }],
    [10752, { it: "Guerra", en: "War" }],
    [37, { it: "Western", en: "Western" }],
  ],
  tv: [
    [10759, { it: "Action & Adventure", en: "Action & Adventure" }],
    [16, { it: "Animazione", en: "Animation" }],
    [35, { it: "Commedia", en: "Comedy" }],
    [80, { it: "Crime", en: "Crime" }],
    [99, { it: "Documentario", en: "Documentary" }],
    [18, { it: "Dramma", en: "Drama" }],
    [10751, { it: "Famiglia", en: "Family" }],
    [10762, { it: "Kids", en: "Kids" }],
    [9648, { it: "Mistero", en: "Mystery" }],
    [10763, { it: "News", en: "News" }],
    [10764, { it: "Reality", en: "Reality" }],
    [10765, { it: "Sci-Fi & Fantasy", en: "Sci-Fi & Fantasy" }],
    [10766, { it: "Soap", en: "Soap" }],
    [10767, { it: "Talk", en: "Talk" }],
    [10768, { it: "War & Politics", en: "War & Politics" }],
    [37, { it: "Western", en: "Western" }],
  ],
};

const same = (value: string): Localized => ({ it: value, en: value });

const MAIN_TITLES: MockTitle[] = [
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
    posterPath: "/uOOtwVbSr4QDjAGIifLDwpb2Pdl.jpg", backdropPath: "/56v2KjBlU4XaOv9rVYEQypROD7P.jpg",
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
    posterPath: "/rtNLQ8HbPElzEfrHjrzSr07prKT.jpg", backdropPath: null,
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
  // Missing data: used to check that the interface invents nothing.
  {
    mediaType: "movie", tmdbId: 999001, title: { it: "Film senza locandina", en: "Movie without a poster" },
    overview: same(""), posterPath: null, backdropPath: null, voteAverage: 0, year: null, genreIds: [], people: [],
    runtimeMinutes: null,
  },
];

/** They fill the rows and the genres, with the longest titles among them. */
const OTHER_TITLES: [mediaType: MediaType, tmdbId: number, title: Localized, year: number, voteAverage: number, genreIds: number[], posterPath: string][] = [
  ["tv", 36189, same("Boris"), 2007, 8.6, [35], "/jPZe3X3mfQdqtWMLlTg8VYB8y5N.jpg"],
  ["movie", 545611, same("Everything Everywhere All at Once"), 2022, 7.7, [28, 12, 878, 35], "/4YF4QREw9vUjJSvzypd5uvpDxcT.jpg"],
  ["tv", 71446, { it: "La casa di carta", en: "Money Heist" }, 2017, 8.2, [80, 18, 10759], "/u1RSyTfhoKBMlVqXfoEzGldlDtL.jpg"],
  [
    "movie",
    935,
    {
      it: "Il dottor Stranamore, ovvero: come ho imparato a non preoccuparmi e ad amare la bomba",
      en: "Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb",
    },
    1964,
    8.1,
    [35, 10752],
    "/9VrxpHVS5zjcWKauMNEDyehsV9w.jpg",
  ],
  ["tv", 30984, same("Bleach"), 2004, 8.3, [10759, 16, 10765], "/e0kKmeM8R7Kersh5N2PPzIRNRhr.jpg"],
  ["movie", 194, { it: "Il favoloso mondo di Amélie", en: "Amélie" }, 2001, 7.9, [35, 10749], "/ugVnbzXJugaI83XHIvBNMsXnC35.jpg"],
  ["tv", 2316, same("The Office"), 2005, 8.6, [35], "/dg9e5fPRRId8PoBE0F6jl5y85Eu.jpg"],
  ["movie", 429, { it: "Il buono, il brutto, il cattivo", en: "The Good, the Bad and the Ugly" }, 1966, 8.5, [37], "/n9HRt5Uq6iY9u6rdaFUHCBg14sg.jpg"],
  ["movie", 129, { it: "La città incantata", en: "Spirited Away" }, 2001, 8.5, [16, 10751, 14], "/3PV6lq9BNmoyyDXr5tdNeeESEMn.jpg"],
  ["tv", 87108, same("Chernobyl"), 2019, 8.7, [18], "/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg"],
  ["movie", 10331, { it: "La notte dei morti viventi", en: "Night of the Living Dead" }, 1968, 7.6, [27], "/nD44WHJVshnksWwm92neZuFfHKT.jpg"],
  ["movie", 424694, same("Bohemian Rhapsody"), 2018, 8, [10402, 18, 36], "/guQaXtD3hyCqAkX9AdjPALlaR1A.jpg"],
  ["movie", 515042, { it: "Free Solo - Sfida estrema", en: "Free Solo" }, 2018, 7.9, [99], "/rY37zYTYwQYoKLQbgS6AaQrG3j6.jpg"],
  ["movie", 839, same("Duel"), 1971, 7.3, [10770, 28, 53, 9648], "/ifOA1C6MvpSThNKhKeMT9EQAEBJ.jpg"],
  ["tv", 1044, { it: "Pianeta Terra", en: "Planet Earth" }, 2006, 8.5, [99, 10764], "/4qRlMDPapQpuIM0GFHurlsDFL6F.jpg"],
  ["tv", 82728, same("Bluey"), 2018, 8.7, [16, 10751, 10762], "/9p4pNoGcuyCfHcGWKNrTopqMWtq.jpg"],
  ["tv", 2224, same("The Daily Show"), 1996, 6.5, [10763, 10767], "/ixcfyK7it6FjRM36Te4OdblAq4X.jpg"],
  ["tv", 1425, same("House of Cards"), 2013, 8, [18, 10768], "/mySje8BQMUL2UDjSRG9GeBEmh1F.jpg"],
  ["tv", 1406, same("Deadwood"), 2004, 8.1, [37, 10766], "/fWwxYAuqY4Na7fKI3Qq2nFWCwG8.jpg"],
];

export const TITLES: MockTitle[] = [
  ...MAIN_TITLES,
  ...OTHER_TITLES.map(([mediaType, tmdbId, title, year, voteAverage, genreIds, posterPath]) => ({
    mediaType,
    tmdbId,
    title,
    overview: { it: "Trama di esempio.", en: "Sample overview." },
    posterPath,
    backdropPath: null,
    voteAverage,
    year,
    genreIds,
    people: [],
    runtimeMinutes: mediaType === "movie" ? 118 : null,
  })),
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

/** This show has an episode that has not aired yet, the last one. */
export const UPCOMING_SHOW = 66732;

/** Of the first episodes, the same in every season. The other shows have none. */
const STILLS: Record<number, string[]> = {
  1396: ["/ydlY3iPfeOAvu8gVqrxPoMvzNCn.jpg", "/AbMoecO0ZZio0LcgeLxlzdyGs6X.jpg", "/n8Dah3Tc1vlc4i7bQ9zYPWaFO0e.jpg"],
  1399: ["/9hGF3WUkBf7cSjMg0cdMDHJkByd.jpg", "/l0GJx3IR8YasbztTJi5uK0XqkEo.jpg", "/8HjOlb4slc1xusMgOtoNpxuTgSI.jpg"],
  66732: ["/cfu5nDMCokikK3qdxR57fhqGMO9.jpg", "/8iA56ugQyHZmX81wSsNqwXjCE6F.jpg", "/z5Aw2QDOmeEPimhrw9jhCDMHJOe.jpg"],
};

/** The texts of the third episode of a season are longer than their place, and its running time is not known. */
const LONG_EPISODE = 3;
const LONG_TITLE: Localized = {
  it: "Quello che nessuno in città ha mai avuto il coraggio di raccontare agli altri",
  en: "What nobody in town has ever had the courage to tell the others",
};
const LONG_OVERVIEW: Localized = {
  it: "Una telefonata nel cuore della notte costringe tutti a tornare nel posto da cui erano partiti, e a guardare di nuovo cose che credevano di aver capito. Qualcuno sceglie di parlare, qualcuno di andarsene, e il mattino dopo nessuno è più sicuro di stare dalla parte giusta.",
  en: "A phone call in the middle of the night sends everyone back to where they started, to look again at things they thought they had understood. Some choose to speak, some to leave, and by the morning nobody is sure of being on the right side any more.",
};

export function mockEpisodes(locale: AppLocale, seasonNumber: number, tmdbId = 0): Episode[] {
  const count = SEASONS[locale].find((season) => season.seasonNumber === seasonNumber)?.episodeCount ?? 0;
  return Array.from({ length: count }, (_, index) => {
    const episodeNumber = index + 1;
    const isLong = episodeNumber === LONG_EPISODE;
    return {
      seasonNumber,
      episodeNumber,
      title: isLong ? LONG_TITLE[locale] : locale === "it" ? `Episodio ${episodeNumber}` : `Episode ${episodeNumber}`,
      overview: isLong ? LONG_OVERVIEW[locale] : locale === "it" ? "Trama di esempio dell'episodio." : "Sample episode overview.",
      stillPath: STILLS[tmdbId]?.[index] ?? null,
      runtimeMinutes: isLong ? null : 47 + index,
      airDate:
        tmdbId === UPCOMING_SHOW && seasonNumber === 2 && episodeNumber === count ? "2099-01-01" : `20${19 + seasonNumber}-03-0${episodeNumber}`,
    };
  });
}

export const CAST: CastMember[] = [
  { name: "Ada Example", character: "Protagonist", profilePath: null },
  { name: "Bruno Sample", character: "Antagonist", profilePath: null },
  { name: "Carla Test", character: null, profilePath: null },
];

export function mockGenres(locale: AppLocale, mediaType: MediaType): Genre[] {
  return GENRE_NAMES[mediaType].map(([id, name]) => ({ id, name: name[locale] }));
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

export const mockUserId = (number: number) => `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;

/** Sample users for the administrators' list, most recent first. */
export const MOCK_USERS: AdminUser[] = Array.from({ length: 43 }, (_, index) => ({
  id: mockUserId(1000 - index),
  email: `user${43 - index}@example.com`,
  firstName: ["Ada", "Bruno", "Carla", "Dario"][index % 4] ?? "Ada",
  lastName: `Example ${43 - index}`,
  preferredLocale: index % 3 === 0 ? "en" : "it",
  role: "user",
  createdAt: new Date(Date.UTC(2026, 10, 30) - index * 86_400_000).toISOString(),
}));
