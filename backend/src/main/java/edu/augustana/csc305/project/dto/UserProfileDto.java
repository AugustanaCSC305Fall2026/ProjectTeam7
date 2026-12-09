package edu.augustana.csc305.project.dto;

import java.util.List;

public record UserProfileDto(
        String id,
        String firstName,
        String lastName,
        String email,
        List<String> roles,
        boolean shiftEmailNotifications
) { }
