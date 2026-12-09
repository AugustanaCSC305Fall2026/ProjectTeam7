package edu.augustana.csc305.project;

import edu.augustana.csc305.project.service.NotificationService;
import org.junit.jupiter.api.Test;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.mockito.ArgumentCaptor;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class NotificationServiceTests {
    private final JavaMailSender mailSender = mock(JavaMailSender.class);

    @Test
    void sendsMessageWithConfiguredSender() {
        NotificationService service = new NotificationService(mailSender, "sender@example.com", "secret");

        service.sendEmail("recipient@example.com", "Subject", "Body");

        ArgumentCaptor<SimpleMailMessage> captor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender).send(captor.capture());
        SimpleMailMessage message = captor.getValue();
        assertEquals("sender@example.com", message.getFrom());
        assertEquals("recipient@example.com", message.getTo()[0]);
        assertEquals("Subject", message.getSubject());
        assertEquals("Body", message.getText());
    }

    @Test
    void missingCredentialsSkipDeliveryWithoutThrowing() {
        NotificationService service = new NotificationService(mailSender, "", "");

        assertDoesNotThrow(() -> service.sendEmail("recipient@example.com", "Subject", "Body"));

        verify(mailSender, never()).send(any(SimpleMailMessage.class));
    }

    @Test
    void smtpFailureDoesNotEscapeNotificationService() {
        doThrow(new IllegalStateException("smtp unavailable"))
                .when(mailSender).send(any(SimpleMailMessage.class));
        NotificationService service = new NotificationService(mailSender, "sender@example.com", "secret");

        assertDoesNotThrow(() -> service.sendEmail("recipient@example.com", "Subject", "Body"));
    }
}
