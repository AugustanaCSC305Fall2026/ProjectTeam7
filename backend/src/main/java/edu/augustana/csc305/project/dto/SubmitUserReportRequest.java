package edu.augustana.csc305.project.dto;

public record SubmitUserReportRequest(
        String reportedUserId,
        String jobId,
        String reason,
        String details
) {
}
