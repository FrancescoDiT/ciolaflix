package xyz.fdt.ciolaflix.shared;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.Path;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.api.model.FieldError;
import xyz.fdt.ciolaflix.api.model.Problem;

@RestControllerAdvice
class ErrorAdvice {

    private static final Logger log = LoggerFactory.getLogger(ErrorAdvice.class);

    @ExceptionHandler
    ResponseEntity<Problem> handle(ApiException ex, HttpServletRequest request) {
        return respond(ex.getStatus(), ex.getCode(), ex.getMessage(), ex.getErrors(), ex.getHeaders(), ex, request);
    }

    @ExceptionHandler
    ResponseEntity<Problem> handle(MethodArgumentNotValidException ex, HttpServletRequest request) {
        return invalid(ex.getBindingResult().getFieldErrors().stream()
                .map(error -> new FieldError(error.getField(), error.getCode())).toList(), ex, request);
    }

    @ExceptionHandler
    ResponseEntity<Problem> handle(ConstraintViolationException ex, HttpServletRequest request) {
        return invalid(ex.getConstraintViolations().stream()
                .map(violation -> new FieldError(lastNode(violation), ruleOf(violation))).toList(), ex, request);
    }

    @ExceptionHandler
    ResponseEntity<Problem> handle(HandlerMethodValidationException ex, HttpServletRequest request) {
        return invalid(ex.getParameterValidationResults().stream()
                .flatMap(result -> result.getResolvableErrors().stream().map(error -> {
                    String[] codes = error.getCodes();
                    return new FieldError(result.getMethodParameter().getParameterName(),
                            codes == null ? "Invalid" : codes[codes.length - 1]);
                })).toList(), ex, request);
    }

    @ExceptionHandler
    ResponseEntity<Problem> handle(MethodArgumentTypeMismatchException ex, HttpServletRequest request) {
        return invalid(List.of(new FieldError(ex.getName(), "Type")), ex, request);
    }

    @ExceptionHandler
    ResponseEntity<Problem> handle(MissingServletRequestParameterException ex, HttpServletRequest request) {
        return invalid(List.of(new FieldError(ex.getParameterName(), "NotNull")), ex, request);
    }

    @ExceptionHandler
    ResponseEntity<Problem> handle(HttpMessageNotReadableException ex, HttpServletRequest request) {
        return invalid(null, ex, request);
    }

    /** Il resto: gli errori di Spring MVC portano già il proprio stato, tutto ciò che è ignoto è un 500. */
    @ExceptionHandler
    ResponseEntity<Problem> handle(Exception ex, HttpServletRequest request) {
        if (ex instanceof ErrorResponse error && error.getStatusCode().is4xxClientError()) {
            HttpStatus status = HttpStatus.valueOf(error.getStatusCode().value());
            ErrorCode code = status == HttpStatus.NOT_FOUND ? ErrorCode.NOT_FOUND : ErrorCode.VALIDATION_FAILED;
            return respond(status, code, status.getReasonPhrase(), null, error.getHeaders(), ex, request);
        }
        return respond(HttpStatus.INTERNAL_SERVER_ERROR, ErrorCode.INTERNAL, "Unexpected error", null,
                HttpHeaders.EMPTY, ex, request);
    }

    private ResponseEntity<Problem> invalid(List<FieldError> errors, Exception ex, HttpServletRequest request) {
        return respond(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, "Invalid request", errors,
                HttpHeaders.EMPTY, ex, request);
    }

    private ResponseEntity<Problem> respond(HttpStatus status, ErrorCode code, String detail, List<FieldError> errors,
            HttpHeaders headers, Exception ex, HttpServletRequest request) {
        if (status.is5xxServerError()) {
            log.error("{} {} -> {} {}", request.getMethod(), request.getRequestURI(), status.value(), code, ex);
        } else {
            log.info("{} {} -> {} {}", request.getMethod(), request.getRequestURI(), status.value(), code);
        }
        return ResponseEntity.status(status)
                .headers(headers)
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(Problems.of(status, code, detail, request).errors(errors));
    }

    private static String ruleOf(ConstraintViolation<?> violation) {
        return violation.getConstraintDescriptor().getAnnotation().annotationType().getSimpleName();
    }

    private static String lastNode(ConstraintViolation<?> violation) {
        String name = "";
        for (Path.Node node : violation.getPropertyPath()) {
            name = node.getName();
        }
        return name;
    }
}
