package edu.augustana.csc305.project.service;

import edu.augustana.csc305.project.dto.AvailabilityRequest;
import edu.augustana.csc305.project.dto.AvailabilityResponse;
import edu.augustana.csc305.project.dto.AvailabilityWindowDto;
import edu.augustana.csc305.project.model.Availability;
import edu.augustana.csc305.project.repository.AvailabilityRepository;
import org.bson.types.ObjectId;
import org.springframework.stereotype.Service;
import edu.augustana.csc305.project.dto.SupervisorAvailabilityDto;
import edu.augustana.csc305.project.model.User;
import edu.augustana.csc305.project.repository.UserRepository;
import java.util.Map;
import java.util.stream.Collectors;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Comparator;
import java.util.List;

@Service
public class AvailabilityService {
    private final AvailabilityRepository repository;
    private final UserRepository userRepository;

    public AvailabilityService(
            AvailabilityRepository repository,
            UserRepository userRepository
    ) {
        this.repository = repository;
        this.userRepository = userRepository;
    }

    public AvailabilityResponse getForUser(ObjectId userId) {
        List<AvailabilityWindowDto> windows = repository.findByUserId(userId).stream()
                .sorted(Comparator.comparing(Availability::getDate,
                                Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(Availability::getStartTime))
                .map(window -> new AvailabilityWindowDto(
                        window.getDate(), window.getStartTime(), window.getEndTime()))
                .toList();
        return new AvailabilityResponse(userId.toHexString(), windows);
    }

    public List<SupervisorAvailabilityDto> getAllForSupervisor() {
    Map<ObjectId, List<Availability>> byUser = repository.findAll().stream()
            .filter(window -> isValidDate(window.getDate()))
            .collect(Collectors.groupingBy(Availability::getUserId));

    return byUser.entrySet().stream()
            .map(entry -> {
                ObjectId userId = entry.getKey();
                User user = userRepository.findById(userId).orElse(null);

                String employeeName = user == null ? "" : user.getName();
                if (employeeName == null || employeeName.isBlank()) {
                    String firstName = user == null || user.getFirstName() == null
                            ? "" : user.getFirstName();
                    String lastName = user == null || user.getLastName() == null
                            ? "" : user.getLastName();
                    employeeName = (firstName + " " + lastName).trim();
                }
                if (employeeName.isBlank()) {
                    employeeName = "Unknown employee";
                }

                List<AvailabilityWindowDto> windows = entry.getValue().stream()
                        .sorted(Comparator.comparing(Availability::getDate)
                                .thenComparing(Availability::getStartTime))
                        .map(window -> new AvailabilityWindowDto(
                                window.getDate(),
                                window.getStartTime(),
                                window.getEndTime()))
                        .toList();

                return new SupervisorAvailabilityDto(
                        userId.toHexString(), employeeName, windows);
            })
            .sorted(Comparator.comparing(
                    SupervisorAvailabilityDto::employeeName,
                    String.CASE_INSENSITIVE_ORDER))
            .toList();
}

    public AvailabilityResponse replaceForUser(ObjectId userId, AvailabilityRequest request) {
        if (request == null || request.windows() == null) {
            throw new IllegalArgumentException("Availability windows are required");
        }

        List<Availability> windows = request.windows().stream().map(window -> {
            if (window == null || window.date() == null
                    || window.startTime() == null || window.endTime() == null) {
                throw new IllegalArgumentException("Each availability window needs a date and start/end time");
            }

            LocalDate date = parseDate(window.date());
            LocalTime start = parseTime(window.startTime());
            LocalTime end = parseTime(window.endTime());
            if (!end.isAfter(start)) {
                throw new IllegalArgumentException("Availability end time must be after start time");
            }

            return new Availability(new ObjectId(), userId, date.toString(),
                    start.toString(), end.toString());
        }).toList();

        repository.replaceForUser(userId, windows);
        return getForUser(userId);
    }

    private LocalDate parseDate(String value) {
        try {
            return LocalDate.parse(value.trim());
        } catch (Exception exception) {
            throw new IllegalArgumentException("Dates must use YYYY-MM-DD format");
        }
    }

    private boolean isValidDate(String value) {
        if (value == null) {
            return false;
        }
        try {
            LocalDate.parse(value);
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    private LocalTime parseTime(String value) {
        try {
            return LocalTime.parse(value);
        } catch (Exception exception) {
            throw new IllegalArgumentException("Times must use HH:mm format");
        }
    }
}
