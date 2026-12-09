import { useCallback, useEffect, useState } from "react";
import api from "../api/backendApi";
import { useToast } from "../components/ToastContext";
import QuestionnaireEditor from "../components/QuestionnaireEditor";
import "./ManagerApplications.css";

const decisionMessages = {
  APPROVED: "Application approved and employee added to roster.",
  REJECTED: "Application rejected.",
  WAITLISTED: "Application moved to waitlist.",
};

function ManagerApplications() {
  const { showToast } = useToast();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [approvalTarget, setApprovalTarget] = useState(null);
  const [hourlyRate, setHourlyRate] = useState("");
  const [approvalError, setApprovalError] = useState("");
  const [assignedJob, setAssignedJob] = useState(null);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/manager/applications");
      setApplications(response.data);
    } catch (err) {
      const status = err.response?.status;
      if (status === 401) {
        setError("Your session has expired. Please log in again.");
      } else if (status === 403) {
        setError("Your account is not authorized to review applications.");
      } else if (status === 404) {
        setError("No job is currently assigned to your manager account.");
      } else {
        setError("Unable to load applications. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApplications();
    api.get("/manager/job").then((response) => setAssignedJob(response.data)).catch(() => {});
  }, [loadApplications]);

  const reviewApplication = async (application, status, payRateCents = null) => {
    setUpdatingId(application.applicationId);
    setError("");

    try {
      await api.patch(
        `/manager/applications/${application.applicationId}`,
        { status, ...(status === "APPROVED" ? { payRateCents } : {}) }
      );
      showToast(decisionMessages[status] || "Application updated.", "success");
      await loadApplications();
      return true;
    } catch (err) {
      const responseStatus = err.response?.status;
      if (responseStatus === 401) {
        setError("Your session has expired. Please log in again.");
      } else if (responseStatus === 403) {
        setError("Your account is not authorized to review applications.");
      } else if (responseStatus === 404) {
        setError("That application was not found for your assigned job.");
      } else if (responseStatus === 409) {
        setError("That application has already been reviewed. Refresh the list.");
      } else if (responseStatus === 400 && status === "APPROVED") {
        setApprovalError("Enter a valid hourly rate greater than zero.");
      } else {
        showToast("Unable to update the application. Please try again.", "error");
      }
      return false;
    } finally {
      setUpdatingId("");
    }
  };

  const confirmApproval = async (event) => {
    event.preventDefault();
    const rate = Number(hourlyRate);
    if (!Number.isFinite(rate) || rate <= 0) {
      setApprovalError("Enter a valid hourly rate greater than zero.");
      return;
    }
    const target = approvalTarget;
    setApprovalError("");
    const approved = await reviewApplication(target, "APPROVED", Math.round(rate * 100));
    if (approved) {
      setApprovalTarget(null);
      setHourlyRate("");
    }
  };

  const startApproval = (application) => {
    setApprovalTarget(application);
    setHourlyRate("");
    setApprovalError("");
  };

  return (
    <section className="manager-applications">
      <header className="manager-applications__heading">
        <div>
          <p className="manager-page-eyebrow">HIRING</p>
          <h2>Applications</h2>
          <p className="manager-page-subtitle">Review applicants for your assigned job.</p>
        </div>
        <div className="manager-page-mark" aria-hidden="true">↗</div>
      </header>

      <QuestionnaireEditor />

      {error && (
        <p className="manager-applications__error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="manager-applications__state" role="status">
          Loading applications...
        </p>
      ) : error ? (
        <button
          className="manager-applications__retry"
          type="button"
          onClick={loadApplications}
        >
          Retry
        </button>
      ) : applications.length === 0 ? (
        <p className="manager-applications__state">
          No applications have been submitted for your job.
        </p>
      ) : (
        <div className="manager-applications__list">
          {applications.map((application) => {
            const isBusy = updatingId !== "";

            return (
              <article
                className="manager-application-card"
                key={application.applicationId}
              >
                <div className="manager-application-card__header">
                  <div>
                    <h3>{application.applicantName}</h3>
                    <a href={`mailto:${application.applicantEmail}`}>
                      {application.applicantEmail}
                    </a>
                  </div>
                  <span
                    className={`manager-application-card__status manager-application-card__status--${application.status.toLowerCase()}`}
                  >
                    {application.status}
                  </span>
                </div>

                <div className="manager-application-card__statement">
                  <h4>Application statement</h4>
                  <p>
                    {application.applicationStatement || "No statement provided."}
                  </p>
                </div>

                {application.questionnaireAnswers?.length > 0 && (
                  <div className="manager-application-card__statement">
                    <h4>Questionnaire answers</h4>
                    <dl className="manager-application-card__answers">
                      {application.questionnaireAnswers.map((response) => (
                        <div key={response.questionId}>
                          <dt>{response.prompt}</dt>
                          <dd>{response.answer || "Skipped"}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}

                {application.status === "PENDING" && (
                  <div className="manager-application-card__actions">
                    <button
                      type="button"
                      onClick={() => startApproval(application)}
                      disabled={isBusy}
                    >
                      Approve
                    </button>
                    <button
                      className="manager-application-card__waitlist"
                      type="button"
                      onClick={() => reviewApplication(application, "WAITLISTED")}
                      disabled={isBusy}
                    >
                      Waitlist
                    </button>
                    <button
                      className="manager-application-card__reject"
                      type="button"
                      onClick={() => reviewApplication(application, "REJECTED")}
                      disabled={isBusy}
                    >
                      Reject
                    </button>
                  </div>
                )}

                {application.status === "WAITLISTED" && (
                  <div className="manager-application-card__actions">
                    <button
                      type="button"
                      onClick={() => startApproval(application)}
                      disabled={isBusy}
                    >
                      Approve
                    </button>
                    <button
                      className="manager-application-card__reject"
                      type="button"
                      onClick={() => reviewApplication(application, "REJECTED")}
                      disabled={isBusy}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {approvalTarget && (
        <div className="manager-approval-modal__backdrop" role="presentation">
          <section
            className="manager-approval-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="manager-approval-title"
          >
            <h2 id="manager-approval-title">Approve Application</h2>
            <p><strong>Applicant:</strong> {approvalTarget.applicantName}</p>
            <p><strong>Job:</strong> {assignedJob?.title || "Your assigned job"}</p>
            <form onSubmit={confirmApproval}>
              <label>
                Hourly Pay Rate ($)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={hourlyRate}
                  onChange={(event) => setHourlyRate(event.target.value)}
                  disabled={updatingId !== ""}
                />
              </label>
              {approvalError && <p className="manager-approval-modal__error" role="alert">{approvalError}</p>}
              <div className="manager-approval-modal__actions">
                <button type="button" onClick={() => setApprovalTarget(null)} disabled={updatingId !== ""}>
                  Cancel
                </button>
                <button type="submit" disabled={updatingId !== ""}>
                  {updatingId ? "Approving…" : "Approve & Add Employee"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}

export default ManagerApplications;
