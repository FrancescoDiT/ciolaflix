package xyz.fdt.ciolaflix.catalog;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.shared.ApiException;

@Component
class TmdbClient {

    private final RestClient http;
    private final TmdbCache cache;
    private final Semaphore permits;

    TmdbClient(RestClient.Builder builder, TmdbCache cache, TmdbProperties properties) {
        JdkClientHttpRequestFactory requests = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(properties.connectTimeout()).build());
        requests.setReadTimeout(properties.readTimeout());
        this.http = builder.baseUrl(properties.apiUrl()).requestFactory(requests)
                .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + properties.apiToken())
                .defaultHeader(HttpHeaders.ACCEPT, "application/json")
                .build();
        this.cache = cache;
        this.permits = new Semaphore(properties.maxConcurrency());
    }

    /** Empty if TMDB does not know the resource. Any other problem becomes UPSTREAM_UNAVAILABLE. */
    <T> Optional<T> get(String path, Locale locale, Map<String, String> params, Class<T> type, Duration ttl) {
        Map<String, String> query = new TreeMap<>(params);
        query.put("language", locale == Locale.EN ? "en-US" : "it-IT");
        return cache.get(new TmdbCache.Key(path, query), ttl, () -> fetch(path, query, type));
    }

    private <T> Optional<T> fetch(String path, Map<String, String> query, Class<T> type) {
        try {
            if (!permits.tryAcquire(10, TimeUnit.SECONDS)) {
                throw unavailable(null);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw unavailable(e);
        }
        try {
            try {
                return request(path, query, type);
            } catch (ResourceAccessException | HttpServerErrorException e) {
                return request(path, query, type);
            }
        } catch (HttpClientErrorException.NotFound e) {
            return Optional.empty();
        } catch (RestClientException e) {
            throw unavailable(e);
        } finally {
            permits.release();
        }
    }

    private <T> Optional<T> request(String path, Map<String, String> query, Class<T> type) {
        T body = http.get().uri(uri -> {
            uri.path(path);
            query.keySet().forEach(name -> uri.queryParam(name, "{" + name + "}"));
            return uri.build(query);
        }).retrieve().body(type);
        if (body == null) {
            throw new RestClientException("Empty response");
        }
        return Optional.of(body);
    }

    private static ApiException unavailable(Exception cause) {
        return new ApiException(HttpStatus.BAD_GATEWAY, ErrorCode.UPSTREAM_UNAVAILABLE, "TMDB unavailable", cause);
    }
}
