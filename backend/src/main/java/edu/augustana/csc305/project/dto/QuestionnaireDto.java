package edu.augustana.csc305.project.dto;

import edu.augustana.csc305.project.model.Job;
import edu.augustana.csc305.project.model.Questionnaire;
import tools.jackson.databind.annotation.JsonDeserialize;

import java.util.List;

public record QuestionnaireDto(String revision, List<Question> questions) {
    public record Question(
            String id,
            @JsonDeserialize(using = QuestionnaireFieldDeserializer.Text.class) String prompt,
            @JsonDeserialize(using = QuestionnaireFieldDeserializer.Required.class) Boolean required) {
    }

    public static QuestionnaireDto from(Job job) {
        Questionnaire questionnaire = job.getQuestionnaire();
        if (questionnaire == null) {
            // The first revision is specific to this job even before a questionnaire is saved.
            return new QuestionnaireDto(job.getId().toHexString(), List.of());
        }
        return from(questionnaire);
    }

    public static QuestionnaireDto from(Questionnaire questionnaire) {
        return new QuestionnaireDto(
                questionnaire.getRevision(),
                questionnaire.getQuestions().stream()
                        .map(question -> new Question(
                                question.getId(), question.getPrompt(), question.isRequired()))
                        .toList());
    }
}
