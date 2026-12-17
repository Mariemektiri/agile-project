package com.agile.agile_project.demo;

public class DemoModeException extends RuntimeException {
    public DemoModeException() {
        super("Action désactivée sur la démo en ligne");
    }
}
