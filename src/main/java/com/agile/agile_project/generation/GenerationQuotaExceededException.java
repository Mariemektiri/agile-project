package com.agile.agile_project.generation;

/** Limite quotidienne de generations par LLM atteinte : le mode de secours reste possible. */
public class GenerationQuotaExceededException extends GenerationUnavailableException {

    public GenerationQuotaExceededException(String message) {
        super(message);
    }
}
