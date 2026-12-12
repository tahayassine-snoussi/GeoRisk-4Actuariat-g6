package georisk.propertyservice.service.exception;

/** Keycloak could not be reached or refused the request. */
public class IdentityProviderException extends RuntimeException {
    public IdentityProviderException(String message, Throwable cause) {
        super(message, cause);
    }
}
