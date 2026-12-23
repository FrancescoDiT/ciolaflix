package xyz.fdt.ciolaflix.catalog;

import java.util.List;
import java.util.stream.Stream;
import xyz.fdt.ciolaflix.api.model.CastMember;
import xyz.fdt.ciolaflix.api.model.Episode;
import xyz.fdt.ciolaflix.api.model.Genre;
import xyz.fdt.ciolaflix.api.model.MediaPage;
import xyz.fdt.ciolaflix.api.model.MediaSummary;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.api.model.MovieDetail;
import xyz.fdt.ciolaflix.api.model.SeasonDetail;
import xyz.fdt.ciolaflix.api.model.SeasonSummary;
import xyz.fdt.ciolaflix.api.model.TvShowDetail;

final class TmdbMapper {

    /** TMDB rejects later pages, even when it declares more of them. */
    private static final int MAX_PAGES = 500;

    private TmdbMapper() {
    }

    /** With a null {@code type} the type comes from each result, and people are discarded. */
    static MediaPage page(Tmdb.Page page, MediaType type) {
        return new MediaPage(summaries(page, type), page.page(), Math.min(page.totalPages(), MAX_PAGES),
                page.totalResults());
    }

    static MediaSummary summary(Tmdb.Title title, MediaType type, String overview) {
        boolean movie = type == MediaType.MOVIE;
        return new MediaSummary(type, title.id(),
                firstText(movie ? title.title() : title.name(), movie ? title.originalTitle() : title.originalName()),
                firstText(overview), blankToNull(title.posterPath()), blankToNull(title.backdropPath()),
                title.voteAverage() == null ? 0 : title.voteAverage(),
                year(movie ? title.releaseDate() : title.firstAirDate()), title.genreIds());
    }

    static MovieDetail movie(Tmdb.Title title, String overview) {
        return new MovieDetail(summary(title, MediaType.MOVIE, overview), genres(title.genres()),
                positiveOrNull(title.runtime()),
                title.credits() == null ? List.of()
                        : title.credits().crew().stream().map(Tmdb.Crew::name).distinct().toList(),
                cast(title), similar(title, MediaType.MOVIE));
    }

    static TvShowDetail show(Tmdb.Title title, String overview) {
        return new TvShowDetail(summary(title, MediaType.TV, overview), genres(title.genres()),
                title.createdBy().stream().map(Tmdb.Named::name).toList(), cast(title),
                title.seasons().stream()
                        .map(season -> new SeasonSummary(season.seasonNumber(), firstText(season.name()),
                                season.episodeCount()))
                        .toList(),
                similar(title, MediaType.TV), title.numberOfSeasons(), title.numberOfEpisodes());
    }

    static SeasonDetail season(Tmdb.Season season) {
        return new SeasonDetail(season.seasonNumber(), firstText(season.name()), season.episodes().stream()
                .map(episode -> new Episode(episode.seasonNumber(), episode.episodeNumber(), firstText(episode.name()),
                        firstText(episode.overview()), blankToNull(episode.stillPath()),
                        positiveOrNull(episode.runtime()), Tmdb.date(episode.airDate())))
                .toList());
    }

    static List<Genre> genres(List<Tmdb.Named> genres) {
        return genres.stream().map(genre -> new Genre(genre.id(), firstText(genre.name()))).toList();
    }

    private static List<MediaSummary> summaries(Tmdb.Page page, MediaType type) {
        return page.results().stream().flatMap(title -> {
            MediaType actual = type != null ? type : typeOf(title);
            return actual == null ? Stream.empty() : Stream.of(summary(title, actual, title.overview()));
        }).toList();
    }

    private static MediaType typeOf(Tmdb.Title title) {
        return switch (title.mediaType()) {
            case "movie" -> MediaType.MOVIE;
            case "tv" -> MediaType.TV;
            case null, default -> null;
        };
    }

    private static List<CastMember> cast(Tmdb.Title title) {
        return title.credits() == null ? List.of() : title.credits().cast().stream()
                .map(member -> new CastMember(firstText(member.name()), blankToNull(member.character()),
                        blankToNull(member.profilePath())))
                .toList();
    }

    private static List<MediaSummary> similar(Tmdb.Title title, MediaType type) {
        return title.similar() == null ? List.of() : summaries(title.similar(), type);
    }

    private static Integer year(String date) {
        return date != null && date.matches("\\d{4}-.*") ? Integer.valueOf(date.substring(0, 4)) : null;
    }

    /** TMDB uses 0 for unknown durations. */
    private static Integer positiveOrNull(Integer value) {
        return value == null || value <= 0 ? null : value;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    private static String firstText(String... candidates) {
        for (String candidate : candidates) {
            if (candidate != null && !candidate.isBlank()) {
                return candidate;
            }
        }
        return "";
    }
}
