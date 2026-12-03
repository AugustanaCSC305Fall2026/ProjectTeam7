package edu.augustana.csc305.project.repository;

import com.mongodb.client.MongoCollection;
import com.mongodb.client.MongoDatabase;
import com.mongodb.client.model.Filters;
import com.mongodb.client.model.Updates;
import edu.augustana.csc305.project.model.Job;
import edu.augustana.csc305.project.model.Questionnaire;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.MongoDatabaseFactory;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Repository
public class JobRepository {
    private final MongoCollection<Job> jobs;

    public JobRepository(MongoDatabaseFactory databaseFactory) {
        MongoDatabase database = databaseFactory.getMongoDatabase();
        jobs = database.getCollection("jobs", Job.class);
    }

    public List<Job> findAll() {
        List<Job> results = new ArrayList<>();

        for (Job job : jobs.find()) {
            results.add(job);
        }

        return results;
    }

    public List<Job> findAcceptingApplications() {
        List<Job> results = new ArrayList<>();

        for (Job job : jobs.find(
                Filters.eq("acceptingApplications", true))) {
            results.add(job);
        }

        return results;
    }

    public Optional<Job> findById(ObjectId id) {
        Job job = jobs.find(Filters.eq("_id", id)).first();
        return Optional.ofNullable(job);
    }

    public List<Job> findByManagerId(ObjectId managerId) {
        List<Job> results = new ArrayList<>();

        for (Job job : jobs.find(Filters.eq("managerId", managerId))) {
            results.add(job);
        }

        return results;
    }

    public void storeJob(Job job) {
        jobs.insertOne(job);
    }

    public void assignManager(ObjectId jobId, ObjectId managerId) {
        jobs.updateOne(
                Filters.eq("_id", jobId),
                Updates.set("managerId", managerId)
        );
    }

    public boolean setAcceptingApplications(
            ObjectId jobId,
            boolean acceptingApplications) {
        return jobs.updateOne(
                Filters.eq("_id", jobId),
                Updates.set("acceptingApplications", acceptingApplications)
        ).getMatchedCount() == 1;
    }

    public boolean replaceQuestionnaire(
            ObjectId jobId, ObjectId managerId, String storedRevision, Questionnaire questionnaire) {
        return jobs.updateOne(
                Filters.and(
                        Filters.eq("_id", jobId),
                        Filters.eq("managerId", managerId),
                        Filters.eq("questionnaire.revision", storedRevision)),
                Updates.set("questionnaire", questionnaire)
        ).getMatchedCount() == 1;
    }
}
