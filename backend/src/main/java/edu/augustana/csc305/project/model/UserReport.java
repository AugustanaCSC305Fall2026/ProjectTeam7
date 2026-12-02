package edu.augustana.csc305.project.model;

import org.bson.types.ObjectId;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "userReports")
public class UserReport {
    @Id
    private ObjectId id;
    private ObjectId reporterUserId;
    private ObjectId reportedUserId;
    private ObjectId jobId;
    /** Manager assigned to this report when it was submitted. */
    private ObjectId managerId;
    private String reason;
    private String details;
    private UserReportStatus status;
    private Instant createdAt;
    private Instant reviewedAt;
    private String resolutionNote;

    public UserReport() {
    }

    public ObjectId getId() { return id; }
    public void setId(ObjectId id) { this.id = id; }

    public ObjectId getReporterUserId() { return reporterUserId; }
    public void setReporterUserId(ObjectId reporterUserId) { this.reporterUserId = reporterUserId; }

    public ObjectId getReportedUserId() { return reportedUserId; }
    public void setReportedUserId(ObjectId reportedUserId) { this.reportedUserId = reportedUserId; }

    public ObjectId getJobId() { return jobId; }
    public void setJobId(ObjectId jobId) { this.jobId = jobId; }

    public ObjectId getManagerId() { return managerId; }
    public void setManagerId(ObjectId managerId) { this.managerId = managerId; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public String getDetails() { return details; }
    public void setDetails(String details) { this.details = details; }

    public UserReportStatus getStatus() { return status; }
    public void setStatus(UserReportStatus status) { this.status = status; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(Instant reviewedAt) { this.reviewedAt = reviewedAt; }

    public String getResolutionNote() { return resolutionNote; }
    public void setResolutionNote(String resolutionNote) { this.resolutionNote = resolutionNote; }
}
