package edu.augustana.csc305.project.dto;

public record ChangePasswordRequest(String currentPassword, String newPassword) { }
