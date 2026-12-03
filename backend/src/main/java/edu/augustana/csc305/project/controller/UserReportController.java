package edu.augustana.csc305.project.controller;

import edu.augustana.csc305.project.dto.ManagerUserReportDto;
import edu.augustana.csc305.project.dto.ReportJobContextDto;
import edu.augustana.csc305.project.dto.SubmitUserReportRequest;
import edu.augustana.csc305.project.security.AuthenticatedUser;
import edu.augustana.csc305.project.service.UserReportService;
import org.bson.types.ObjectId;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/reports")
public class UserReportController {
    private final UserReportService userReportService;

    public UserReportController(UserReportService userReportService) {
        this.userReportService = userReportService;
    }

    @GetMapping("/targets/{reportedUserId}/contexts")
    public List<ReportJobContextDto> getSharedContexts(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable String reportedUserId) {
        return userReportService.getSharedContexts(
                new ObjectId(authenticatedUser.id()), reportedUserId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ManagerUserReportDto submit(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @RequestBody SubmitUserReportRequest request) {
        return userReportService.submit(new ObjectId(authenticatedUser.id()), request);
    }
}
