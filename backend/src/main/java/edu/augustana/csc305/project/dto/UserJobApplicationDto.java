package edu.augustana.csc305.project.dto;

import java.time.Instant;

public record UserJobApplicationDto(
        String applicationId,
        String jobId,
        String jobTitle,
        String department,
        String applicationStatement,
        String status,
        Instant submittedAt
) {
}
