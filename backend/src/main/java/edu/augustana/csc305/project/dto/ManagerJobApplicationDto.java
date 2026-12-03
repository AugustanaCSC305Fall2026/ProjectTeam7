package edu.augustana.csc305.project.dto;

import java.util.List;

public record ManagerJobApplicationDto(
        String applicationId,
        String applicantId,
        String applicantName,
        String applicantEmail,
        String applicationStatement,
        String status,
        List<QuestionAnswer> questionnaireAnswers
) {
    public record QuestionAnswer(String questionId, String prompt, boolean required, String answer) {
    }
}
