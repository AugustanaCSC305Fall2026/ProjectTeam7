import { useEffect, useState } from "react";
import api from "../api/backendApi";
import "./SupervisorAvailability.css";

const formatDate = (date) => {
  const parsed = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? date
    : new Intl.DateTimeFormat(undefined, {
      month: "short", day: "numeric", year: "numeric",
    }).format(parsed);
};

function ManagerAvailability() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/manager/availability")
      .then((response) => setEmployees(response.data))
      .catch((requestError) => {
        const status = requestError.response?.status;
        setError(status === 401
          ? "Your session has expired. Please sign in again."
          : status === 403
            ? "You are not authorized to view this availability."
            : "Unable to load employee availability.");
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="availability-page">
      <header className="availability-header manager-page-header">
        <div>
          <p className="manager-page-eyebrow">TEAM</p>
          <h2>Employee availability</h2>
          <p className="manager-page-subtitle">View date-specific availability submitted by employees on your roster.</p>
        </div>
        <div className="manager-page-mark" aria-hidden="true">↗</div>
      </header>
      {loading && <div className="availability-empty" role="status">Loading availability…</div>}
      {!loading && error && <div className="availability-message availability-error" role="alert">{error}</div>}
      {!loading && !error && employees.length === 0 && (
        <div className="availability-empty">No employee availability has been submitted yet.</div>
      )}
      {!loading && !error && employees.length > 0 && (
        <div className="availability-list">
          {employees.map((employee) => (
            <article className="availability-card" key={employee.userId}>
              <h3>{employee.employeeName}</h3>
              {employee.windows?.length ? (
                <ul>{employee.windows.map((window, index) => (
                  <li key={`${window.date}-${window.startTime}-${index}`}>
                    <strong>{formatDate(window.date)}</strong> · {window.startTime}–{window.endTime}
                  </li>
                ))}</ul>
              ) : <p>No date-specific availability submitted.</p>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default ManagerAvailability;
