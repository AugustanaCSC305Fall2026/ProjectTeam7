package edu.augustana.csc305.project;

import com.mongodb.MongoClientSettings;
import com.mongodb.client.MongoCollection;
import com.mongodb.client.MongoDatabase;
import com.mongodb.client.result.UpdateResult;
import edu.augustana.csc305.project.config.MongoCodecConfig;
import edu.augustana.csc305.project.model.Job;
import edu.augustana.csc305.project.model.JobApplication;
import edu.augustana.csc305.project.model.Questionnaire;
import edu.augustana.csc305.project.repository.JobRepository;
import org.bson.BsonDocument;
import org.bson.BsonDocumentReader;
import org.bson.BsonDocumentWriter;
import org.bson.codecs.DecoderContext;
import org.bson.codecs.EncoderContext;
import org.bson.conversions.Bson;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.mongodb.MongoDatabaseFactory;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class QuestionnaireMongoCodecTests {
    private final MongoClientSettings.Builder settings = MongoClientSettings.builder();

    QuestionnaireMongoCodecTests() {
        new MongoCodecConfig().pojoCodecCustomizer().customize(settings);
    }

    @Test
    void roundTripsNestedQuestionnaireAndApplicationSnapshot() {
        var question = new Questionnaire.Question("question-id", "When are you available?", true);
        var job = new Job(new ObjectId(), "Library assistant", "Library", "");
        job.setQuestionnaire(new Questionnaire("revision", List.of(question)));
        var storedJob = decode(Job.class, encode(Job.class, job));
        assertEquals("revision", storedJob.getQuestionnaire().getRevision());
        var storedQuestion = storedJob.getQuestionnaire().getQuestions().get(0);
        assertEquals("question-id", storedQuestion.getId());
        assertTrue(storedQuestion.isRequired());

        var application = new JobApplication(new ObjectId(), job.getId(), "Statement");
        application.setQuestionnaireRevision("revision");
        application.setQuestionnaireAnswers(List.of(new JobApplication.QuestionAnswer(storedQuestion, "Mondays")));
        var storedApplication = decode(JobApplication.class, encode(JobApplication.class, application));
        assertEquals("revision", storedApplication.getQuestionnaireRevision());
        assertEquals("When are you available?", storedApplication.getQuestionnaireAnswers().get(0)
                .getQuestion().getPrompt());
        assertEquals("Mondays", storedApplication.getQuestionnaireAnswers().get(0).getAnswer());
    }

    @Test
    void readsDocumentsWithoutQuestionnaireFields() {
        var job = decode(Job.class, BsonDocument.parse("{title:'Older job', acceptingApplications:true}"));
        assertNull(job.getQuestionnaire());
        var application = decode(JobApplication.class,
                BsonDocument.parse("{applicationStatement:'Older statement', status:'WAITLISTED'}"));
        assertNull(application.getQuestionnaireRevision());
        assertTrue(application.getQuestionnaireAnswers().isEmpty());
        assertEquals("Older statement", application.getApplicationStatement());
        assertEquals("WAITLISTED", application.getStatus());
    }

    @Test
    void replacesQuestionnaireUsingOneAssignmentAndRevisionScopedUpdate() {
        var databaseFactory = mock(MongoDatabaseFactory.class);
        var database = mock(MongoDatabase.class);
        @SuppressWarnings("unchecked")
        MongoCollection<Job> jobs = mock(MongoCollection.class);
        when(databaseFactory.getMongoDatabase()).thenReturn(database);
        when(database.getCollection("jobs", Job.class)).thenReturn(jobs);
        when(jobs.updateOne(any(Bson.class), any(Bson.class))).thenReturn(UpdateResult.acknowledged(1, 1L, null));
        var repository = new JobRepository(databaseFactory);
        var jobId = new ObjectId();
        var managerId = new ObjectId();

        assertTrue(repository.replaceQuestionnaire(jobId, managerId, "expected",
                new Questionnaire("replacement", List.of())));

        var filter = ArgumentCaptor.forClass(Bson.class);
        var update = ArgumentCaptor.forClass(Bson.class);
        verify(jobs).updateOne(filter.capture(), update.capture());
        var registry = settings.build().getCodecRegistry();
        assertEquals(BsonDocument.parse("""
                {"$and":[{"_id":{"$oid":"%s"}},{"managerId":{"$oid":"%s"}},{"questionnaire.revision":"expected"}]}
                """.formatted(jobId.toHexString(), managerId.toHexString())),
                filter.getValue().toBsonDocument(Job.class, registry));
        assertEquals(BsonDocument.parse("""
                {"$set":{"questionnaire":{"questions":[],"revision":"replacement"}}}
                """), update.getValue().toBsonDocument(Job.class, registry));
    }

    private <T> BsonDocument encode(Class<T> type, T value) {
        var document = new BsonDocument();
        settings.build().getCodecRegistry().get(type)
                .encode(new BsonDocumentWriter(document), value, EncoderContext.builder().build());
        return document;
    }

    private <T> T decode(Class<T> type, BsonDocument document) {
        return settings.build().getCodecRegistry().get(type)
                .decode(new BsonDocumentReader(document), DecoderContext.builder().build());
    }
}
