package xyz.fdt.ciolaflix.support;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.getRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathEqualTo;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.client.ResponseDefinitionBuilder;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;

/** Simulated TMDB. Anything not prepared answers 404, like a title that does not exist. */
public final class TmdbStub {

    private static final WireMockServer SERVER = new WireMockServer(WireMockConfiguration.options().dynamicPort());

    static {
        SERVER.start();
    }

    private TmdbStub() {
    }

    static String url() {
        return SERVER.baseUrl();
    }

    static void reset() {
        SERVER.resetAll();
    }

    public static void json(String path, String language, String body) {
        respond(path, language, okJson(body));
    }

    public static void respond(String path, String language, ResponseDefinitionBuilder response) {
        SERVER.stubFor(get(urlPathEqualTo(path)).withQueryParam("language", equalTo(language))
                .withHeader("Authorization", equalTo("Bearer test-token")).willReturn(response));
    }

    /** A minimal title in both languages. */
    public static void title(String type, long id, String name) {
        String field = type.equals("movie") ? "title" : "name";
        for (String language : new String[] {"it-IT", "en-US"}) {
            json("/" + type + "/" + id, language, """
                    {"id":%d,"%s":"%s","overview":"plot","vote_average":7.5,"genres":[]}""".formatted(id, field, name));
        }
    }

    /** A season in both languages, one air date per episode; an empty date is one TMDB does not know. */
    public static void season(long showId, int season, int firstEpisode, String... airDates) {
        StringBuilder episodes = new StringBuilder();
        for (int i = 0; i < airDates.length; i++) {
            episodes.append(i == 0 ? "" : ",").append("""
                    {"season_number":%d,"episode_number":%d,"name":"Episode","air_date":"%s"}"""
                    .formatted(season, firstEpisode + i, airDates[i]));
        }
        for (String language : new String[] {"it-IT", "en-US"}) {
            json("/tv/" + showId + "/season/" + season, language, """
                    {"season_number":%d,"name":"Season","episodes":[%s]}""".formatted(season, episodes));
        }
    }

    /** A show in both languages. {@code details} are more JSON fields, such as its seasons. */
    public static void show(long id, String name, String details) {
        for (String language : new String[] {"it-IT", "en-US"}) {
            json("/tv/" + id, language, """
                    {"id":%d,"name":"%s","overview":"plot","vote_average":7.5,"genres":[],%s}"""
                    .formatted(id, name, details));
        }
    }

    public static void down() {
        SERVER.resetAll();
        SERVER.stubFor(com.github.tomakehurst.wiremock.client.WireMock.any(
                com.github.tomakehurst.wiremock.client.WireMock.anyUrl()).willReturn(aResponse().withStatus(503)));
    }

    public static int requests(String path) {
        return SERVER.countRequestsMatching(getRequestedFor(urlPathEqualTo(path)).build()).getCount();
    }

    public static int requests() {
        return SERVER.getAllServeEvents().size();
    }

    public static String query(String path, String name) {
        return SERVER.findAll(getRequestedFor(urlPathEqualTo(path))).getFirst().queryParameter(name).firstValue();
    }
}
