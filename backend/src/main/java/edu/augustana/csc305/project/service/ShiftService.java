package edu.augustana.csc305.project.service;

import edu.augustana.csc305.project.dto.OpenShiftDto;
import edu.augustana.csc305.project.dto.ShiftDto;
import edu.augustana.csc305.project.exception.ShiftException;
import edu.augustana.csc305.project.model.*;
import edu.augustana.csc305.project.repository.EmploymentRepository;
import edu.augustana.csc305.project.repository.JobRepository;
import edu.augustana.csc305.project.repository.ShiftRepository;
import edu.augustana.csc305.project.repository.UserRepository;
import org.bson.types.ObjectId;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import edu.augustana.csc305.project.dto.CreateShiftRequestDto;

import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Service
public class ShiftService {

    private static final Logger logger = LoggerFactory.getLogger(ShiftService.class);

    private final ShiftRepository shiftRepository;
    private final EmploymentRepository employmentRepository;
    private final JobRepository jobRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;


    public ShiftService(ShiftRepository shiftRepository, EmploymentRepository employmentRepository,
                        JobRepository jobRepository, NotificationService notificationService, UserRepository userRepository) {

        this.shiftRepository = shiftRepository;
        this.employmentRepository = employmentRepository;
        this.jobRepository = jobRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    public Shift createShift(
            CreateShiftRequestDto request,
            ObjectId supervisorId) {

        if (request == null
                || request.startAt() == null
                || request.endAt() == null
                || !request.endAt().isAfter(request.startAt())) {
            throw new ShiftException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "INVALID_RANGE"
            );
        }

        if (request.jobId() == null || !ObjectId.isValid(request.jobId())) {
            throw new ShiftException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "INVALID_JOB_ID"
            );
        }

        ObjectId jobId = new ObjectId(request.jobId());

        jobRepository.findById(jobId)
                .orElseThrow(() -> new ShiftException(
                        HttpStatus.NOT_FOUND,
                        "JOB_NOT_FOUND"
                ));

        ObjectId employmentId = null;
        String submittedEmploymentId = request.employmentId();

        if (submittedEmploymentId != null
                && !submittedEmploymentId.isBlank()) {
            if (!ObjectId.isValid(submittedEmploymentId)) {
                throw new ShiftException(
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "INVALID_EMPLOYMENT_ID"
                );
            }

            employmentId = new ObjectId(submittedEmploymentId);

            Employment employment = employmentRepository.findById(employmentId)
                    .orElseThrow(() -> new ShiftException(
                            HttpStatus.NOT_FOUND,
                            "EMPLOYMENT_NOT_FOUND"
                    ));

            if (!employment.isActive()) {
                throw new ShiftException(
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "INACTIVE_EMPLOYMENT"
                );
            }

            if (!jobId.equals(employment.getJobId())) {
                throw new ShiftException(
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "EMPLOYMENT_JOB_MISMATCH"
                );
            }

            if (shiftRepository.hasConflictingShift(
                    employmentId,
                    request.startAt(),
                    request.endAt())) {
                throw new ShiftException(
                        HttpStatus.CONFLICT,
                        "OVERLAPPING_SHIFT"
                );
            }
        }

        Shift shift = new Shift(
                new ObjectId(),
                employmentId,
                jobId,
                request.startAt(),
                request.endAt(),
                ShiftStatus.SCHEDULED,
                request.note(),
                null,
                supervisorId
        );

        shiftRepository.storeShift(shift);

        if (employmentId != null) {
            Employment employment = employmentRepository.findById(employmentId).orElse(null);
            if (employment != null) {
                User user = userRepository.findById(employment.getUserId()).orElse(null);
                if (user != null && user.getEmail() != null && !user.getEmail().isBlank()) {
                    try {
                        notificationService.sendEmail(user.getEmail(), "New Shift Assigned",
                                "You have been assigned a new shift from "
                                        + shift.getStartAt() + " to " + shift.getEndAt() + ".");
                    } catch (RuntimeException exception) {
                        logger.warn("Could not email assigned-shift notification to user {}",
                                user.getId(), exception);
                    }
                }
            }
        }

        return shift;
    }

    public Shift offerShift(
            ObjectId shiftId,
            ObjectId userId,
            String reason) {

        Shift shift = shiftRepository.findById(shiftId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Shift does not exist"));

        Employment employment = employmentRepository
                .findByIdAndUserId(shift.getEmploymentId(), userId)
                .orElseThrow(() ->
                        new ShiftException(
                                HttpStatus.FORBIDDEN,
                                "NOT_YOUR_SHIFT"
                        ));

        if (shift.hasStarted()) {
            throw new ShiftException(
                    HttpStatus.CONFLICT,
                    "SHIFT_ALREADY_STARTED"
            );
        }

        if (shift.getStatus() == ShiftStatus.OFFERED) {
            throw new ShiftException(
                    HttpStatus.CONFLICT,
                    "ALREADY_OFFERED"
            );
        }

        ShiftOffer offer = new ShiftOffer(
                employment.getId(),
                Instant.now(),
                reason,
                null,
                null
        );

        shift.setOffer(offer);
        shift.setStatus(ShiftStatus.OFFERED);

        shiftRepository.updateShift(shift);

        Job job = jobRepository.findById(shift.getJobId()).orElse(null);
        if (job == null) {
            logger.warn("Cannot notify coworkers about offered shift {}: job {} was not found",
                    shift.getId(), shift.getJobId());
            return shift;
        }

        Set<ObjectId> notifiedUserIds = new HashSet<>();
        for (Employment coworker : employmentRepository.findActiveByJobId(shift.getJobId())) {
            if (coworker.getUserId().equals(userId)
                    || !isEligibleForOfferedShift(coworker, shift)
                    || !notifiedUserIds.add(coworker.getUserId())) {
                continue;
            }

            User coworkerUser = userRepository.findById(coworker.getUserId()).orElse(null);
            if (coworkerUser == null
                    || !coworkerUser.isShiftEmailNotifications()
                    || coworkerUser.getEmail() == null
                    || coworkerUser.getEmail().isBlank()) {
                continue;
            }

            String start = DateTimeFormatter.ISO_OFFSET_DATE_TIME
                    .withZone(ZoneOffset.UTC).format(shift.getStartAt());
            String end = DateTimeFormatter.ISO_OFFSET_DATE_TIME
                    .withZone(ZoneOffset.UTC).format(shift.getEndAt());
            try {
                notificationService.sendEmail(
                        coworkerUser.getEmail(),
                        "Open Shift Available: " + job.getTitle(),
                        "An employee has offered a shift for " + job.getTitle() + ".\n"
                                + "Shift: " + start + " to " + end + " (UTC).\n"
                                + "Open the app's Shifts page to see whether it is available for you to claim.");
            } catch (RuntimeException exception) {
                logger.warn("Could not send offered-shift notification to user {} for shift {}",
                        coworkerUser.getId(), shift.getId(), exception);
            }
        }

        return shift;
    }

    private boolean isEligibleForOfferedShift(Employment employment, Shift offeredShift) {
        if (!employment.isActive()) {
            return false;
        }
        for (Shift existingShift : shiftRepository.findByEmploymentId(employment.getId())) {
            if (existingShift.getStatus() != ShiftStatus.CANCELLED
                    && existingShift.getStartAt().isBefore(offeredShift.getEndAt())
                    && existingShift.getEndAt().isAfter(offeredShift.getStartAt())) {
                return false;
            }
        }
        return true;
    }

    public Shift withdrawOffer(
            ObjectId shiftId,
            ObjectId userId) {

        Shift shift = shiftRepository.findById(shiftId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Shift does not exist"));

        employmentRepository
                .findByIdAndUserId(shift.getEmploymentId(), userId)
                .orElseThrow(() ->
                        new ShiftException(
                                HttpStatus.FORBIDDEN,
                                "NOT_YOUR_SHIFT"
                        ));

        if (shift.getOffer() != null
                && shift.getOffer().getClaimedByEmploymentId() != null) {

            throw new ShiftException(
                    HttpStatus.CONFLICT,
                    "OFFER_ALREADY_CLAIMED"
            );
        }

        if (shift.getStatus() != ShiftStatus.OFFERED) {
            throw new ShiftException(
                    HttpStatus.CONFLICT,
                    "SHIFT_NOT_OFFERED"
            );
        }

        shift.setOffer(null);
        shift.setStatus(ShiftStatus.SCHEDULED);

        shiftRepository.updateShift(shift);

        return shift;
    }

    public List<OpenShiftDto> getOpenShifts(
            ObjectId userId,
            Instant from,
            Instant to) {

        List<Employment> userEmployments =
                employmentRepository.findByUserId(userId);

        List<OpenShiftDto> openShifts = new ArrayList<>();

        for (Shift shift :
                shiftRepository.findOfferedShiftsBetween(from, to)) {

            // Do not show the user's own offered shift.
            boolean ownShift = false;

            for (Employment employment : userEmployments) {
                if (shift.getOffer() != null
                        && employment.getId().equals(
                        shift.getOffer().getOfferedByEmploymentId())) {

                    ownShift = true;
                    break;
                }
            }

            if (ownShift) {
                continue;
            }

            // Find an active employment for the same job.
            Employment matchingEmployment = null;

            for (Employment employment : userEmployments) {
                if (employment.isActive()
                        && employment.getJobId().equals(
                        shift.getJobId())) {

                    matchingEmployment = employment;
                    break;
                }
            }

            if (matchingEmployment == null) {
                continue;
            }

            boolean eligible = true;

            for (Shift existingShift :
                    shiftRepository.findByEmploymentId(
                            matchingEmployment.getId())) {

                if (existingShift.getStatus() != ShiftStatus.CANCELLED
                        && existingShift.getStartAt()
                        .isBefore(shift.getEndAt())
                        && existingShift.getEndAt()
                        .isAfter(shift.getStartAt())) {

                    eligible = false;
                    break;
                }
            }

            Job job = jobRepository.findById(shift.getJobId())
                    .orElseThrow(() ->
                            new IllegalStateException(
                                    "Shift refers to a job that does not exist"
                            ));

            String reason = shift.getOffer() == null
                    ? null
                    : shift.getOffer().getReason();

            openShifts.add(new OpenShiftDto(
                    shift.getId().toHexString(),
                    shift.getJobId().toHexString(),
                    job.getTitle(),
                    shift.getStartAt(),
                    shift.getEndAt(),
                    reason,
                    eligible
            ));
        }

        return openShifts;
    }

    public Shift claimShift(
            ObjectId shiftId,
            ObjectId employmentId,
            ObjectId userId) {

        Shift shift = shiftRepository.findById(shiftId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Shift does not exist"));

        if (shift.getStatus() != ShiftStatus.OFFERED
                || shift.getOffer() == null) {

            throw new ShiftException(
                    HttpStatus.CONFLICT,
                    "SHIFT_ALREADY_CLAIMED"
            );
        }

        Employment employment = employmentRepository
                .findByIdAndUserId(employmentId, userId)
                .orElseThrow(() ->
                        new ShiftException(
                                HttpStatus.FORBIDDEN,
                                "WRONG_JOB"
                        ));

        if (!employment.isActive()
                || !employment.getJobId().equals(shift.getJobId())) {

            throw new ShiftException(
                    HttpStatus.FORBIDDEN,
                    "WRONG_JOB"
            );
        }

        if (shift.getOffer()
                .getOfferedByEmploymentId()
                .equals(employmentId)) {

            throw new ShiftException(
                    HttpStatus.CONFLICT,
                    "CANNOT_CLAIM_OWN_SHIFT"
            );
        }

        for (Shift existingShift :
                shiftRepository.findByEmploymentId(employmentId)) {

            if (existingShift.getStatus() != ShiftStatus.CANCELLED
                    && existingShift.getStartAt()
                    .isBefore(shift.getEndAt())
                    && existingShift.getEndAt()
                    .isAfter(shift.getStartAt())) {

                throw new ShiftException(
                        HttpStatus.CONFLICT,
                        "OVERLAPPING_SHIFT"
                );
            }
        }

        return shiftRepository.claimOfferedShift(
                shiftId,
                employmentId,
                Instant.now()
        ).orElseThrow(() ->
                new ShiftException(
                        HttpStatus.CONFLICT,
                        "SHIFT_ALREADY_CLAIMED"
                ));
    }

    public List<Shift> getMyShifts(ObjectId userId) {

        List<Employment> userEmployments =
                employmentRepository.findByUserId(userId);

        List<Shift> myShifts = new ArrayList<>();

        for (Employment employment : userEmployments) {
            if (employment.isActive()) {
                myShifts.addAll(
                        shiftRepository.findByEmploymentId(
                                employment.getId()
                        )
                );
            }
        }

        return myShifts;
    }

    // Upcoming-shifts functionality from develop.
    public List<ShiftDto> getUpcomingShifts(
            ObjectId userId,
            Instant from,
            Instant to) {

        List<Employment> employments =
                employmentRepository.findByUserId(userId);

        List<ObjectId> employmentIds = employments.stream()
                .filter(Employment::isActive)
                .map(Employment::getId)
                .toList();

        Instant now = Instant.now();

        return shiftRepository
                .findByEmploymentIdsAndRange(
                        employmentIds,
                        from,
                        to
                )
                .stream()
                .map(shift -> toDto(shift, now))
                .toList();
    }

    public List<ShiftDto> getShiftHistory(ObjectId userId) {
        List<ObjectId> employmentIds = employmentRepository.findByUserId(userId)
                .stream()
                .map(Employment::getId)
                .toList();

        Instant now = Instant.now();

        return shiftRepository
                .findCompletedByEmploymentIds(employmentIds, now)
                .stream()
                .map(shift -> toDto(shift, now))
                .toList();
    }

    public ShiftDto toDto(Shift shift) {
        return toDto(shift, Instant.now());
    }

    private ShiftDto toDto(Shift shift, Instant now) {

        String jobTitle = jobRepository.findById(shift.getJobId())
                .map(Job::getTitle)
                .orElseThrow(() ->
                        new IllegalStateException(
                                "Shift refers to a job that does not exist"
                        ));

        return new ShiftDto(
                shift.getId() == null
                        ? null
                        : shift.getId().toHexString(),

                shift.getEmploymentId() == null
                        ? null
                        : shift.getEmploymentId().toHexString(),

                shift.getJobId() == null
                        ? null
                        : shift.getJobId().toHexString(),

                jobTitle,

                shift.getStartAt(),
                shift.getEndAt(),
                shift.getStatus(),
                shift.getNote(),
                shift.getOffer(),

                shift.getCreatedByUserId() == null
                        ? null
                        : shift.getCreatedByUserId().toHexString(),

                shift.getStartAt() != null
                        && shift.getStartAt().isAfter(now)
        );
    }
}
