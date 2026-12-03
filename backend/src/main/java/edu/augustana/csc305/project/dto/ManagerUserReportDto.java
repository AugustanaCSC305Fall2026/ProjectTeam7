package edu.augustana.csc305.project.dto;

import edu.augustana.csc305.project.model.UserReportStatus;

import java.time.Instant;

public record ManagerUserReportDto(
        String reportId,
        String reporterUserId,
        String reporterName,
        String reportedUserId,
        String reportedUserName,
        String jobId,
        String jobTitle,
        String reason,
        String details,
        UserReportStatus status,
        Instant createdAt,
        Instant reviewedAt,
        String resolutionNote
) {
}
