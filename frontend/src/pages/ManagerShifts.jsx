import { useEffect, useState } from "react";
import api from "../api/backendApi";
import { useToast } from "../components/ToastContext";
import "./ManagerShifts.css";

function localDateValue(date) {
  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );
  return localDate.toISOString().slice(0, 10);
}

function formatDateTime(value) {
  return new Date(value).toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function ManagerShifts() {
  const { showToast } = useToast();
  const today = new Date();
  const weekEnd = new Date(today);
  weekEnd.setDate(weekEnd.getDate() + 6);

  const [from, setFrom] = useState(localDateValue(today));
  const [to, setTo] = useState(localDateValue(weekEnd));
  const [shifts, setShifts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [job, setJob] = useState(null);
  const [setupLoading, setSetupLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [shiftDate, setShiftDate] = useState(localDateValue(today));
const [shiftStartTime, setShiftStartTime] = useState("");
const [shiftEndTime, setShiftEndTime] = useState("");
const [selectedEmploymentId, setSelectedEmploymentId] = useState("");
const [shiftNote, setShiftNote] = useState("");
const [creatingShift, setCreatingShift] = useState(false);

  useEffect(() => {
  async function loadCreateFormData() {
    setError("");

    try {
      const [jobResponse, employeeResponse] = await Promise.all([
        api.get("/manager/job"),
        api.get("/manager/employees"),
      ]);

      setJob(jobResponse.data);
      setEmployees(employeeResponse.data);
    } catch (err) {
      const status = err.response?.status;
      setError(
        status === 401
          ? "Your session has expired. Please log in again."
          : status === 403
            ? "Your account is not authorized to manage shifts."
            : "Unable to load your job and employee list."
      );
    } finally {
      setSetupLoading(false);
    }
  }

  loadCreateFormData();
}, []);

async function createShift(event) {
  event.preventDefault();
  setError("");

  if (!selectedEmploymentId) {
    setError("Select an employee.");
    return;
  }

  const startAt = new Date(`${shiftDate}T${shiftStartTime}:00`);
  const endAt = new Date(`${shiftDate}T${shiftEndTime}:00`);

  if (
    !shiftDate ||
    !shiftStartTime ||
    !shiftEndTime ||
    Number.isNaN(startAt.getTime()) ||
    Number.isNaN(endAt.getTime()) ||
    endAt <= startAt
  ) {
    setError("Choose a valid date and make sure the end time is after the start time.");
    return;
  }

  setCreatingShift(true);

  try {
    await api.post("/manager/shifts", {
      employmentId: selectedEmploymentId,
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      note: shiftNote.trim() || null,
    });

    showToast("Shift created.", "success");
    setShiftNote("");
  } catch (err) {
    const status = err.response?.status;
    if (status === 409) {
      setError("This employee already has an overlapping shift.");
    } else if (status === 401) {
      setError("Your session has expired. Please log in again.");
    } else if (status === 403) {
      setError("Your account is not authorized to create shifts.");
    } else {
      showToast("Unable to create the shift. Please try again.", "error");
    }
  } finally {
    setCreatingShift(false);
  }
}

  async function loadShifts(event) {
    event.preventDefault();
    setError("");

    const startAt = new Date(`${from}T00:00:00`);
    const endAt = new Date(`${to}T00:00:00`);

    if (
      !from ||
      !to ||
      Number.isNaN(startAt.getTime()) ||
      Number.isNaN(endAt.getTime()) ||
      endAt < startAt
    ) {
      setError("Choose a valid date range.");
      return;
    }

    // The backend treats "to" as exclusive, so include the selected end date.
    endAt.setDate(endAt.getDate() + 1);

    setLoading(true);
    try {
      const [shiftResponse, employeeResponse] = await Promise.all([
        api.get("/manager/shifts", {
          params: {
            from: startAt.toISOString(),
            to: endAt.toISOString(),
          },
        }),
        api.get("/manager/employees"),
      ]);

      setShifts(shiftResponse.data);
      setEmployees(employeeResponse.data);
      setHasLoaded(true);
    } catch (err) {
      const status = err.response?.status;
      setError(
        status === 401
          ? "Your session has expired. Please log in again."
          : status === 403
            ? "Your account is not authorized to view shifts."
            : "Unable to load shifts for this date range."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="manager-shifts">
      <header className="manager-shifts__heading">
        <div>
          <p className="manager-shifts__eyebrow">SCHEDULE</p>
          <h2>Employee shifts</h2>
          <p className="manager-shifts__intro">
            Build and review the schedule for your assigned campus job.
          </p>
        </div>
        <div className="manager-shifts__heading-mark" aria-hidden="true">↗</div>
      </header>

      <div className="manager-shifts__job">
        <div className="manager-shifts__job-icon" aria-hidden="true">⌂</div>
        <div>
          <span className="manager-shifts__label">ASSIGNED JOB</span>
          <strong>{setupLoading ? "Loading..." : job?.title || "Job unavailable"}</strong>
        </div>
      </div>

      <form className="manager-shifts__create-form" onSubmit={createShift}>
        <div className="manager-shifts__section-heading">
          <div>
            <span className="manager-shifts__label">NEW SHIFT</span>
            <h3>Create a shift</h3>
          </div>
          <p>Assign an employee a date and time.</p>
        </div>

        <label className="manager-shifts__field manager-shifts__field--employee">
          <span>Employee</span>
          <select
            value={selectedEmploymentId}
            onChange={(event) => setSelectedEmploymentId(event.target.value)}
            disabled={setupLoading || employees.length === 0}
            required
          >
            <option value="">
              {setupLoading ? "Loading employees..." : "Select an employee"}
            </option>
            {employees.map((employee) => (
              <option key={employee.employmentId} value={employee.employmentId}>
                {employee.name} ({employee.email})
              </option>
            ))}
          </select>
        </label>

        <label className="manager-shifts__field manager-shifts__field--date">
          <span>Date</span>
          <input
            type="date"
            value={shiftDate}
            onChange={(event) => setShiftDate(event.target.value)}
            required
          />
        </label>

        <label className="manager-shifts__field manager-shifts__field--time">
          <span>Start time</span>
          <input
            type="time"
            value={shiftStartTime}
            onChange={(event) => setShiftStartTime(event.target.value)}
            required
          />
        </label>

        <label className="manager-shifts__field manager-shifts__field--time">
          <span>End time</span>
          <input
            type="time"
            value={shiftEndTime}
            onChange={(event) => setShiftEndTime(event.target.value)}
            required
          />
        </label>

        <label className="manager-shifts__note">
          <span>Note <em>(optional)</em></span>
          <textarea
            value={shiftNote}
            onChange={(event) => setShiftNote(event.target.value)}
            rows="3"
          />
        </label>

        {employees.length === 0 && !setupLoading && (
          <p className="manager-shifts__form-message">No active employees are available for this job.</p>
        )}

        <button
          type="submit"
          disabled={setupLoading || creatingShift || employees.length === 0}
        >
          {creatingShift ? "Creating..." : "Create shift"}
          <span aria-hidden="true">→</span>
        </button>
      </form>

      <form className="manager-shifts__filters" onSubmit={loadShifts}>
        <div className="manager-shifts__filter-copy">
          <span className="manager-shifts__label">SHIFT HISTORY</span>
          <h3>Review schedule</h3>
        </div>
        <label>
          <span>From</span>
          <input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            required
          />
        </label>

        <label>
          <span>Through</span>
          <input
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            required
          />
        </label>

        <button type="submit" disabled={loading}>
          {loading ? "Loading..." : "Load shifts"}
          <span aria-hidden="true">⌕</span>
        </button>
      </form>

      {error && <p className="manager-shifts__error" role="alert">{error}</p>}

      {hasLoaded && !loading && !error && shifts.length === 0 && (
        <p className="manager-shifts__empty">No shifts in this date range.</p>
      )}

      {!loading && !error && shifts.map((shift) => {
        const employee = employees.find(
          (item) => item.employmentId === shift.employmentId
        );

        return (
          <article className="manager-shift-card" key={shift.id}>
            <div className="manager-shift-card__person">
              <div className="manager-shift-card__avatar" aria-hidden="true">
                {(employee?.name || "?").charAt(0).toUpperCase()}
              </div>
              <div>
                <h3>{employee?.name || "Employee details unavailable"}</h3>
                <p>{shift.jobTitle}</p>
              </div>
            </div>

            <div className="manager-shift-card__details">
              <div>
                <span>START</span>
                <strong>{formatDateTime(shift.startAt)}</strong>
              </div>
              <div>
                <span>END</span>
                <strong>{formatDateTime(shift.endAt)}</strong>
              </div>
              <div>
                <span>STATUS</span>
                <strong className={`manager-shift-card__status manager-shift-card__status--${shift.status?.toLowerCase()}`}>
                  {shift.status}
                </strong>
              </div>
            </div>
            {shift.note && (
              <p className="manager-shift-card__note"><strong>Note</strong>{shift.note}</p>
            )}
          </article>
        );
      })}
    </section>
  );
}

export default ManagerShifts;
