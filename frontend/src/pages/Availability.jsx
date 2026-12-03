import { useEffect, useState } from "react";
import api from "../api/backendApi";
import StudentLayout from "../components/StudentLayout";
import { useToast } from "../components/ToastContext";
import "./Availability.css";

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

  useEffect(() => {
    const loadAvailability = async () => {
      try {
        const response = await api.get("/availability/me");
        const savedWindows = response.data.windows || [];
        setHasLegacyAvailability(savedWindows.some((window) => !window.date));
        setWindows(savedWindows.filter((window) => window.date));
      } catch (requestError) {
        console.error(requestError);
        setError("Unable to load your availability. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    loadAvailability();
  }, []);

  const updateWindow = (index, field, value) => {
    setWindows((currentWindows) => currentWindows.map((window, windowIndex) =>
      windowIndex === index ? { ...window, [field]: value } : window
    ));
    setError("");
  };

  const addWindow = () => {
    setWindows((currentWindows) => [...currentWindows, blankWindow()]);
    setError("");
  };

  const removeWindow = (index) => {
    setWindows((currentWindows) => currentWindows.filter((_, windowIndex) => windowIndex !== index));
    setError("");
  };

  const saveAvailability = async (event) => {
    event.preventDefault();
    setError("");

    const invalidWindow = windows.find((window) => !window.date ||
      !window.startTime || !window.endTime || window.endTime <= window.startTime);

    if (invalidWindow) {
      setError("Each availability window needs a date and an end time after its start time.");
      return;
    }

    setSaving(true);
    try {
      const response = await api.post("/availability", { windows });
      setWindows(response.data.windows || windows);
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
                {windows.map((window, index) => (
                  <div className="availability-window" key={`${window.date}-${index}`}>
                    <label>
                      Date
                      <input
                        type="date"
                        value={window.date}
                        onChange={(event) => updateWindow(index, "date", event.target.value)}
                      />
                    </label>

                    <label>
                      Start time
                      <input
                        type="time"
                        value={window.startTime}
                        onChange={(event) => updateWindow(index, "startTime", event.target.value)}
                      />
                    </label>

                    <label>
                      End time
                      <input
                        type="time"
                        value={window.endTime}
                        onChange={(event) => updateWindow(index, "endTime", event.target.value)}
                      />
                    </label>

                    <button
                      type="button"
                      className="availability-remove"
                      onClick={() => removeWindow(index)}
                      aria-label={`Remove availability for ${window.date || "selected date"}`}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            {error && <div className="availability-message availability-error">{error}</div>}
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
