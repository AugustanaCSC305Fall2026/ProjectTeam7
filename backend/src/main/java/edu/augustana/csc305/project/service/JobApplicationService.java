package edu.augustana.csc305.project.service;

import edu.augustana.csc305.project.dto.AvailableJobDto;
import edu.augustana.csc305.project.dto.JobApplicationDto;
import edu.augustana.csc305.project.dto.QuestionnaireDto;
import edu.augustana.csc305.project.dto.SubmitJobApplicationRequest;
import edu.augustana.csc305.project.dto.UserJobApplicationDto;
import edu.augustana.csc305.project.exception.ApplicationFormException;
import edu.augustana.csc305.project.model.Job;
import edu.augustana.csc305.project.model.JobApplication;
import edu.augustana.csc305.project.model.Questionnaire;
import edu.augustana.csc305.project.repository.JobApplicationRepository;
import edu.augustana.csc305.project.repository.JobRepository;
import com.mongodb.ErrorCategory;
import com.mongodb.MongoWriteException;
import org.bson.types.ObjectId;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class JobApplicationService {
    private static final int MAX_ANSWER_LENGTH = 2_000;

    private final JobRepository jobRepository;
    private final JobApplicationRepository jobApplicationRepository;

    public JobApplicationService(
            JobRepository jobRepository,
            JobApplicationRepository jobApplicationRepository) {
        this.jobRepository = jobRepository;
        this.jobApplicationRepository = jobApplicationRepository;
    }

    public List<AvailableJobDto> getAvailableJobs() {
        return jobRepository.findAcceptingApplications()
                .stream()
                .map(job -> new AvailableJobDto(
                        job.getId().toHexString(),
                        job.getTitle(),
                        job.getDepartment(),
                        job.getDescription(),
                        QuestionnaireDto.from(job)))
                .toList();
    }

    public List<UserJobApplicationDto> getApplicationsForUser(ObjectId userId) {
        return jobApplicationRepository.findByUserId(userId)
                .stream()
                .map(application -> {
                    Job job = jobRepository.findById(application.getJobId())
                            .orElseThrow(() -> new ResponseStatusException(
                                    HttpStatus.NOT_FOUND, "APPLICATION_JOB_NOT_FOUND"));

                    return new UserJobApplicationDto(
                            application.getId().toHexString(),
                            job.getId().toHexString(),
                            job.getTitle(),
                            job.getDepartment(),
                            application.getApplicationStatement(),
                            application.getStatus(),
                            application.getCreatedAt());
                })
                .toList();
    }

    public JobApplicationDto applyToJob(
            ObjectId userId,
            String jobIdValue,
            SubmitJobApplicationRequest request) {
        if (jobIdValue == null || !ObjectId.isValid(jobIdValue)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "INVALID_JOB_ID");
        }

        if (request == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "APPLICATION_REQUEST_REQUIRED");
        }

        ObjectId jobId = new ObjectId(jobIdValue);
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "JOB_NOT_FOUND"));

        if (!job.isAcceptingApplications()) {
            throw new ApplicationFormException(HttpStatus.CONFLICT, "APPLICATIONS_CLOSED",
                    "This job has closed applications.");
        }

        if (jobApplicationRepository
                .findByUserIdAndJobId(userId, jobId)
                .isPresent()) {
            throw alreadyApplied();
        }

        String applicationStatement =
                request.applicationStatement() == null
                        ? ""
                        : request.applicationStatement().trim();

        JobApplication application = new JobApplication(
                userId,
                jobId,
                applicationStatement);
        saveQuestionnaireSnapshot(job, request, application);
        try {
            jobApplicationRepository.storeApplication(application);
        } catch (MongoWriteException exception) {
            if (exception.getError().getCategory() == ErrorCategory.DUPLICATE_KEY) {
                throw alreadyApplied();
            }
            throw exception;
        }

        return new JobApplicationDto(
                application.getId().toHexString(),
                jobId.toHexString(),
                application.getApplicationStatement(),
                application.getStatus());
    }

    private void saveQuestionnaireSnapshot(
            Job job, SubmitJobApplicationRequest request, JobApplication application) {
        Questionnaire questionnaire = job.getQuestionnaire();
        List<Questionnaire.Question> questions = questionnaire == null
                ? List.of() : questionnaire.getQuestions();
        String currentRevision = questionnaire == null
                ? job.getId().toHexString() : questionnaire.getRevision();
        String submittedRevision = request.questionnaireRevision();
        boolean legacySubmission = submittedRevision == null && questions.isEmpty();
        if (!legacySubmission && !currentRevision.equals(submittedRevision)) {
            throw new ApplicationFormException(HttpStatus.CONFLICT, "STALE_QUESTIONNAIRE",
                    "The questionnaire changed. Review the current questions before applying.");
        }

        List<SubmitJobApplicationRequest.Answer> submittedAnswers =
                request.answers() == null ? List.of() : request.answers();
        Map<String, String> answersById = new HashMap<>();
        for (SubmitJobApplicationRequest.Answer answer : submittedAnswers) {
            if (answer == null || answer.questionId() == null || answer.answer() == null) {
                throw invalidAnswers("Each answer must include a question ID and answer text.");
            }
            if (answersById.putIfAbsent(answer.questionId(), answer.answer()) != null) {
                throw invalidAnswers("A question can only be answered once.");
            }
        }

        List<JobApplication.QuestionAnswer> snapshot = new ArrayList<>();
        for (Questionnaire.Question question : questions) {
            String answer = answersById.remove(question.getId());
            int position = snapshot.size() + 1;
            boolean blankAnswer = Questionnaire.isBlankText(answer);
            if (question.isRequired() && blankAnswer) {
                throw invalidAnswers("Answer question " + position + " before applying.");
            }
            if (answer != null && answer.length() > MAX_ANSWER_LENGTH) {
                throw invalidAnswers("Answer " + position + " must be "
                        + MAX_ANSWER_LENGTH + " characters or fewer.");
            }
            snapshot.add(new JobApplication.QuestionAnswer(question, blankAnswer ? "" : answer));
        }
        if (!answersById.isEmpty()) {
            throw invalidAnswers("An answer refers to a question outside this questionnaire.");
        }
        if (!snapshot.isEmpty()) {
            application.setQuestionnaireRevision(currentRevision);
            application.setQuestionnaireAnswers(snapshot);
        }
    }

    private ApplicationFormException invalidAnswers(String message) {
        return new ApplicationFormException(HttpStatus.BAD_REQUEST, "INVALID_QUESTIONNAIRE_ANSWERS", message);
    }

    private ApplicationFormException alreadyApplied() {
        return new ApplicationFormException(HttpStatus.CONFLICT, "ALREADY_APPLIED",
                "You have already applied to this job.");
    }
}
