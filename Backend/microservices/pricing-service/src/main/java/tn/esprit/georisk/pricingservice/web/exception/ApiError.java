package tn.esprit.georisk.pricingservice.web.exception;

import java.time.LocalDateTime;
import java.util.Map;

/** Format unique de toutes les erreurs renvoyées par MS3. */
public record ApiError(
        LocalDateTime timestamp,
        int status,
        String error,
        String message,
        String path,
        Map<String, String> fieldErrors
) {
}