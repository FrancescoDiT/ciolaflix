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

/** TMDB simulato. Ciò che non è stato preparato risponde 404, come un titolo inesistente. */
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

    /** Un titolo minimo in entrambe le lingue. */
    public static void title(String type, long id, String name) {
        String field = type.equals("movie") ? "title" : "name";
        for (String language : new String[] {"it-IT", "en-US"}) {
            json("/" + type + "/" + id, language, """
                    {"id":%d,"%s":"%s","overview":"plot","vote_average":7.5,"genres":[]}""".formatted(id, field, name));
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
