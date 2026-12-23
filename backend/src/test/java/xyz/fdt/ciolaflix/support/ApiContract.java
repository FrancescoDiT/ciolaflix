package xyz.fdt.ciolaflix.support;

import com.atlassian.oai.validator.OpenApiInteractionValidator;
import com.atlassian.oai.validator.model.Request;
import com.atlassian.oai.validator.model.SimpleResponse;
import com.atlassian.oai.validator.report.SimpleValidationReportFormat;
import com.atlassian.oai.validator.report.ValidationReport;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockHttpServletResponse;

final class ApiContract {

    private static final OpenApiInteractionValidator VALIDATOR = OpenApiInteractionValidator
            .createForSpecificationUrl(Path.of("../contracts/openapi.yaml").toAbsolutePath().normalize().toString())
            .build();

    private ApiContract() {
    }

    static void validate(HttpMethod method, String path, MockHttpServletResponse response) {
        SimpleResponse.Builder actual = SimpleResponse.Builder.status(response.getStatus());
        response.getHeaderNames().forEach(name -> actual.withHeader(name, response.getHeaders(name)));
        byte[] body = response.getContentAsByteArray();
        if (body.length > 0) {
            actual.withBody(new String(body, StandardCharsets.UTF_8));
        }
        ValidationReport report = VALIDATOR.validateResponse("/api/v1" + path.replaceFirst("\\?.*", ""),
                Request.Method.valueOf(method.name()), actual.build());
        if (report.hasErrors()) {
            throw new AssertionError(method + " " + path + " violates the contract: "
                    + SimpleValidationReportFormat.getInstance().apply(report));
        }
    }
}
