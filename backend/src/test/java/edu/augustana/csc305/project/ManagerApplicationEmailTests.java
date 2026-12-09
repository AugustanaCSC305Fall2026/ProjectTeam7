package edu.augustana.csc305.project;

import edu.augustana.csc305.project.model.Job;
import edu.augustana.csc305.project.model.JobApplication;
import edu.augustana.csc305.project.model.User;
import edu.augustana.csc305.project.repository.EmploymentRepository;
import edu.augustana.csc305.project.repository.JobApplicationRepository;
import edu.augustana.csc305.project.repository.JobRepository;
import edu.augustana.csc305.project.repository.ShiftRepository;
import edu.augustana.csc305.project.repository.TimeEntryRepository;
import edu.augustana.csc305.project.repository.UserRepository;
import edu.augustana.csc305.project.service.ManagerService;
import edu.augustana.csc305.project.service.NotificationService;
import edu.augustana.csc305.project.service.ShiftService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ManagerApplicationEmailTests {
    private final JobRepository jobs = mock(JobRepository.class);
    private final JobApplicationRepository applications = mock(JobApplicationRepository.class);
    private final EmploymentRepository employments = mock(EmploymentRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final TimeEntryRepository timeEntries = mock(TimeEntryRepository.class);
    private final ShiftRepository shifts = mock(ShiftRepository.class);
    private final ShiftService shiftService = mock(ShiftService.class);
    private final NotificationService notifications = mock(NotificationService.class);
    private final ManagerService service = new ManagerService(
            jobs, applications, employments, users, timeEntries, shifts, shiftService, notifications);

    private final ObjectId managerId = new ObjectId();
    private final ObjectId applicantId = new ObjectId();
    private final Job job = new Job(new ObjectId(), "Library Assistant", "Library", "");
    private final JobApplication application = new JobApplication(applicantId, job.getId(), "Interested");
    private final User applicant = new User(applicantId, "Alex Student", "alex@example.com", "hash");

    @BeforeEach
    void setUp() {
        job.setManagerId(managerId);
        when(jobs.findByManagerId(managerId)).thenReturn(List.of(job));
        when(applications.findByIdAndJobId(application.getId(), job.getId())).thenReturn(Optional.of(application));
        when(users.findById(applicantId)).thenReturn(Optional.of(applicant));
        when(applications.updateStatusIfCurrentStatusIn(any(), any(), anyList(), anyString())).thenReturn(true);
        when(employments.hasActiveEmploymentForUserAndJob(applicantId, job.getId())).thenReturn(true);
    }

    @Test
    void approvalEmailsTheApplicantAfterStatusIsPersisted() {
        service.reviewJobApplication(managerId, application.getId().toHexString(),
                JobApplication.STATUS_APPROVED, 1500);

        InOrder order = inOrder(applications, notifications);
        order.verify(applications).updateStatusIfCurrentStatusIn(
                application.getId(), job.getId(), List.of(JobApplication.STATUS_PENDING),
                JobApplication.STATUS_APPROVED);
        order.verify(notifications).sendEmail(eq("alex@example.com"),
                eq("Your cLockedIn application was approved"), contains("Library Assistant"));
    }

    @Test
    void rejectionEmailsTheApplicantAfterStatusIsPersisted() {
        service.reviewJobApplication(managerId, application.getId().toHexString(),
                JobApplication.STATUS_REJECTED, null);

        InOrder order = inOrder(applications, notifications);
        order.verify(applications).updateStatusIfCurrentStatusIn(
                application.getId(), job.getId(), List.of(JobApplication.STATUS_PENDING),
                JobApplication.STATUS_REJECTED);
        order.verify(notifications).sendEmail(eq("alex@example.com"),
                eq("Update on your cLockedIn application"), contains("Alex Student"));
    }

    @Test
    void waitlistDoesNotSendAnApprovalOrRejectionEmail() {
        service.reviewJobApplication(managerId, application.getId().toHexString(),
                JobApplication.STATUS_WAITLISTED, null);

        verify(applications).updateStatusIfCurrentStatusIn(
                application.getId(), job.getId(), List.of(JobApplication.STATUS_PENDING),
                JobApplication.STATUS_WAITLISTED);
        verifyNoInteractions(notifications);
    }

    @Test
    void failedStatusUpdateDoesNotSendEmail() {
        when(applications.updateStatusIfCurrentStatusIn(any(), any(), anyList(), anyString()))
                .thenReturn(false);

        assertThrows(ResponseStatusException.class, () -> service.reviewJobApplication(
                managerId, application.getId().toHexString(), JobApplication.STATUS_REJECTED, null));

        verifyNoInteractions(notifications);
    }

    @Test
    void mailFailureDoesNotUndoSuccessfulApplicationDecision() {
        doThrow(new IllegalStateException("smtp unavailable"))
                .when(notifications).sendEmail(anyString(), anyString(), anyString());

        assertDoesNotThrow(() -> service.reviewJobApplication(managerId,
                application.getId().toHexString(), JobApplication.STATUS_REJECTED, null));
        assertEquals(JobApplication.STATUS_REJECTED, application.getStatus());
    }
}
