import { useEffect, useState } from "react";
import api from "../api/backendApi";
import "./ReportUserModal.css";

const reportReasons = [
  "Inappropriate behavior",
  "Harassment",
  "Inappropriate message",
  "Disrespectful conduct",
  "Other",
];

function ReportUserModal({ target, onClose }) {
  const [contexts, setContexts] = useState([]);
  const [jobId, setJobId] = useState("");
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [loadingContexts, setLoadingContexts] = useState(true);
  const [contextError, setContextError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let isCurrent = true;

    async function loadContexts() {
      setContexts([]);
      setJobId("");
      setContextError("");
      setSubmitError("");
      setReason("");
      setDetails("");
      setSubmitted(false);
      setLoadingContexts(true);

      try {
        const response = await api.get(
          `/reports/targets/${encodeURIComponent(target.id)}/contexts`,
        );
        if (!isCurrent) return;

        const availableContexts = Array.isArray(response.data)
          ? response.data.filter((context) =>
            context?.jobId
            && context?.jobTitle
            && context?.managerName
            && context.managerName !== "No manager assigned")
          : [];
        setContexts(availableContexts);
        if (availableContexts.length === 1) {
          setJobId(availableContexts[0].jobId);
        } else if (availableContexts.length === 0) {
          setContextError(
            "No eligible shared job with an assigned manager is available for this coworker.",
          );
        }
      } catch {
        if (!isCurrent) return;
        setContextError(
          "We could not load shared job details. Reporting requires an active shared job with an assigned manager.",
        );
      } finally {
        if (isCurrent) setLoadingContexts(false);
      }
    }

    loadContexts();
    return () => {
      isCurrent = false;
    };
  }, [target.id]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError("");

    if (!contexts.some((context) => context.jobId === jobId)) {
      setSubmitError("Choose a shared job before submitting this report.");
      return;
    }
    if (!reason.trim() || !details.trim()) {
      setSubmitError("Choose a reason and enter details before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/reports", {
        reportedUserId: target.id,
        jobId,
        reason,
        details: details.trim(),
      });
      setSubmitted(true);
    } catch (error) {
      const status = error.response?.status;
      if (status === 401) {
        setSubmitError("Your session has expired. Please sign in again.");
      } else if (status === 403) {
        setSubmitError("This coworker or shared job is no longer eligible for a report.");
      } else if (status === 404) {
        setSubmitError("The coworker or selected job could not be found.");
      } else if (status === 409) {
        setSubmitError("The selected job no longer has a valid assigned manager. Choose another shared job if available.");
      } else if (status === 400) {
        setSubmitError("Check the reason and details, then try again.");
      } else {
        setSubmitError("We could not submit the report. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="report-user-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !submitting) onClose();
      }}
    >
      <section
        className="report-user-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-user-title"
        aria-describedby="report-user-description"
      >
        <header className="report-user-modal__header">
          <div>
            <span className="report-user-modal__eyebrow">COWORKER REPORT</span>
            <h2 id="report-user-title">Report user</h2>
          </div>
          <button
            className="report-user-modal__close"
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close report form"
          >
            ×
          </button>
        </header>

        <p id="report-user-description" className="report-user-modal__intro">
          Share a concern with the manager responsible for this work context.
        </p>

        {submitted ? (
          <div className="report-user-modal__success" role="status">
            <p>Report submitted to the responsible manager.</p>
            <button type="button" onClick={onClose}>Close</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="report-user-modal__field">
              <label htmlFor="report-target">Reported coworker</label>
              <input id="report-target" value={target.name} readOnly />
            </div>

            <div className="report-user-modal__field">
              <label htmlFor="report-job">Related job and manager</label>
              {loadingContexts ? (
                <p className="report-user-modal__state" role="status">Loading shared jobs…</p>
              ) : contexts.length === 1 ? (
                <div className="report-user-modal__context">
                  <strong>{contexts[0].jobTitle}</strong>
                  <span>Manager: {contexts[0].managerName}</span>
                </div>
              ) : contexts.length > 1 ? (
                <select
                  id="report-job"
                  value={jobId}
                  onChange={(event) => setJobId(event.target.value)}
                  required
                >
                  <option value="">Choose the relevant job</option>
                  {contexts.map((context) => (
                    <option key={context.jobId} value={context.jobId}>
                      {context.jobTitle} — Manager: {context.managerName}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="report-user-modal__error" role="alert">
                  {contextError || "No eligible shared job context is available."}
                </p>
              )}
              {contexts.length > 1 && contextError && (
                <p className="report-user-modal__error" role="alert">{contextError}</p>
              )}
              {contexts.length === 1 && contextError && (
                <p className="report-user-modal__error" role="alert">{contextError}</p>
              )}
            </div>

            <div className="report-user-modal__field">
              <label htmlFor="report-reason">Reason</label>
              <select
                id="report-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                required
              >
                <option value="">Choose a reason</option>
                {reportReasons.map((reportReason) => (
                  <option key={reportReason} value={reportReason}>{reportReason}</option>
                ))}
              </select>
            </div>

            <div className="report-user-modal__field">
              <label htmlFor="report-details">Details</label>
              <textarea
                id="report-details"
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                maxLength={5000}
                rows={5}
                placeholder="Describe what happened."
                required
              />
              <small>{details.length}/5000 characters</small>
            </div>

            {submitError && (
              <p className="report-user-modal__error" role="alert">{submitError}</p>
            )}

            <div className="report-user-modal__actions">
              <button type="button" onClick={onClose} disabled={submitting}>
                Cancel
              </button>
              <button
                className="report-user-modal__submit"
                type="submit"
                disabled={loadingContexts || contexts.length === 0 || !jobId || submitting}
              >
                {submitting ? "Submitting…" : "Submit Report"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

export default ReportUserModal;
