package edu.augustana.csc305.project.dto;

import tools.jackson.databind.annotation.JsonDeserialize;

import java.util.List;

public record SubmitJobApplicationRequest(
        String applicationStatement,
        String questionnaireRevision,
        List<Answer> answers
) {
    public record Answer(
            String questionId,
            @JsonDeserialize(using = QuestionnaireFieldDeserializer.Text.class) String answer) {
    }
}
