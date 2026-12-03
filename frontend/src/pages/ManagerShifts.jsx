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
      <div className="manager-shifts__heading">
        <span className="manager-shifts__eyebrow">SHIFT MANAGEMENT</span>
        <h2>Employee Shifts</h2>
        <p className="manager-shifts__intro">
          View scheduled shifts for employees on your job.
        </p>
      </div>

      <div className="manager-shifts__job">
        <span className="manager-shifts__card-label">ASSIGNED JOB</span>
        <strong>{setupLoading ? "Loading..." : job?.title || "Job unavailable"}</strong>
      </div>

      <form className="manager-shifts__create-form" onSubmit={createShift}>
        <div className="manager-shifts__form-heading">
          <span className="manager-shifts__card-label">CREATE A SHIFT</span>
          <h3>Schedule an employee</h3>
          <p>Assign a date, time, and optional note for the shift.</p>
        </div>

        <label>
          Employee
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

        <label>
          Date
          <input
            type="date"
            value={shiftDate}
            onChange={(event) => setShiftDate(event.target.value)}
            required
          />
        </label>

        <label>
          Start time
          <input
            type="time"
            value={shiftStartTime}
            onChange={(event) => setShiftStartTime(event.target.value)}
            required
          />
        </label>

        <label>
          End time
          <input
            type="time"
            value={shiftEndTime}
            onChange={(event) => setShiftEndTime(event.target.value)}
            required
          />
        </label>

        <label className="manager-shifts__note">
          Note <span>(optional)</span>
          <textarea
            value={shiftNote}
            onChange={(event) => setShiftNote(event.target.value)}
            rows="3"
            placeholder="Add context for the employee, if needed."
          />
        </label>

        {employees.length === 0 && !setupLoading && (
          <p>No active employees are available for this job.</p>
        )}

        <button
          type="submit"
          disabled={setupLoading || creatingShift || employees.length === 0}
        >
          {creatingShift ? "Creating..." : "Create Shift"}
        </button>
      </form>

      <form className="manager-shifts__filters" onSubmit={loadShifts}>
        <div className="manager-shifts__form-heading">
          <span className="manager-shifts__card-label">SHIFT HISTORY</span>
          <h3>Review scheduled shifts</h3>
          <p>Choose a date range to view shifts assigned to your employees.</p>
        </div>
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            required
          />
        </label>

        <label>
          Through
          <input
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            required
          />
        </label>

        <button type="submit" disabled={loading}>
          {loading ? "Loading..." : "Load Shifts"}
        </button>
      </form>

      {error && <p className="manager-shifts__error" role="alert">{error}</p>}

      {hasLoaded && !loading && !error && (
        <div className="manager-shifts__results-heading">
          <div>
            <span className="manager-shifts__card-label">SCHEDULED SHIFTS</span>
            <h3>Shift results</h3>
          </div>
          <span>{shifts.length} {shifts.length === 1 ? "shift" : "shifts"}</span>
        </div>
      )}

      {hasLoaded && !loading && !error && shifts.length === 0 && (
        <p className="manager-shifts__empty">No shifts in this date range.</p>
      )}

      {!loading && !error && shifts.map((shift) => {
        const employee = employees.find(
          (item) => item.employmentId === shift.employmentId
        );

        return (
          <article className="manager-shift-card" key={shift.id}>
            <div>
              <h3>{employee?.name || "Employee details unavailable"}</h3>
              <p className="manager-shift-card__job">{shift.jobTitle}</p>
            </div>

            <div className="manager-shift-card__details">
              <p><span>Starts</span>{formatDateTime(shift.startAt)}</p>
              <p><span>Ends</span>{formatDateTime(shift.endAt)}</p>
            </div>
            <span className={`manager-shift-card__status manager-shift-card__status--${shift.status.toLowerCase()}`}>
              {shift.status}
            </span>
            {shift.note && <p className="manager-shift-card__note"><strong>Note:</strong> {shift.note}</p>}
          </article>
        );
      })}
    </section>
  );
}

export default ManagerShifts;
