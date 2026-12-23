package xyz.fdt.ciolaflix.catalog;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;

/** Only the parts of the TMDB responses that are needed. Missing lists become empty. */
final class Tmdb {

    private Tmdb() {
    }

    record Page(int page, List<Title> results, @JsonProperty("total_pages") int totalPages,
            @JsonProperty("total_results") int totalResults) {

        Page {
            results = orEmpty(results);
        }
    }

    /** Movie or TV show, in lists and in the detail alike: fields that do not apply are null. */
    record Title(long id, String title, String name, @JsonProperty("original_title") String originalTitle,
            @JsonProperty("original_name") String originalName, String overview,
            @JsonProperty("poster_path") String posterPath, @JsonProperty("backdrop_path") String backdropPath,
            @JsonProperty("vote_average") Double voteAverage, @JsonProperty("release_date") String releaseDate,
            @JsonProperty("first_air_date") String firstAirDate, @JsonProperty("genre_ids") List<Integer> genreIds,
            @JsonProperty("media_type") String mediaType, List<Named> genres, Integer runtime, Credits credits,
            @JsonProperty("created_by") List<Named> createdBy, List<Season> seasons,
            @JsonProperty("number_of_seasons") Integer numberOfSeasons,
            @JsonProperty("number_of_episodes") Integer numberOfEpisodes,
            @JsonProperty("last_episode_to_air") Episode lastEpisodeToAir, Page similar) {

        Title {
            genres = orEmpty(genres);
            createdBy = orEmpty(createdBy);
            seasons = orEmpty(seasons);
            genreIds = genreIds == null ? genres.stream().map(Named::id).toList() : genreIds;
        }
    }

    record Named(int id, String name) {
    }

    record Genres(List<Named> genres) {

        Genres {
            genres = orEmpty(genres);
        }
    }

    /** Reduced at once to what is shown, because they stay in the cache for hours. */
    record Credits(List<Cast> cast, List<Crew> crew) {

        Credits {
            cast = orEmpty(cast).stream().limit(20).toList();
            crew = orEmpty(crew).stream().filter(member -> "Director".equals(member.job())).toList();
        }
    }

    record Cast(String name, String character, @JsonProperty("profile_path") String profilePath) {
    }

    record Crew(String name, String job) {
    }

    record Season(@JsonProperty("season_number") int seasonNumber, String name,
            @JsonProperty("episode_count") Integer episodeCount, List<Episode> episodes) {

        Season {
            episodes = orEmpty(episodes);
            episodeCount = episodeCount == null ? episodes.size() : episodeCount;
        }
    }

    record Episode(@JsonProperty("season_number") int seasonNumber, @JsonProperty("episode_number") int episodeNumber,
            String name, String overview, @JsonProperty("still_path") String stillPath, Integer runtime,
            @JsonProperty("air_date") String airDate) {

        EpisodeNumber number() {
            return new EpisodeNumber(seasonNumber, episodeNumber);
        }

        /** An unknown date means not yet. */
        boolean airedBy(LocalDate day) {
            LocalDate date = date(airDate);
            return date != null && !date.isAfter(day);
        }
    }

    /** TMDB leaves unknown dates empty. */
    static LocalDate date(String value) {
        try {
            return value == null ? null : LocalDate.parse(value);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    private static <T> List<T> orEmpty(List<T> list) {
        return list == null ? List.of() : list;
    }
}
