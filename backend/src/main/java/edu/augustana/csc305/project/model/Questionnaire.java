package edu.augustana.csc305.project.model;

import java.util.List;

public class Questionnaire {
    private String revision;
    private List<Question> questions = List.of();

    public Questionnaire() {
    }

    public Questionnaire(String revision, List<Question> questions) {
        this.revision = revision;
        this.questions = List.copyOf(questions);
    }

    public String getRevision() {
        return revision;
    }

    public void setRevision(String revision) {
        this.revision = revision;
    }

    public List<Question> getQuestions() {
        return questions;
    }

    public void setQuestions(List<Question> questions) {
        this.questions = questions == null ? List.of() : questions;
    }

    public static boolean isBlankText(String text) {
        return text == null || text.codePoints().allMatch(character ->
                Character.isWhitespace(character) || Character.isSpaceChar(character) || character == 0xFEFF);
    }

    public static class Question {
        private String id;
        private String prompt;
        private boolean required;

        public Question() {
        }

        public Question(String id, String prompt, boolean required) {
            this.id = id;
            this.prompt = prompt;
            this.required = required;
        }

        public String getId() {
            return id;
        }

        public void setId(String id) {
            this.id = id;
        }

        public String getPrompt() {
            return prompt;
        }

        public void setPrompt(String prompt) {
            this.prompt = prompt;
        }

        public boolean isRequired() {
            return required;
        }

        public void setRequired(boolean required) {
            this.required = required;
        }
    }
}
