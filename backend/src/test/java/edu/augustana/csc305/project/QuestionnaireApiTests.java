package edu.augustana.csc305.project;

import edu.augustana.csc305.project.config.ApiPrefixConfig;
import edu.augustana.csc305.project.controller.JobApplicationController;
import edu.augustana.csc305.project.controller.ManagerController;
import edu.augustana.csc305.project.dto.JobApplicationDto;
import edu.augustana.csc305.project.dto.QuestionnaireDto;
import edu.augustana.csc305.project.dto.SubmitJobApplicationRequest;
import edu.augustana.csc305.project.exception.ApplicationFormException;
import edu.augustana.csc305.project.model.User;
import edu.augustana.csc305.project.security.JwtService;
import edu.augustana.csc305.project.security.SecurityConfig;
import edu.augustana.csc305.project.service.AvailabilityService;
import edu.augustana.csc305.project.service.CorrectionRequestService;
import edu.augustana.csc305.project.service.JobApplicationService;
import edu.augustana.csc305.project.service.ManagerMessagingService;
import edu.augustana.csc305.project.service.ManagerService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = {JobApplicationController.class, ManagerController.class}, properties = {
        "app.jwt.secret=c3Rvcnk3LWxvY2FsLXRlc3Qta2V5LW5vdC1wcm9kdWN0aW9u",
        "app.jwt.expiration=60000"
})
@Import({ApiPrefixConfig.class, SecurityConfig.class, JwtService.class, QuestionnaireApiTests.WebSecurity.class})
class QuestionnaireApiTests {
    private static final String MANAGER_QUESTIONNAIRE = "/api/v1/manager/job/questionnaire";
    private static final String MANAGER_APPLICATIONS = "/api/v1/manager/applications";
    private static final String EMPTY_QUESTIONNAIRE = """
            {"revision":"initial","questions":[]}
            """;

    @TestConfiguration(proxyBeanMethods = false)
    @EnableWebSecurity
    static class WebSecurity {
    }

    @Autowired
    private MockMvc mvc;
    @Autowired
    private JwtService jwtService;
    @MockitoBean
    private ManagerService managerService;
    @MockitoBean
    private ManagerMessagingService managerMessagingService;
    @MockitoBean
    private CorrectionRequestService correctionRequestService;
    @MockitoBean
    private AvailabilityService availabilityService;
    @MockitoBean
    private JobApplicationService jobApplicationService;

    @Test
    void questionnaireAndApplicantAnswersRequireManagerRole() throws Exception {
        mvc.perform(get(MANAGER_QUESTIONNAIRE)).andExpect(status().isUnauthorized());
        mvc.perform(put(MANAGER_QUESTIONNAIRE)
                        .contentType(MediaType.APPLICATION_JSON).content(EMPTY_QUESTIONNAIRE))
                .andExpect(status().isUnauthorized());

        String studentToken = token(new ObjectId(), "USER");
        mvc.perform(get(MANAGER_QUESTIONNAIRE).header(HttpHeaders.AUTHORIZATION, studentToken))
                .andExpect(status().isForbidden());
        mvc.perform(put(MANAGER_QUESTIONNAIRE).header(HttpHeaders.AUTHORIZATION, studentToken)
                        .contentType(MediaType.APPLICATION_JSON).content(EMPTY_QUESTIONNAIRE))
                .andExpect(status().isForbidden());
        mvc.perform(get(MANAGER_APPLICATIONS).header(HttpHeaders.AUTHORIZATION, studentToken))
                .andExpect(status().isForbidden());
        verifyNoInteractions(managerService);
    }

    @Test
    void passesAuthenticatedManagerIdentityToReadAndWrite() throws Exception {
        var managerId = new ObjectId();
        String authorization = token(managerId, "MANAGER");
        var input = new QuestionnaireDto("initial",
                List.of(new QuestionnaireDto.Question(null, "Available?", false)));
        when(managerService.getQuestionnaire(managerId))
                .thenReturn(new QuestionnaireDto("initial", List.of()));
        when(managerService.replaceQuestionnaire(managerId, input))
                .thenReturn(new QuestionnaireDto("saved",
                        List.of(new QuestionnaireDto.Question("issued-id", "Available?", false))));

        mvc.perform(get(MANAGER_QUESTIONNAIRE).header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.revision").value("initial"));
        mvc.perform(put(MANAGER_QUESTIONNAIRE).header(HttpHeaders.AUTHORIZATION, authorization)
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"revision":"initial","questions":[{"prompt":"Available?","required":false}]}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.revision").value("saved"));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "{\"prompt\":123,\"required\":true}",
            "{\"prompt\":\"Available?\",\"required\":1}"
    })
    void managerQuestionFieldsRequireJsonTextAndBoolean(String question) throws Exception {
        mvc.perform(put(MANAGER_QUESTIONNAIRE)
                        .header(HttpHeaders.AUTHORIZATION, token(new ObjectId(), "MANAGER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"revision\":\"initial\",\"questions\":[" + question + "]}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(managerService);
    }

    @Test
    void studentAnswerUsesJsonTextWithoutCoercion() throws Exception {
        var studentId = new ObjectId();
        var jobId = new ObjectId().toHexString();
        String authorization = token(studentId, "USER");
        mvc.perform(post("/api/v1/jobs/{jobId}/applications", jobId)
                        .header(HttpHeaders.AUTHORIZATION, authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"questionnaireRevision":"current","answers":[{"questionId":"first","answer":true}]}
                                """))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(jobApplicationService);

        when(jobApplicationService.applyToJob(studentId, jobId, new SubmitJobApplicationRequest(null,
                "current", List.of(new SubmitJobApplicationRequest.Answer("first", "true")))))
                .thenReturn(new JobApplicationDto("submitted", jobId, "", "PENDING"));
        mvc.perform(post("/api/v1/jobs/{jobId}/applications", jobId)
                        .header(HttpHeaders.AUTHORIZATION, authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"questionnaireRevision":"current","answers":[{"questionId":"first","answer":"true"}]}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value("submitted"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"ALREADY_APPLIED", "APPLICATIONS_CLOSED", "STALE_QUESTIONNAIRE"})
    void applicationConflictHasMachineReadableCode(String code) throws Exception {
        var studentId = new ObjectId();
        var jobId = new ObjectId().toHexString();
        when(jobApplicationService.applyToJob(studentId, jobId,
                new SubmitJobApplicationRequest("Statement only", null, null)))
                .thenThrow(new ApplicationFormException(HttpStatus.CONFLICT, code, "Test conflict"));

        mvc.perform(post("/api/v1/jobs/{jobId}/applications", jobId)
                        .header(HttpHeaders.AUTHORIZATION, token(studentId, "USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"applicationStatement\":\"Statement only\"}"))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value(code))
                .andExpect(jsonPath("$.detail").value("Test conflict"));
    }

    private String token(ObjectId id, String role) {
        return "Bearer " + jwtService.generateToken(
                new User(id, "Test", role, role + "@example.test", "", List.of(role)));
    }
}
