package edu.augustana.csc305.project.model;

import org.bson.types.ObjectId;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.List;

@Document(collection = "jobApplications")
public class JobApplication {
    public static final String STATUS_PENDING = "PENDING";
    public static final String STATUS_APPROVED = "APPROVED";
    public static final String STATUS_REJECTED = "REJECTED";
    public static final String STATUS_WAITLISTED = "WAITLISTED";

    @Id
    private ObjectId id;

    private ObjectId userId;
    private ObjectId jobId;
    private String applicationStatement = "";
    private String status = STATUS_PENDING;
    private Instant createdAt;
    private String questionnaireRevision;
    private List<QuestionAnswer> questionnaireAnswers = List.of();

    public JobApplication() {
    }

    public JobApplication(ObjectId userId, ObjectId jobId, String applicationStatement) {
        this.id = new ObjectId();
        this.userId = userId;
        this.jobId = jobId;
        this.applicationStatement = applicationStatement == null
                ? ""
                : applicationStatement;
        this.createdAt = Instant.now();
    }

    public ObjectId getId() {
        return id;
    }

    public void setId(ObjectId id) {
        this.id = id;
    }

    public ObjectId getUserId() {
        return userId;
    }

    public void setUserId(ObjectId userId) {
        this.userId = userId;
    }

    public ObjectId getJobId() {
        return jobId;
    }

    public void setJobId(ObjectId jobId) {
        this.jobId = jobId;
    }

    public String getApplicationStatement() {
        return applicationStatement;
    }

    public void setApplicationStatement(String applicationStatement) {this.applicationStatement = applicationStatement;}

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public String getQuestionnaireRevision() {
        return questionnaireRevision;
    }

    public void setQuestionnaireRevision(String questionnaireRevision) {
        this.questionnaireRevision = questionnaireRevision;
    }

    public List<QuestionAnswer> getQuestionnaireAnswers() {
        return questionnaireAnswers;
    }

    public void setQuestionnaireAnswers(List<QuestionAnswer> questionnaireAnswers) {
        this.questionnaireAnswers = questionnaireAnswers == null ? List.of() : questionnaireAnswers;
    }

    public static class QuestionAnswer {
        private Questionnaire.Question question;
        private String answer;

        public QuestionAnswer() {
        }

        public QuestionAnswer(Questionnaire.Question question, String answer) {
            this.question = question;
            this.answer = answer;
        }

        public Questionnaire.Question getQuestion() {
            return question;
        }

        public void setQuestion(Questionnaire.Question question) {
            this.question = question;
        }

        public String getAnswer() {
            return answer;
        }

        public void setAnswer(String answer) {
            this.answer = answer;
        }
    }
}
