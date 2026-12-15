package tn.esprit.policyservice.web.exception;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Getter;

import java.time.Instant;
import java.util.List;

@Getter
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ApiError {

    private final String timestamp = Instant.now().toString();
    private final int status;
    private final String error;
    private final String message;
    private final String path;
    private final List<FieldIssue> fieldErrors;

    public ApiError(int status, String error, String message, String path, List<FieldIssue> fieldErrors) {
        this.status = status;
        this.error = error;
        this.message = message;
        this.path = path;
        this.fieldErrors = fieldErrors;
    }

    @Getter
    public static class FieldIssue {
        private final String field;
        private final String message;

        public FieldIssue(String field, String message) {
            this.field = field;
            this.message = message;
        }
    }
}