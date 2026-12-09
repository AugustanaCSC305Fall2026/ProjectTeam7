package edu.augustana.csc305.project;

import com.mongodb.MongoWriteException;
import com.mongodb.ServerAddress;
import com.mongodb.WriteError;
import edu.augustana.csc305.project.dto.QuestionnaireDto;
import edu.augustana.csc305.project.dto.SubmitJobApplicationRequest;
import edu.augustana.csc305.project.exception.ApplicationFormException;
import edu.augustana.csc305.project.model.Job;
import edu.augustana.csc305.project.model.JobApplication;
import edu.augustana.csc305.project.model.Questionnaire;
import edu.augustana.csc305.project.model.User;
import edu.augustana.csc305.project.repository.JobApplicationRepository;
import edu.augustana.csc305.project.repository.JobRepository;
import edu.augustana.csc305.project.repository.EmploymentRepository;
import edu.augustana.csc305.project.repository.UserRepository;
import edu.augustana.csc305.project.service.JobApplicationService;
import edu.augustana.csc305.project.service.ManagerService;
import org.bson.BsonDocument;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class QuestionnaireServiceTests {
    private final JobRepository jobs = mock(JobRepository.class);
    private final JobApplicationRepository applications = mock(JobApplicationRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final EmploymentRepository employments = mock(EmploymentRepository.class);
    private final JobApplicationService studentService = new JobApplicationService(jobs, applications);
    private final ManagerService managerService =
            new ManagerService(jobs, applications, employments, users, null, null, null);
    private final ObjectId studentId = new ObjectId();
    private final ObjectId managerId = new ObjectId();
    private final ObjectId otherManagerId = new ObjectId();
    private final Job job = new Job(new ObjectId(), "Library assistant", "Library", "");

    @BeforeEach
    void setUp() {
        job.setAcceptingApplications(true);
        job.setManagerId(managerId);
        when(jobs.findById(job.getId())).thenReturn(Optional.of(job));
        when(jobs.findByManagerId(managerId)).thenReturn(List.of(job));
        when(jobs.findByManagerId(otherManagerId)).thenReturn(List.of());
        when(applications.findByUserIdAndJobId(studentId, job.getId())).thenReturn(Optional.empty());
    }

    @Test
    void assignedManagerCanCreateReorderAndClearQuestions() {
        when(jobs.replaceQuestionnaire(eq(job.getId()), eq(managerId), nullable(String.class), any()))
                .thenAnswer(invocation -> {
                    job.setQuestionnaire(invocation.getArgument(3));
                    return true;
                });
        String initialRevision = managerService.getQuestionnaire(managerId).revision();
        var created = managerService.replaceQuestionnaire(managerId, new QuestionnaireDto(initialRevision,
                List.of(new QuestionnaireDto.Question(null, "  Availability? ", true),
                        new QuestionnaireDto.Question(null, "Experience?", false))));

        assertNotEquals(initialRevision, created.revision());
        assertEquals("Availability?", created.questions().get(0).prompt());
        assertNotNull(created.questions().get(0).id());
        assertNotEquals(created.questions().get(0).id(), created.questions().get(1).id());
        assertCode("QUESTIONNAIRE_SAVE_CONFLICT", () ->
                managerService.replaceQuestionnaire(managerId, new QuestionnaireDto(initialRevision, List.of())));

        var optionalId = created.questions().get(1).id();
        var edited = new QuestionnaireDto.Question(optionalId, "x".repeat(250), true);
        var reordered = managerService.replaceQuestionnaire(managerId, new QuestionnaireDto(created.revision(),
                List.of(edited, created.questions().get(0))));
        assertEquals(edited, reordered.questions().get(0));
        var cleared = managerService.replaceQuestionnaire(managerId,
                new QuestionnaireDto(reordered.revision(), List.of()));
        assertTrue(cleared.questions().isEmpty());
        assertNotEquals(initialRevision, cleared.revision());
        assertEquals(cleared, managerService.getQuestionnaire(managerId));
    }

    @Test
    void managerWriteIsScopedToAssignmentAndChecksStoredRevision() {
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> managerService.getQuestionnaire(otherManagerId)).getStatusCode());
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> managerService.replaceQuestionnaire(otherManagerId,
                        new QuestionnaireDto(job.getId().toHexString(), List.of()))).getStatusCode());
        verify(jobs, never()).replaceQuestionnaire(any(), any(), nullable(String.class), any());

        job.setQuestionnaire(questionnaire());
        assertCode("QUESTIONNAIRE_SAVE_CONFLICT", () -> managerService.replaceQuestionnaire(managerId,
                new QuestionnaireDto("current", List.of())));
        verify(jobs).replaceQuestionnaire(eq(job.getId()), eq(managerId), eq("current"), any());
    }

    @Test
    void rejectsInvalidQuestionListsWithoutWriting() {
        job.setQuestionnaire(questionnaire());
        var question = new QuestionnaireDto.Question("required-id", "Prompt", true);
        List<List<QuestionnaireDto.Question>> invalidLists = List.of(
                Collections.nCopies(11, question),
                List.of(new QuestionnaireDto.Question(null, "  ", true)),
                List.of(new QuestionnaireDto.Question(null, "\u00a0\u202f", true)),
                List.of(new QuestionnaireDto.Question(null, "x".repeat(251), true)),
                List.of(new QuestionnaireDto.Question(null, "Prompt", null)),
                List.of(new QuestionnaireDto.Question("foreign-id", "Prompt", true)),
                List.of(question, question));
        for (var invalid : invalidLists) {
            assertCode("INVALID_QUESTIONNAIRE", () -> managerService.replaceQuestionnaire(managerId,
                    new QuestionnaireDto("current", invalid)));
        }
        verify(jobs, never()).replaceQuestionnaire(any(), any(), nullable(String.class), any());
    }

    @Test
    void validatesAnswersBeforeInserting() {
        job.setQuestionnaire(questionnaire());
        var validAnswer = answer("required-id", "Yes");
        List<List<SubmitJobApplicationRequest.Answer>> invalidAnswers = List.of(
                List.of(),
                List.of(answer("required-id", " \n ")),
                List.of(answer("required-id", "\u00a0\u202f")),
                List.of(answer("required-id", "x".repeat(2001))),
                List.of(validAnswer, validAnswer),
                List.of(validAnswer, answer("foreign-id", "Other")),
                List.of(validAnswer, answer("optional-id", null)));
        for (var invalid : invalidAnswers) {
            assertCode("INVALID_QUESTIONNAIRE_ANSWERS", () ->
                    submit(new SubmitJobApplicationRequest("Statement", "current", invalid)));
        }
        verify(applications, never()).storeApplication(any());
    }

    @Test
    void requiresCurrentRevisionAfterPublishAndAfterClear() {
        job.setQuestionnaire(questionnaire());
        assertCode("STALE_QUESTIONNAIRE", () ->
                submit(new SubmitJobApplicationRequest("", job.getId().toHexString(), List.of())));
        assertCode("STALE_QUESTIONNAIRE",
                () -> submit(new SubmitJobApplicationRequest("", null, null)));
        job.setQuestionnaire(new Questionnaire("cleared", List.of()));
        assertCode("STALE_QUESTIONNAIRE",
                () -> submit(new SubmitJobApplicationRequest("", "current", List.of())));
        verify(applications, never()).storeApplication(any());

        submit(new SubmitJobApplicationRequest("", "cleared", List.of()));
        assertTrue(storedApplication().getQuestionnaireAnswers().isEmpty());
    }

    @Test
    void snapshotsCurrentQuestionsAndNewManagerCanReviewAfterClear() {
        job.setQuestionnaire(questionnaire());
        String submittedAnswer = "  " + "x".repeat(1997) + "\n";
        submit(new SubmitJobApplicationRequest(" Statement ", "current",
                List.of(answer("required-id", submittedAnswer), answer("optional-id", "\u00a0"))));

        JobApplication stored = storedApplication();
        assertEquals("current", stored.getQuestionnaireRevision());
        assertEquals("Statement", stored.getApplicationStatement());
        assertEquals("", stored.getQuestionnaireAnswers().get(1).getAnswer());
        job.setQuestionnaire(new Questionnaire("cleared", List.of()));
        job.setManagerId(otherManagerId);
        when(jobs.findByManagerId(managerId)).thenReturn(List.of());
        when(jobs.findByManagerId(otherManagerId)).thenReturn(List.of(job));
        when(applications.findByJobId(job.getId())).thenReturn(List.of(stored));
        when(users.findById(studentId)).thenReturn(Optional.of(
                new User(studentId, "Test Student", "student@example.test", "")));

        assertThrows(ResponseStatusException.class, () -> managerService.getJobApplications(managerId));
        assertEquals("cleared", managerService.getQuestionnaire(otherManagerId).revision());
        var reviewed = managerService.getJobApplications(otherManagerId).get(0).questionnaireAnswers();
        assertEquals(List.of("Availability?", "Experience?"),
                reviewed.stream().map(response -> response.prompt()).toList());
        assertEquals(submittedAnswer, reviewed.get(0).answer());
        assertEquals("", reviewed.get(1).answer());
    }

    @Test
    void supportsStatementOnlyApplicationsAndExistingReview() {
        submit(new SubmitJobApplicationRequest("  Statement only  ", null, null));
        JobApplication stored = storedApplication();
        assertEquals("Statement only", stored.getApplicationStatement());
        assertTrue(stored.getQuestionnaireAnswers().isEmpty());
        assertNull(stored.getQuestionnaireRevision());

        JobApplication legacy = new JobApplication(studentId, job.getId(), "Older statement");
        when(applications.findByUserId(studentId)).thenReturn(List.of(legacy));
        when(users.findById(studentId)).thenReturn(Optional.of(
                new User(studentId, "Test Student", "student@example.test", "")));
        when(applications.findByIdAndJobId(legacy.getId(), job.getId())).thenReturn(Optional.of(legacy));
        when(applications.updateStatusIfCurrentStatusIn(legacy.getId(), job.getId(),
                List.of(JobApplication.STATUS_PENDING), JobApplication.STATUS_WAITLISTED)).thenReturn(true);

        assertEquals("Older statement", studentService.getApplicationsForUser(studentId).get(0).applicationStatement());
        var waitlisted = managerService.reviewJobApplication(managerId, legacy.getId().toHexString(),
                JobApplication.STATUS_WAITLISTED, null);
        assertEquals(JobApplication.STATUS_WAITLISTED, waitlisted.status());
        assertTrue(waitlisted.questionnaireAnswers().isEmpty());
        when(applications.updateStatusIfCurrentStatusIn(legacy.getId(), job.getId(),
                List.of(JobApplication.STATUS_WAITLISTED), JobApplication.STATUS_APPROVED)).thenReturn(true);
        when(employments.hasActiveEmploymentForUserAndJob(studentId, job.getId())).thenReturn(true);
        assertEquals(JobApplication.STATUS_APPROVED, managerService.reviewJobApplication(
                managerId, legacy.getId().toHexString(), JobApplication.STATUS_APPROVED, 1500).status());
    }

    @Test
    void distinguishesClosedAndDuplicateConflictsIncludingDuringInsert() {
        var request = new SubmitJobApplicationRequest("", null, null);
        job.setAcceptingApplications(false);
        assertCode("APPLICATIONS_CLOSED", () -> submit(request));
        job.setAcceptingApplications(true);
        when(applications.findByUserIdAndJobId(studentId, job.getId()))
                .thenReturn(Optional.of(new JobApplication()));
        assertCode("ALREADY_APPLIED", () -> submit(request));
        verify(applications, never()).storeApplication(any());

        when(applications.findByUserIdAndJobId(studentId, job.getId())).thenReturn(Optional.empty());
        doThrow(new MongoWriteException(new WriteError(11000, "duplicate key", new BsonDocument()),
                new ServerAddress(), List.of())).when(applications).storeApplication(any());
        assertCode("ALREADY_APPLIED", () -> submit(request));
    }

    private Questionnaire questionnaire() {
        return new Questionnaire("current", List.of(
                new Questionnaire.Question("required-id", "Availability?", true),
                new Questionnaire.Question("optional-id", "Experience?", false)));
    }

    private SubmitJobApplicationRequest.Answer answer(String questionId, String text) {
        return new SubmitJobApplicationRequest.Answer(questionId, text);
    }

    private void submit(SubmitJobApplicationRequest request) {
        studentService.applyToJob(studentId, job.getId().toHexString(), request);
    }

    private JobApplication storedApplication() {
        ArgumentCaptor<JobApplication> captured = ArgumentCaptor.forClass(JobApplication.class);
        verify(applications).storeApplication(captured.capture());
        return captured.getValue();
    }

    private void assertCode(String code, Runnable action) {
        assertEquals(code, assertThrows(ApplicationFormException.class, action::run).getCode());
    }
}
