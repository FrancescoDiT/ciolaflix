package xyz.fdt.ciolaflix.support;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import xyz.fdt.ciolaflix.auth.AttemptLimiter;
import xyz.fdt.ciolaflix.catalog.TmdbCache;

/** Full application on a real MariaDB and a simulated TMDB, with empty tables, caches and counters before each test. */
@SpringBootTest(properties = {
    "JWT_SECRET=test-only-secret-with-more-than-32-bytes",
    "TMDB_API_TOKEN=test-token",
    "ciolaflix.tmdb.read-timeout=500ms"
})
@AutoConfigureMockMvc
public abstract class IntegrationTest {

    @Autowired
    protected MockMvc mvc;
    @Autowired
    protected JdbcTemplate jdbc;

    @Autowired
    private TmdbCache tmdbCache;
    @Autowired
    private AttemptLimiter limiter;

    @DynamicPropertySource
    static void environment(DynamicPropertyRegistry registry) {
        TestDatabase.register(registry);
        registry.add("ciolaflix.tmdb.api-url", TmdbStub::url);
    }

    @BeforeEach
    void cleanState() {
        TmdbStub.reset();
        clearTmdbCache();
        limiter.reset();
        jdbc.update("delete from users");
        jdbc.update("delete from titles");
    }

    protected void clearTmdbCache() {
        tmdbCache.clear();
    }
}
