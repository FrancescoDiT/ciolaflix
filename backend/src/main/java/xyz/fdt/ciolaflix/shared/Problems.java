package xyz.fdt.ciolaflix.shared;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.MDC;
import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import tools.jackson.databind.json.JsonMapper;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.api.model.Problem;

/** Costruzione e scrittura dei Problem, dentro e fuori da Spring MVC. */
public final class Problems {

    private Problems() {
    }

    static Problem of(HttpStatus status, ErrorCode code, String detail, HttpServletRequest request) {
        return new Problem(status.getReasonPhrase(), status.value(), code)
                .detail(detail)
                .instance(request.getRequestURI())
                .traceId(MDC.get(TraceIdFilter.KEY))
                .errors(null);
    }

    static void write(JsonMapper mapper, HttpServletRequest request, HttpServletResponse response, HttpStatus status,
            ErrorCode code, String detail) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        mapper.writeValue(response.getOutputStream(), of(status, code, detail, request));
    }

    /** Nel contratto i campi facoltativi di Problem si omettono, mentre altrove i null sono significativi. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private interface OmitNulls {
    }

    @Configuration
    static class Json {

        @Bean
        JsonMapperBuilderCustomizer problemWithoutNulls() {
            return builder -> builder.addMixIn(Problem.class, OmitNulls.class);
        }
    }
}
