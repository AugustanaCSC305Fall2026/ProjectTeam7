import { useEffect, useState } from "react";
import backendApi from "../api/backendApi";
import StudentLayout from "../components/StudentLayout";
import "./ShiftHistory.css";

function ShiftHistory() {
  const [shifts, setShifts] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadHistory = async () => {
      try {
        setError("");
        const response = await backendApi.get("/shifts/history");
        setShifts(response.data);
      } catch (err) {
        console.error(err);
        setError("Unable to load your shift history.");
      }
    };

    loadHistory();
  }, []);

  const formatDate = (value) => new Date(value).toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const formatTime = (value) => new Date(value).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <StudentLayout
      title="Shift History"
      subtitle="Review your previously completed shifts."
    >
      {error && <p className="shift-history-error" role="alert">{error}</p>}

      <section className="shift-history-card">
        <div className="shift-history-heading">
          <div>
            <span className="shift-history-label">PAST SCHEDULE</span>
            <h2>Completed Shifts</h2>
          </div>
          <span className="shift-history-count">
            {shifts.length} {shifts.length === 1 ? "shift" : "shifts"}
          </span>
        </div>

        {shifts.length === 0 ? (
          <div className="shift-history-empty">
            You do not have any completed shifts yet.
          </div>
        ) : (
          <div className="shift-history-list">
            {shifts.map((shift) => (
              <article className="shift-history-row" key={shift.id}>
                <div className="shift-history-date">
                  <strong>{formatDate(shift.startAt)}</strong>
                  <span>{formatTime(shift.startAt)} – {formatTime(shift.endAt)}</span>
                </div>
                <div className="shift-history-details">
                  <strong>{shift.jobTitle || "Work shift"}</strong>
                  <span>{Math.round((new Date(shift.endAt) - new Date(shift.startAt)) / 60000)} minutes</span>
                  {shift.note && <p>{shift.note}</p>}
                </div>
                <span className="shift-history-status">Completed</span>
              </article>
            ))}
          </div>
        )}
      </section>
    </StudentLayout>
  );
}

export default ShiftHistory;
