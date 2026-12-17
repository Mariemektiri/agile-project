package com.agile.agile_project.exception;

public class UsernameAlreadyTakenException extends RuntimeException {
    public UsernameAlreadyTakenException(String username) {
        super("Le nom d'utilisateur « " + username + " » est déjà pris");
    }
}
