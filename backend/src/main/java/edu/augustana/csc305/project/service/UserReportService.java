package edu.augustana.csc305.project.service;

import edu.augustana.csc305.project.dto.ManagerUserReportDto;
import edu.augustana.csc305.project.dto.ReportJobContextDto;
import edu.augustana.csc305.project.dto.SubmitUserReportRequest;
import edu.augustana.csc305.project.dto.UpdateUserReportRequest;
import edu.augustana.csc305.project.model.Employment;
import edu.augustana.csc305.project.model.Job;
import edu.augustana.csc305.project.model.User;
import edu.augustana.csc305.project.model.UserReport;
import edu.augustana.csc305.project.model.UserReportStatus;
import edu.augustana.csc305.project.repository.EmploymentRepository;
import edu.augustana.csc305.project.repository.JobRepository;
import edu.augustana.csc305.project.repository.UserReportRepository;
import edu.augustana.csc305.project.repository.UserRepository;
import org.bson.types.ObjectId;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class UserReportService {
    private static final Logger logger = LoggerFactory.getLogger(UserReportService.class);
    private static final int REASON_MAX_LENGTH = 120;
    private static final int DETAILS_MAX_LENGTH = 5000;
    private static final int RESOLUTION_NOTE_MAX_LENGTH = 2000;

    private final UserRepository userRepository;
    private final EmploymentRepository employmentRepository;
    private final JobRepository jobRepository;
    private final UserReportRepository userReportRepository;
    private final NotificationService notificationService;

    public UserReportService(
            UserRepository userRepository,
            EmploymentRepository employmentRepository,
            JobRepository jobRepository,
            UserReportRepository userReportRepository,
            NotificationService notificationService) {
        this.userRepository = userRepository;
        this.employmentRepository = employmentRepository;
        this.jobRepository = jobRepository;
        this.userReportRepository = userReportRepository;
        this.notificationService = notificationService;
    }

    public List<ReportJobContextDto> getSharedContexts(ObjectId reporterId, String reportedUserId) {
        ObjectId targetId = parseId(reportedUserId, "reportedUserId");
        User reporter = findUser(reporterId, "REPORTER_NOT_FOUND");
        User target = findUser(targetId, "REPORTED_USER_NOT_FOUND");
        if (reporterId.equals(targetId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CANNOT_REPORT_SELF");
        }
        validateCoworkerTarget(reporter, target);

        List<SharedContext> contexts = findSharedContexts(reporterId, targetId);
        if (contexts.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "TARGET_NOT_COWORKER");
        }

        // The messaging contact list labels a person as Manager if they manage any
        // shared job, even if they also have another shared employment.
        if (contexts.stream().anyMatch(context -> targetId.equals(context.job().getManagerId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "TARGET_NOT_COWORKER");
        }

        return contexts.stream()
                .map(context -> new ReportJobContextDto(
                        context.job().getId().toHexString(),
                        context.job().getTitle(),
                        context.managerName()))
                .toList();
    }

    public ManagerUserReportDto submit(ObjectId reporterId, SubmitUserReportRequest request) {
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "REPORT_REQUEST_REQUIRED");
        }

        ObjectId targetId = parseId(request.reportedUserId(), "reportedUserId");
        ObjectId jobId = parseId(request.jobId(), "jobId");
        User reporter = findUser(reporterId, "REPORTER_NOT_FOUND");
        User target = findUser(targetId, "REPORTED_USER_NOT_FOUND");
        validateCoworkerTarget(reporter, target);

        if (reporterId.equals(targetId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CANNOT_REPORT_SELF");
        }

        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "JOB_NOT_FOUND"));

        if (!employmentRepository.hasActiveEmploymentForUserAndJob(reporterId, jobId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "REPORTER_NOT_ACTIVE_IN_JOB");
        }
        if (!employmentRepository.hasActiveEmploymentForUserAndJob(targetId, jobId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "REPORTED_USER_NOT_ACTIVE_IN_JOB");
        }

        List<SharedContext> sharedContexts = findSharedContexts(reporterId, targetId);
        if (sharedContexts.stream().anyMatch(context -> targetId.equals(context.job().getManagerId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "TARGET_NOT_COWORKER");
        }

        ObjectId managerId = job.getManagerId();
        if (managerId == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "JOB_HAS_NO_MANAGER");
        }
        User manager = userRepository.findById(managerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "JOB_MANAGER_NOT_FOUND"));
        if (!manager.getRoles().contains("MANAGER")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "JOB_MANAGER_NOT_VALID");
        }

        // Require that the selected job is one of the reportable contexts, including
        // the shared-contact relationship checks above.
        if (sharedContexts.stream().noneMatch(context -> context.job().getId().equals(jobId))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "JOB_NOT_SHARED_WITH_COWORKER");
        }

        String reason = validateText(request.reason(), "reason", REASON_MAX_LENGTH);
        String details = validateText(request.details(), "details", DETAILS_MAX_LENGTH);

        UserReport report = new UserReport();
        report.setReporterUserId(reporterId);
        report.setReportedUserId(targetId);
        report.setJobId(jobId);
        report.setManagerId(managerId);
        report.setReason(reason);
        report.setDetails(details);
        report.setStatus(UserReportStatus.TO_BE_ADDRESSED);
        report.setCreatedAt(Instant.now());
        userReportRepository.store(report);
        sendManagerReportAlert(manager, job);

        return toManagerDto(report);
    }

    private void sendManagerReportAlert(User manager, Job job) {
        String managerEmail = manager.getEmail();
        if (managerEmail == null || managerEmail.isBlank()) {
            logger.warn("Report alert email was not sent because the responsible manager has no email address.");
            return;
        }

        String jobTitle = job.getTitle() == null || job.getTitle().isBlank()
                ? "a job"
                : job.getTitle();
        String managerName = displayName(manager);
        String subject = "New employee report submitted - cLockedIn";
        String body = "Hello " + managerName + ",\n\n"
                + "A new employee report has been submitted for " + jobTitle + ".\n\n"
                + "Please sign in to cLockedIn and open the Reports section to review it.\n\n"
                + "Thank you,\ncLockedIn";
        try {
            notificationService.sendEmail(managerEmail, subject, body);
        } catch (RuntimeException exception) {
            // The report has already been durably stored; mail is an alert only.
            logger.warn("Report was saved, but the responsible manager alert email could not be sent.");
        }
    }

    public List<ManagerUserReportDto> getManagerReports(ObjectId managerId) {
        return userReportRepository.findByManagerId(managerId).stream()
                .map(this::toManagerDto)
                .toList();
    }

    public ManagerUserReportDto getManagerReport(ObjectId managerId, String reportId) {
        ObjectId parsedReportId = parseId(reportId, "reportId");
        UserReport report = userReportRepository.findByIdAndManagerId(parsedReportId, managerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "REPORT_NOT_FOUND"));
        return toManagerDto(report);
    }

    public ManagerUserReportDto updateManagerReport(
            ObjectId managerId,
            String reportId,
            UpdateUserReportRequest request) {
        if (request == null || request.status() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "REPORT_STATUS_REQUIRED");
        }
        if (request.status() == UserReportStatus.TO_BE_ADDRESSED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "INVALID_REVIEW_STATUS");
        }

        String note = optionalText(request.resolutionNote(), RESOLUTION_NOTE_MAX_LENGTH);
        ObjectId parsedReportId = parseId(reportId, "reportId");
        UserReport updated = userReportRepository.updateStatusByIdAndManagerId(
                        parsedReportId, managerId, request.status(), note, Instant.now())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "REPORT_NOT_FOUND"));
        return toManagerDto(updated);
    }

    private List<SharedContext> findSharedContexts(ObjectId reporterId, ObjectId targetId) {
        Map<ObjectId, SharedContext> contexts = new LinkedHashMap<>();
        for (Employment reporterEmployment : employmentRepository.findByUserId(reporterId)) {
            if (!reporterEmployment.isActive()) {
                continue;
            }
            ObjectId jobId = reporterEmployment.getJobId();
            if (!employmentRepository.hasActiveEmploymentForUserAndJob(targetId, jobId)) {
                continue;
            }

            Job job = jobRepository.findById(jobId).orElse(null);
            if (job == null) {
                continue;
            }
            String managerName = "No manager assigned";
            if (job.getManagerId() != null) {
                User manager = userRepository.findById(job.getManagerId()).orElse(null);
                if (manager != null) {
                    managerName = displayName(manager);
                }
            }
            contexts.putIfAbsent(jobId, new SharedContext(job, managerName));
        }
        return new ArrayList<>(contexts.values());
    }

    private void validateCoworkerTarget(User reporter, User target) {
        if (!isEmployee(reporter)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "REPORTER_NOT_EMPLOYEE");
        }
        if (!isEmployee(target)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "TARGET_NOT_COWORKER");
        }
    }

    private boolean isEmployee(User user) {
        return user.getRoles().contains("USER")
                && !user.getRoles().contains("MANAGER")
                && !user.getRoles().contains("ADMIN");
    }

    private User findUser(ObjectId userId, String errorCode) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, errorCode));
    }

    private ManagerUserReportDto toManagerDto(UserReport report) {
        String reporterName = userRepository.findById(report.getReporterUserId())
                .map(UserReportService::displayName)
                .orElse("Unknown user");
        String reportedName = userRepository.findById(report.getReportedUserId())
                .map(UserReportService::displayName)
                .orElse("Unknown user");
        String jobTitle = jobRepository.findById(report.getJobId())
                .map(job -> job.getTitle() == null ? "Unknown job" : job.getTitle())
                .orElse("Unknown job");

        return new ManagerUserReportDto(
                report.getId() == null ? null : report.getId().toHexString(),
                report.getReporterUserId().toHexString(),
                reporterName,
                report.getReportedUserId().toHexString(),
                reportedName,
                report.getJobId().toHexString(),
                jobTitle,
                report.getReason(),
                report.getDetails(),
                report.getStatus(),
                report.getCreatedAt(),
                report.getReviewedAt(),
                report.getResolutionNote());
    }

    private static String displayName(User user) {
        if (user.getName() != null && !user.getName().isBlank()) {
            return user.getName();
        }
        String firstName = user.getFirstName() == null ? "" : user.getFirstName();
        String lastName = user.getLastName() == null ? "" : user.getLastName();
        String fullName = (firstName + " " + lastName).trim();
        return fullName.isBlank() ? "Unknown user" : fullName;
    }

    private static String validateText(String value, String field, int maxLength) {
        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field.toUpperCase() + "_REQUIRED");
        }
        String trimmed = value.trim();
        if (trimmed.length() > maxLength) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field.toUpperCase() + "_TOO_LONG");
        }
        return trimmed;
    }

    private static String optionalText(String value, int maxLength) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String trimmed = value.trim();
        if (trimmed.length() > maxLength) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "RESOLUTION_NOTE_TOO_LONG");
        }
        return trimmed;
    }

    private static ObjectId parseId(String value, String field) {
        if (value == null || !ObjectId.isValid(value)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    field.toUpperCase() + "_MUST_BE_VALID");
        }
        return new ObjectId(value);
    }

    private record SharedContext(Job job, String managerName) {
    }
}
