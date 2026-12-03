package edu.augustana.csc305.project.controller;

import edu.augustana.csc305.project.dto.ManagerUserReportDto;
import edu.augustana.csc305.project.dto.UpdateUserReportRequest;
import edu.augustana.csc305.project.security.AuthenticatedUser;
import edu.augustana.csc305.project.service.UserReportService;
import org.bson.types.ObjectId;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/manager/reports")
public class ManagerReportController {
    private final UserReportService userReportService;

    public ManagerReportController(UserReportService userReportService) {
        this.userReportService = userReportService;
    }

    @GetMapping
    public List<ManagerUserReportDto> getReports(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser) {
        return userReportService.getManagerReports(new ObjectId(authenticatedUser.id()));
    }

    @GetMapping("/{reportId}")
    public ManagerUserReportDto getReport(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable String reportId) {
        return userReportService.getManagerReport(
                new ObjectId(authenticatedUser.id()), reportId);
    }

    @PatchMapping("/{reportId}")
    public ManagerUserReportDto updateReport(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable String reportId,
            @RequestBody UpdateUserReportRequest request) {
        return userReportService.updateManagerReport(
                new ObjectId(authenticatedUser.id()), reportId, request);
    }
}
