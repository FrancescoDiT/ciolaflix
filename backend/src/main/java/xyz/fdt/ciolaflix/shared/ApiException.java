package xyz.fdt.ciolaflix.shared;

import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.api.model.FieldError;

/** An error the contract provides for. The message is public: it ends up in the {@code detail} field. */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final ErrorCode code;
    private List<FieldError> errors;
    private HttpHeaders headers = HttpHeaders.EMPTY;

    public ApiException(HttpStatus status, ErrorCode code, String detail) {
        super(detail);
        this.status = status;
        this.code = code;
    }

    public ApiException(HttpStatus status, ErrorCode code, String detail, Throwable cause) {
        super(detail, cause);
        this.status = status;
        this.code = code;
    }

    public static ApiException notFound(String detail) {
        return new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, detail);
    }

    public static ApiException invalidField(String field, String rule) {
        ApiException ex = new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, "Invalid request");
        ex.errors = List.of(new FieldError(field, rule));
        return ex;
    }

    public static ApiException rateLimited(long retryAfterSeconds) {
        ApiException ex = new ApiException(HttpStatus.TOO_MANY_REQUESTS, ErrorCode.RATE_LIMITED, "Too many attempts");
        ex.headers = new HttpHeaders();
        ex.headers.set(HttpHeaders.RETRY_AFTER, Long.toString(retryAfterSeconds));
        return ex;
    }

    public List<FieldError> getErrors() {
        return errors;
    }

    public HttpHeaders getHeaders() {
        return headers;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public ErrorCode getCode() {
        return code;
    }
}
