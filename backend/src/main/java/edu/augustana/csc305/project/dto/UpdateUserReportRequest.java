package edu.augustana.csc305.project.dto;

import edu.augustana.csc305.project.model.UserReportStatus;

public record UpdateUserReportRequest(
        UserReportStatus status,
        String resolutionNote
) {
}
