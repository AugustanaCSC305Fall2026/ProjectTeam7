package edu.augustana.csc305.project.exception;

import edu.augustana.csc305.project.controller.JobApplicationController;
import edu.augustana.csc305.project.controller.ManagerController;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice(assignableTypes = {JobApplicationController.class, ManagerController.class})
public class ApplicationFormExceptionHandler {
    @ExceptionHandler(ApplicationFormException.class)
    public ProblemDetail handle(ApplicationFormException exception) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(exception.getStatus(), exception.getMessage());
        problem.setProperty("code", exception.getCode());
        return problem;
    }
}
