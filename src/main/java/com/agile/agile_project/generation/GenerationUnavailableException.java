package com.agile.agile_project.generation;

/** Le service de generation ne peut pas fournir de suggestions (non configure, erreur, refus...). */
public class GenerationUnavailableException extends RuntimeException {

    public GenerationUnavailableException(String message) {
        super(message);
    }

    public GenerationUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
