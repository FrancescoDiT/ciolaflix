package xyz.fdt.ciolaflix.support;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockHttpServletResponse;

/** La convalida deve accorgersi davvero delle violazioni. */
class ApiContractTest {

    @Test
    void acceptsAValidResponse() {
        assertThatCode(() -> validate("/catalog/genres", 200, "[{\"id\":1,\"name\":\"Azione\"}]"))
                .doesNotThrowAnyException();
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "/catalog/genres | 200 | [{\"id\":1}]",
        "/catalog/genres | 200 | [{\"id\":\"1\",\"name\":\"Azione\"}]",
        "/catalog/genres | 200 | [{\"id\":1,\"name\":\"Azione\",\"extra\":true}]",
        "/catalog/genres | 200 | {}",
        "/unknown        | 200 | {}"
    })
    void rejectsViolations(String path, int status, String body) {
        assertThatThrownBy(() -> validate(path, status, body)).isInstanceOf(AssertionError.class);
    }

    @Test
    void rejectsErrorsOutsideTheProblemFormat() {
        assertThatThrownBy(() -> validate("/catalog/genres", 500, "{\"message\":\"boom\"}"))
                .isInstanceOf(AssertionError.class);
    }

    private static void validate(String path, int status, String body) throws IOException {
        MockHttpServletResponse response = new MockHttpServletResponse();
        response.setStatus(status);
        response.setContentType("application/json");
        response.getWriter().write(body);
        ApiContract.validate(HttpMethod.GET, path, response);
    }
}
