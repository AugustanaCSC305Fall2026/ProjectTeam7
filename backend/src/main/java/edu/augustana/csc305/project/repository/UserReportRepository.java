package edu.augustana.csc305.project.repository;

import com.mongodb.client.MongoCollection;
import com.mongodb.client.MongoDatabase;
import com.mongodb.client.model.FindOneAndUpdateOptions;
import com.mongodb.client.model.Filters;
import com.mongodb.client.model.ReturnDocument;
import com.mongodb.client.model.Sorts;
import com.mongodb.client.model.Updates;
import edu.augustana.csc305.project.model.UserReport;
import edu.augustana.csc305.project.model.UserReportStatus;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.MongoDatabaseFactory;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Repository
public class UserReportRepository {
    private final MongoCollection<UserReport> reports;

    public UserReportRepository(MongoDatabaseFactory databaseFactory) {
        MongoDatabase database = databaseFactory.getMongoDatabase();
        reports = database.getCollection("userReports", UserReport.class);
    }

    public void store(UserReport report) {
        reports.insertOne(report);
    }

    public List<UserReport> findByManagerId(ObjectId managerId) {
        List<UserReport> results = new ArrayList<>();
        for (UserReport report : reports.find(Filters.eq("managerId", managerId))
                .sort(Sorts.descending("createdAt"))) {
            results.add(report);
        }
        return results;
    }

    public Optional<UserReport> findByIdAndManagerId(ObjectId reportId, ObjectId managerId) {
        UserReport report = reports.find(Filters.and(
                Filters.eq("_id", reportId),
                Filters.eq("managerId", managerId)
        )).first();
        return Optional.ofNullable(report);
    }

    public Optional<UserReport> updateStatusByIdAndManagerId(
            ObjectId reportId,
            ObjectId managerId,
            UserReportStatus status,
            String resolutionNote,
            Instant reviewedAt) {
        UserReport updated = reports.findOneAndUpdate(
                Filters.and(
                        Filters.eq("_id", reportId),
                        Filters.eq("managerId", managerId)
                ),
                Updates.combine(
                        Updates.set("status", status),
                        Updates.set("resolutionNote", resolutionNote),
                        Updates.set("reviewedAt", reviewedAt)
                ),
                new FindOneAndUpdateOptions().returnDocument(ReturnDocument.AFTER)
        );
        return Optional.ofNullable(updated);
    }
}
