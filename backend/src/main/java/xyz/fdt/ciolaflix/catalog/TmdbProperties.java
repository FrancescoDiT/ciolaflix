package xyz.fdt.ciolaflix.catalog;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("ciolaflix.tmdb")
record TmdbProperties(String apiUrl, String apiToken, Duration connectTimeout, Duration readTimeout,
        int maxConcurrency) {

    @Override
    public String toString() {
        return "TmdbProperties[apiUrl=" + apiUrl + "]";
    }
}
