package edu.augustana.csc305.project.service;

import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class NotificationService {
    private static final Logger logger = LoggerFactory.getLogger(NotificationService.class);

    private final JavaMailSender mailSender;
    private final String senderAddress;
    private final String senderPassword;

    public NotificationService(
            JavaMailSender mailSender,
            @Value("${spring.mail.username:}") String senderAddress,
            @Value("${spring.mail.password:}") String senderPassword) {
        this.mailSender = mailSender;
        this.senderAddress = senderAddress == null ? "" : senderAddress.trim();
        this.senderPassword = senderPassword == null ? "" : senderPassword;
    }

    public void sendEmail(
            String to,
            String subject,
            String body) {

        if (to == null || to.isBlank()) {
            logger.warn("Email was not sent because the recipient address is missing.");
            return;
        }
        if (senderAddress.isBlank() || senderPassword.isBlank()) {
            logger.warn("Email was not sent because EMAIL_USERNAME or EMAIL_PASSWORD is not configured.");
            return;
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(senderAddress);
        message.setTo(to.trim());
        message.setSubject(subject);
        message.setText(body);

        try {
            mailSender.send(message);
        } catch (RuntimeException exception) {
            // Email is a best-effort side effect. Never let SMTP failures undo
            // a business change that has already been saved.
            logger.warn("Email delivery failed; the related action remains saved.");
        }
    }
}
