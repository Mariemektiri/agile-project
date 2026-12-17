package com.agile.agile_project.dto;

import com.agile.agile_project.model.User;
import com.agile.agile_project.model.enums.Role;

/**
 * Seuls champs acceptes a la creation d'un compte. L'entite User n'est pas lue directement :
 * un "id" fourni par le client ferait ecraser le compte existant par JPA.
 */
public class RegisterRequest {

    private String username;
    private String email;
    private String password;
    private Role role;


    public RegisterRequest() {
    }


    public RegisterRequest(String username, String email, String password, Role role) {
        this.username = username;
        this.email = email;
        this.password = password;
        this.role = role;
    }

    /** Nouveau compte, toujours sans id : c'est la base qui l'attribue. */
    public User toUser() {
        return new User(null, username, email, password, role);
    }

    // ✅ Getters & Setters
    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }
}
