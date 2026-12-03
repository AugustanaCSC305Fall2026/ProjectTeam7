package edu.augustana.csc305.project.dto;

public record AvailableJobDto(
        String id,
        String title,
        String department,
        String description,
        QuestionnaireDto questionnaire
) {
}
