import { useEffect, useState } from "react";
import api from "../api/backendApi";
import { useToast } from "../components/ToastContext";
import "./ManagerEmployees.css";

function ManagerEmployees() {
  const { showToast } = useToast();
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState({ userId: "", hourlyRate: "" });
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState("");
  const [error, setError] = useState("");
  const [candidates, setCandidates] = useState([]);
  const [candidatesLoading, setCandidatesLoading] = useState(true);
  const [pendingRemoval, setPendingRemoval] = useState(null);

  async function loadEmployees() {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/manager/employees");
      setEmployees(response.data);
    } catch (err) {
      const status = err.response?.status;
      setError(
        status === 401
          ? "Your session has expired. Please log in again."
          : status === 403
            ? "Your account is not authorized to manage employees."
            : "Unable to load employees."
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadCandidates() {
      setCandidatesLoading(true);

      try {
        const response = await api.get("/manager/employee-candidates");
        setCandidates(response.data);
      } catch (err) {
        console.error(err);
        setError("Unable to load employees you can add.");
      } finally {
        setCandidatesLoading(false);
      }
    }

  useEffect(() => {
    loadEmployees();
    loadCandidates();
  }, []);

  function updateField(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function handleAdd(event) {
    event.preventDefault();
    setError("");

    const hourlyRate = Number(form.hourlyRate);
    if (!Number.isFinite(hourlyRate) || hourlyRate <= 0) {
      setError("Enter a valid hourly rate greater than zero.");
      return;
    }

    setAdding(true);
    try {
      await api.post("/manager/employees", {
        userId: form.userId.trim(),
        payRateCents: Math.round(hourlyRate * 100),
      });

      showToast("Employee added.", "success");
      setForm({ userId: "", hourlyRate: "" });
      await loadEmployees();
      await loadCandidates();
    } catch (err) {
      const status = err.response?.status;
      const code = err.response?.data?.code || err.response?.data?.error;
      const errors = {
        EMPLOYMENT_ALREADY_ACTIVE: "This employee is already on your roster.",
        PAY_RATE_MUST_BE_POSITIVE: "Enter a valid hourly rate greater than zero.",
        USER_NOT_FOUND: "That User ID was not found.",
        USER_IS_NOT_AN_EMPLOYEE: "That account is not an employee account.",
      };

      if (status === 401) {
        setError("Your session has expired. Please log in again.");
      } else if (status === 403) {
        setError("Your account is not authorized to add employees.");
      } else if (errors[code]) {
        setError(errors[code]);
      } else {
        showToast("Unable to add this employee. Please try again.", "error");
      }
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove(employee) {
    setError("");
    setRemovingId(employee.employmentId);
    
    try {
      await api.delete(`/manager/employees/${employee.employmentId}`);
      setPendingRemoval(null);
      showToast("Employee deactivated.", "success");
      await loadEmployees();
    } catch (err) {
      const status = err.response?.status;
      if (status === 401) {
        setError("Your session has expired. Please log in again.");
      } else if (status === 403) {
        setError("Your account is not authorized to deactivate employees.");
      } else {
        showToast("Unable to deactivate this employee. Please try again.", "error");
      }
    } finally {
      setRemovingId("");
    }
  }

  return (
    <section className="manager-employees">
      <h2>Employees</h2>
      <p className="manager-employees__intro">
        Manage employees assigned to your job.
      </p>

      {error && <p className="manager-employees__error" role="alert">{error}</p>}

      <form className="manager-employee-form" onSubmit={handleAdd}>
        <label>
          Employee
          <select
            name="userId"
            value={form.userId}
            onChange={updateField}
            required
            disabled={candidatesLoading || adding}
          >
            <option value="">
              {candidatesLoading ? "Loading employees..." : "Select an employee"}
            </option>
            {candidates.map((candidate) => (
              <option key={candidate.userId} value={candidate.userId}>
                {candidate.name} ({candidate.email})
              </option>
            ))}
          </select>
        </label>

        <label>
          Hourly rate ($)
          <input
            type="number"
            name="hourlyRate"
            value={form.hourlyRate}
            onChange={updateField}
            min="0.01"
            step="0.01"
            placeholder="15.00"
            required
          />
        </label>

        <button type="submit" disabled={adding}>
          {adding ? "Adding..." : "Add Employee"}
        </button>
      </form>

      <section className="manager-employee-list">
        <h3>Active roster</h3>

        {loading ? (
          <p>Loading employees...</p>
        ) : employees.length === 0 ? (
          <p>No active employees are assigned to your job.</p>
        ) : (
          employees.map((employee) => (
            <article className="manager-employee-card" key={employee.employmentId}>
              <div>
                <h4>{employee.name}</h4>
                <p>{employee.email}</p>
              </div>
              {pendingRemoval?.employmentId === employee.employmentId ? (
              <div>
                <span>Deactivate {employee.name}?</span>
                <button
                  type="button"
                  onClick={() => handleRemove(employee)}
                  disabled={removingId !== ""}
                >
                  {removingId === employee.employmentId ? "Removing..." : "Confirm"}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingRemoval(null)}
                  disabled={removingId !== ""}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPendingRemoval(employee)}
                disabled={removingId !== ""}
              >
                Deactivate
              </button>
            )}
            </article>
          ))
        )}
      </section>
    </section>
  );
}

export default ManagerEmployees;
