import { useCallback, useEffect, useRef, useState } from "react";
import api from "../api/backendApi";
import StudentLayout from "../components/StudentLayout";
import { useToast } from "../components/ToastContext";
import "./Availability.css";

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

const today = () => {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
};

const blankWindow = () => ({
  date: today(),
  startTime: "09:00",
  endTime: "17:00",
});

function Availability() {
  const { showToast } = useToast();
  const [windows, setWindows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [hasLegacyAvailability, setHasLegacyAvailability] = useState(false);
  // The native date control must keep its identity while the user edits its segments.
  const nextWindowId = useRef(0);
  const withWindowId = useCallback((window) => ({ ...window, rowId: nextWindowId.current++ }), []);

  useEffect(() => {
    const loadAvailability = async () => {
      try {
        const response = await api.get("/availability/me");
        const savedWindows = response.data.windows || [];
        setHasLegacyAvailability(savedWindows.some((window) => !window.date));
        setWindows(savedWindows.filter((window) => window.date).map(withWindowId));
      } catch (requestError) {
        console.error(requestError);
        setError("Unable to load your availability. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    loadAvailability();
  }, [withWindowId]);

  const updateWindow = (rowId, field, value) => {
    setWindows((currentWindows) => currentWindows.map((window) =>
      window.rowId === rowId ? { ...window, [field]: value } : window
    ));
    setError("");
  };

  const addWindow = () => {
    const window = withWindowId(blankWindow());
    setWindows((currentWindows) => [...currentWindows, window]);
    setError("");
  };

  const removeWindow = (rowId) => {
    setWindows((currentWindows) => currentWindows.filter((window) => window.rowId !== rowId));
    setError("");
  };

  const saveAvailability = async (event) => {
    event.preventDefault();
    setError("");

    const invalidWindow = windows.find((window) => !isoDate.test(window.date) ||
      !window.startTime || !window.endTime || window.endTime <= window.startTime);

    if (invalidWindow) {
      setError("Each availability window needs a valid date and an end time after its start time.");
      return;
    }

    setSaving(true);
    try {
      const payload = windows.map(({ date, startTime, endTime }) => ({ date, startTime, endTime }));
      const response = await api.post("/availability", { windows: payload });
      if (response.data.windows) setWindows(response.data.windows.map(withWindowId));
      setHasLegacyAvailability(false);
      showToast("Availability saved.", "success");
    } catch (requestError) {
      console.error(requestError);
      showToast("Unable to save availability. Please try again.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <StudentLayout
      title="Availability"
      subtitle="Tell your supervisor when you are available to work."
    >
      <section className="availability-form-card">
        <div className="availability-heading">
          <div>
            <span className="availability-label">DATE-SPECIFIC AVAILABILITY</span>
            <h2>Your available times</h2>
            <p>Add the specific dates and time ranges when you can work.</p>
          </div>
          <span className="availability-count">
            {windows.length} {windows.length === 1 ? "window" : "windows"}
          </span>
        </div>

        {loading ? (
          <div className="availability-empty">Loading your availability…</div>
        ) : (
          <form onSubmit={saveAvailability}>
            {hasLegacyAvailability && (
              <p className="availability-legacy-note" role="status">
                Your previous weekly availability cannot be converted to specific dates. Add your dates below and save to replace it.
              </p>
            )}
            {windows.length === 0 ? (
              <div className="availability-empty">
                No availability added yet. Add a time range to get started.
              </div>
            ) : (
              <div className="availability-window-list">
                {windows.map((window) => (
                  <div className="availability-window" key={window.rowId}>
                    <label>
                      Date
                      <input
                        type="date"
                        value={window.date}
                        onChange={(event) => updateWindow(window.rowId, "date", event.target.value)}
                      />
                    </label>

                    <label>
                      Start time
                      <input
                        type="time"
                        value={window.startTime}
                        onChange={(event) => updateWindow(window.rowId, "startTime", event.target.value)}
                      />
                    </label>

                    <label>
                      End time
                      <input
                        type="time"
                        value={window.endTime}
                        onChange={(event) => updateWindow(window.rowId, "endTime", event.target.value)}
                      />
                    </label>

                    <button
                      type="button"
                      className="availability-remove"
                      onClick={() => removeWindow(window.rowId)}
                      aria-label={`Remove availability for ${window.date || "selected date"}`}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            {error && <div className="availability-message availability-error" role="alert">{error}</div>}
            <div className="availability-actions">
              <button type="button" className="availability-add" onClick={addWindow}>
                + Add availability
              </button>
              <button type="submit" className="availability-save" disabled={saving}>
                {saving ? "Saving…" : "Save availability"}
              </button>
            </div>
          </form>
        )}
      </section>
    </StudentLayout>
  );
}

export default Availability;
