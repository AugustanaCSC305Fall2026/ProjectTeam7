import { useCallback, useEffect, useState } from "react";
import api from "../api/backendApi";
import { useToast } from "../components/ToastContext";
import "./ManagerReports.css";

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

function ManagerReports() {
  const { showToast } = useToast();
  const [reports, setReports] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [selectedReport, setSelectedReport] = useState(null);
  const [resolutionNote, setResolutionNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/manager/reports");
      setReports(response.data);
      setSelectedId((currentId) => currentId && response.data.some((r) => r.reportId === currentId)
        ? currentId
        : "");
      if (!response.data.length) {
        setSelectedReport(null);
        setSelectedId("");
      }
    } catch (requestError) {
      const status = requestError.response?.status;
      setError(status === 401
        ? "Your session has expired. Please sign in again."
        : status === 403
          ? "You are not authorized to view these reports."
          : "Unable to load reports. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadReports(); }, [loadReports]);

  const openReport = async (reportId) => {
    setSelectedId(reportId);
    setSelectedReport(null);
    setResolutionNote("");
    setDetailLoading(true);
    setError("");
    try {
      const response = await api.get(`/manager/reports/${reportId}`);
      setSelectedReport(response.data);
      setResolutionNote(response.data.resolutionNote || "");
    } catch (requestError) {
      const status = requestError.response?.status;
      setError(status === 404
        ? "This report is no longer available to your manager account."
        : "Unable to load report details. Please try again.");
      setSelectedId("");
    } finally {
      setDetailLoading(false);
    }
  };

  const updateReport = async (status) => {
    if (!selectedReport) return;
    setUpdating(true);
    setError("");
    try {
      const response = await api.patch(`/manager/reports/${selectedReport.reportId}`, {
        status,
        resolutionNote: resolutionNote.trim() || null,
      });
      setSelectedReport(response.data);
      setReports((current) => current.map((report) => report.reportId === response.data.reportId
        ? response.data
        : report));
      showToast(status === "ADDRESSED"
        ? "Report marked as addressed."
        : "Report dismissed.", "success");
    } catch (requestError) {
      const statusCode = requestError.response?.status;
      setError(statusCode === 401
        ? "Your session has expired. Please sign in again."
        : statusCode === 403
          ? "You are not authorized to update this report."
          : statusCode === 404
            ? "This report is no longer available to your manager account."
            : "Unable to update this report. Please try again.");
    } finally {
      setUpdating(false);
    }
  };

  return (
    <section className="manager-reports">
      <header className="manager-reports__heading">
        <div>
          <p className="manager-page-eyebrow">FOLLOW-UP</p>
          <h2>Employee reports</h2>
          <p className="manager-page-subtitle">Review reports assigned to your managed job.</p>
        </div>
        <div className="manager-page-mark" aria-hidden="true">↗</div>
      </header>
      {error && <p className="manager-reports__error" role="alert">{error}</p>}
      {loading ? <p role="status">Loading reports…</p> : reports.length === 0 ? (
        <p className="manager-reports__empty">No reports have been submitted for your job.</p>
      ) : (
        <div className="manager-reports__layout">
          <div className="manager-reports__list" aria-label="Reports">
            {reports.map((report) => (
              <button
                type="button"
                className={`manager-reports__item${selectedId === report.reportId ? " is-selected" : ""}`}
                key={report.reportId}
                onClick={() => openReport(report.reportId)}
              >
                <span className="manager-reports__item-top">
                  <strong>{report.reportedUserName}</strong>
                  <span className={`manager-reports__status manager-reports__status--${report.status.toLowerCase()}`}>
                    {report.status.replaceAll("_", " ")}
                  </span>
                </span>
                <span>Reported by {report.reporterName}</span>
                <span>{report.jobTitle} · {report.reason}</span>
                <span>{formatDateTime(report.createdAt)}</span>
              </button>
            ))}
          </div>

          <div className="manager-reports__detail" aria-live="polite">
            {detailLoading ? <p role="status">Loading report details…</p> : !selectedReport ? (
              <p>Select a report to review its details.</p>
            ) : (
              <>
                <div className="manager-reports__detail-heading">
                  <h3>{selectedReport.reason}</h3>
                  <span className={`manager-reports__status manager-reports__status--${selectedReport.status.toLowerCase()}`}>
                    {selectedReport.status.replaceAll("_", " ")}
                  </span>
                </div>
                <dl>
                  <div><dt>Reported employee</dt><dd>{selectedReport.reportedUserName}</dd></div>
                  <div><dt>Reporter</dt><dd>{selectedReport.reporterName}</dd></div>
                  <div><dt>Job</dt><dd>{selectedReport.jobTitle}</dd></div>
                  <div><dt>Submitted</dt><dd>{formatDateTime(selectedReport.createdAt)}</dd></div>
                  <div><dt>Details</dt><dd className="manager-reports__details-text">{selectedReport.details}</dd></div>
                  {selectedReport.reviewedAt && <div><dt>Reviewed</dt><dd>{formatDateTime(selectedReport.reviewedAt)}</dd></div>}
                  {selectedReport.resolutionNote && <div><dt>Resolution note</dt><dd>{selectedReport.resolutionNote}</dd></div>}
                </dl>
                {selectedReport.status === "TO_BE_ADDRESSED" && (
                  <>
                    <label className="manager-reports__note">
                      Resolution note (optional)
                      <textarea
                        rows="3"
                        maxLength="2000"
                        value={resolutionNote}
                        onChange={(event) => setResolutionNote(event.target.value)}
                        disabled={updating}
                      />
                    </label>
                    <div className="manager-reports__actions">
                      <button type="button" disabled={updating} onClick={() => updateReport("ADDRESSED")}>
                        {updating ? "Saving…" : "Mark as Addressed"}
                      </button>
                      <button type="button" className="manager-reports__dismiss" disabled={updating} onClick={() => updateReport("DISMISSED")}>
                        Dismiss
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default ManagerReports;
