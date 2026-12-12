package georisk.propertyservice.service.exception;

public class EmailAlreadyUsedException extends RuntimeException {
    public EmailAlreadyUsedException(String email) {
        super("Un compte existe déjà avec l'adresse e-mail " + email + ".");
    }
}
