package edu.augustana.csc305.project;

import edu.augustana.csc305.project.dto.SubmitUserReportRequest;
import edu.augustana.csc305.project.model.Employment;
import edu.augustana.csc305.project.model.Job;
import edu.augustana.csc305.project.model.User;
import edu.augustana.csc305.project.model.UserReport;
import edu.augustana.csc305.project.repository.EmploymentRepository;
import edu.augustana.csc305.project.repository.JobRepository;
import edu.augustana.csc305.project.repository.UserReportRepository;
import edu.augustana.csc305.project.repository.UserRepository;
import edu.augustana.csc305.project.service.NotificationService;
import edu.augustana.csc305.project.service.UserReportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;

import java.util.Date;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class UserReportEmailTests {
    private final UserRepository users = mock(UserRepository.class);
    private final EmploymentRepository employments = mock(EmploymentRepository.class);
    private final JobRepository jobs = mock(JobRepository.class);
    private final UserReportRepository reports = mock(UserReportRepository.class);
    private final NotificationService notifications = mock(NotificationService.class);
    private final UserReportService service = new UserReportService(
            users, employments, jobs, reports, notifications);

    private final ObjectId reporterId = new ObjectId();
    private final ObjectId targetId = new ObjectId();
    private final ObjectId managerId = new ObjectId();
    private final ObjectId jobId = new ObjectId();
    private final User reporter = new User(reporterId, "Reporting Coworker", "reporter@example.com", "hash");
    private final User target = new User(targetId, "Reported Coworker", "target@example.com", "hash");
    private final User manager = new User(managerId, "Case Manager", "manager@example.com", "hash");
    private final Job job = new Job(jobId, "Library Assistant", "Library", "");

    @BeforeEach
    void setUp() {
        manager.setRoles(List.of("MANAGER"));
        job.setManagerId(managerId);
        Employment reporterEmployment = new Employment(new ObjectId(), reporterId, jobId,
                1500, new Date(), true);
        when(users.findById(reporterId)).thenReturn(Optional.of(reporter));
        when(users.findById(targetId)).thenReturn(Optional.of(target));
        when(users.findById(managerId)).thenReturn(Optional.of(manager));
        when(employments.findByUserId(reporterId)).thenReturn(List.of(reporterEmployment));
        when(employments.hasActiveEmploymentForUserAndJob(targetId, jobId)).thenReturn(true);
        when(employments.hasActiveEmploymentForUserAndJob(reporterId, jobId)).thenReturn(true);
        when(jobs.findById(jobId)).thenReturn(Optional.of(job));
    }

    @Test
    void validReportIsSavedBeforeAlertingServerResolvedManagerWithoutReportDetails() {
        SubmitUserReportRequest request = new SubmitUserReportRequest(
                targetId.toHexString(), jobId.toHexString(), "Safety concern", "Private description");

        service.submit(reporterId, request);

        InOrder order = inOrder(reports, notifications);
        ArgumentCaptor<UserReport> savedReport = ArgumentCaptor.forClass(UserReport.class);
        order.verify(reports).store(savedReport.capture());
        order.verify(notifications).sendEmail(eq("manager@example.com"),
                eq("New employee report submitted - cLockedIn"),
                argThat(body -> body.contains("Case Manager")
                        && body.contains("Library Assistant")
                        && body.contains("Reports section")
                        && !body.contains("Safety concern")
                        && !body.contains("Private description")));
        assertEquals(managerId, savedReport.getValue().getManagerId());
    }

    @Test
    void invalidReportIsNeitherSavedNorEmailed() {
        assertThrows(ResponseStatusException.class, () -> service.submit(reporterId, null));

        verifyNoInteractions(reports, notifications);
    }

    @Test
    void managerEmailFailureDoesNotFailOrRemoveSavedReport() {
        doThrow(new IllegalStateException("smtp unavailable"))
                .when(notifications).sendEmail(anyString(), anyString(), anyString());
        SubmitUserReportRequest request = new SubmitUserReportRequest(
                targetId.toHexString(), jobId.toHexString(), "Safety concern", "Private description");

        assertDoesNotThrow(() -> service.submit(reporterId, request));

        verify(reports).store(any(UserReport.class));
        verify(notifications).sendEmail(eq("manager@example.com"), anyString(), anyString());
    }
}
