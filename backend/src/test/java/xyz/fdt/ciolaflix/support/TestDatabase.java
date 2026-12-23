package xyz.fdt.ciolaflix.support;

import javax.sql.DataSource;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.testcontainers.mariadb.MariaDBContainer;

/** Test database: the one in TEST_DB_URL (CI runner), otherwise a shared container. */
public final class TestDatabase {

    private record Access(String url, String username, String password) {
    }

    private static Access access;

    private TestDatabase() {
    }

    static void register(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> access().url());
        registry.add("spring.datasource.username", () -> access().username());
        registry.add("spring.datasource.password", () -> access().password());
    }

    public static DataSource dataSource() {
        return new DriverManagerDataSource(access().url(), access().username(), access().password());
    }

    private static synchronized Access access() {
        if (access == null) {
            String url = System.getenv("TEST_DB_URL");
            if (url != null && !url.isBlank()) {
                access = new Access(url, System.getenv("TEST_DB_USERNAME"), System.getenv("TEST_DB_PASSWORD"));
            } else {
                MariaDBContainer container = new MariaDBContainer("mariadb:11.8");
                container.start();
                access = new Access(container.getJdbcUrl(), container.getUsername(), container.getPassword());
            }
        }
        return access;
    }
}
