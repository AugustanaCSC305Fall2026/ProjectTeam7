package edu.augustana.csc305.project.exception;

import org.springframework.http.HttpStatus;

public class ApplicationFormException extends RuntimeException {
    private final HttpStatus status;
    private final String code;

    public ApplicationFormException(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getCode() {
        return code;
    }
}
