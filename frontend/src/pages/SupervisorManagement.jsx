import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/backendApi";
import { loadDashboardResource, startDashboardWrite } from "../api/supervisorDashboardApi";
import { useToast } from "../components/ToastContext";
import SupervisorManagerDirectory from "./SupervisorManagerDirectory";
import "./SupervisorJobs.css";

const emptyManagerForm = { firstName: "", lastName: "", email: "", password: "" };
const emptyAssignment = { jobId: "", managerId: "" };

function SupervisorManagement() {
  const { showToast } = useToast();
  const [jobs, setJobs] = useState([]);
  const [managers, setManagers] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [managersLoading, setManagersLoading] = useState(true);
  const [jobsError, setJobsError] = useState("");
  const [managersError, setManagersError] = useState("");
  const [managerForm, setManagerForm] = useState(emptyManagerForm);
  const [assignment, setAssignment] = useState(emptyAssignment);
  const [creatingManager, setCreatingManager] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [replaceConfirmed, setReplaceConfirmed] = useState(false);
  const [createError, setCreateError] = useState("");
  const [assignmentError, setAssignmentError] = useState("");
  const [assignmentUnverified, setAssignmentUnverified] = useState(false);

  useEffect(() => {
    let active = true;

    function loadError(err, resource) {
      const status = err.response?.status;
      if (status === 401) return "Your session has expired. Please log in again.";
      if (status === 403) return `Your account is not authorized to load ${resource}.`;
      return `Unable to load ${resource}. Please try again.`;
    }

    loadDashboardResource("jobs").then(({ data }) => {
      if (active) setJobs(data);
    }).catch((err) => {
      if (active) setJobsError(loadError(err, "jobs"));
    }).finally(() => {
      if (active) setJobsLoading(false);
    });

    loadDashboardResource("users").then(({ data }) => {
      if (active) setManagers(data.filter((user) => user.roles?.includes("MANAGER")));
    }).catch((err) => {
      if (active) setManagersError(loadError(err, "managers"));
    }).finally(() => {
      if (active) setManagersLoading(false);
    });

    return () => { active = false; };
  }, []);

  const selectedJob = jobs.find((job) => job.id === assignment.jobId);
  const currentManagerId = selectedJob?.managerId ?? null;
  const currentManager = managers.find((manager) => manager.id === currentManagerId);
  const replacingManager = Boolean(
    currentManagerId && assignment.managerId && currentManagerId !== assignment.managerId
  );
  const assignmentDisabled = assigning || jobsLoading || managersLoading ||
    !selectedJob || !assignment.managerId || (replacingManager && !replaceConfirmed);

  const updateManagerField = (event) => {
    setManagerForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const updateAssignment = (event) => {
    setAssignment((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
    setReplaceConfirmed(false);
    setAssignmentError("");
  };

  const handleCreateManager = async (event) => {
    event.preventDefault();
    if (creatingManager || managersLoading) return;

    const pending = startDashboardWrite("users", () => api.post("/admin/managers", managerForm));
    if (!pending) return;

    setCreateError("");
    setCreatingManager(true);
    try {
      const response = await pending;
      setManagers((current) => [...current, response.data]);
      setManagerForm(emptyManagerForm);
      showToast("Manager created.", "success");
    } catch (err) {
      const status = err.response?.status;
      const code = err.response?.data?.code;

      if (status === 409 || code === "EMAIL_ALREADY_REGISTERED") {
        setCreateError("That email address is already registered.");
      } else if (status === 400) {
        setCreateError("Enter a first name, last name, valid email, and password of at least 8 characters.");
      } else if (status === 401) {
        setCreateError("Your session has expired. Please log in again.");
      } else if (status === 403) {
        setCreateError("Your account is not authorized to create managers.");
      } else {
        showToast("Unable to create the manager account. Please try again.", "error");
      }
    } finally {
      setCreatingManager(false);
    }
  };

  const handleAssignment = async (event) => {
    event.preventDefault();
    if (assignmentDisabled) return;

    let verified = false;
    const pending = startDashboardWrite("jobs", async () => {
      const { data: latestJobs } = await api.get("/admin/jobs");
      verified = true;
      setJobs(latestJobs);
      setAssignmentUnverified(false);

      const latestJob = latestJobs.find((job) => job.id === assignment.jobId);
      if (!latestJob) {
        setAssignment(emptyAssignment);
        setReplaceConfirmed(false);
        setAssignmentError("This job is no longer available. Select another job.");
        return null;
      }
      if ((latestJob.managerId ?? null) !== currentManagerId) {
        setReplaceConfirmed(false);
        setAssignmentError("The current manager changed. Review the updated assignment before submitting again.");
        return null;
      }

      return api.post("/admin/jobs/manager", assignment);
    });
    if (!pending) return;

    setAssignmentError("");
    setAssigning(true);
    try {
      const response = await pending;
      if (!response) return;

      setJobs((current) =>
        current.map((job) => job.id === response.data.id ? response.data : job)
      );
      setAssignment(emptyAssignment);
      setReplaceConfirmed(false);
      showToast("Manager assigned.", "success");
    } catch (err) {
      if (!verified) setAssignmentUnverified(true);

      const status = err.response?.status;
      if (status === 401) {
        setAssignmentError("Your session has expired. Please log in again.");
      } else if (status === 403) {
        setAssignmentError("Your account is not authorized to assign managers.");
      } else if (!verified) {
        setAssignmentError("Unable to verify the current manager. Please try again.");
      } else if (err.response?.data?.code === "MANAGER_ALREADY_ASSIGNED") {
        setAssignmentError("This manager is already assigned to another job.");
      } else {
        showToast("Unable to assign the manager. Please try again.", "error");
      }
    } finally {
      setAssigning(false);
    }
  };

  let currentManagerLabel = "Not assigned";
  if (currentManagerId) {
    const name = [currentManager?.firstName, currentManager?.lastName].filter(Boolean).join(" ").trim();
    currentManagerLabel = managersLoading ? "Loading manager…" : name || "Manager information unavailable";
  }

  return (
    <section className="supervisor-jobs">
      <div className="supervisor-jobs__heading">
        <h2>Management</h2>
      </div>

      <h3>Create Manager Account</h3>
      {createError && <p className="job-error" role="alert">{createError}</p>}
      <form className="job-form" onSubmit={handleCreateManager}>
        <label>
          First name
          <input name="firstName" value={managerForm.firstName}
            onChange={updateManagerField} disabled={creatingManager} required />
        </label>
        <label>
          Last name
          <input name="lastName" value={managerForm.lastName}
            onChange={updateManagerField} disabled={creatingManager} required />
        </label>
        <label>
          Email
          <input type="email" name="email" value={managerForm.email}
            onChange={updateManagerField} disabled={creatingManager} required />
        </label>
        <label>
          Temporary password
          <input type="password" name="password" minLength="8"
            value={managerForm.password} onChange={updateManagerField} disabled={creatingManager} required />
        </label>
        <button type="submit" disabled={creatingManager || managersLoading}>
          {creatingManager ? "Creating..." : "Create manager"}
        </button>
      </form>

      <h3>Assign Manager</h3>
      {(jobsLoading || managersLoading) && <p role="status">Loading assignment options…</p>}
      {jobsError && <p className="job-error" role="alert">{jobsError}</p>}
      {managersError && managersError !== jobsError && (
        <p className="job-error" role="alert">{managersError}</p>
      )}
      {assignmentError && <p className="job-error" role="alert">{assignmentError}</p>}
      {!jobsLoading && !jobsError && jobs.length === 0 && (
        <p>No jobs are available. <Link to="/supervisor/jobs">Create a job</Link> to assign a manager.</p>
      )}
      {!managersLoading && !managersError && managers.length === 0 && (
        <p>Create a manager account before assigning a manager.</p>
      )}
      <form className="job-form" onSubmit={handleAssignment}>
        <label>
          Job
          <select name="jobId" value={assignment.jobId} onChange={updateAssignment}
            aria-describedby="current-manager"
            disabled={assigning || jobsLoading || jobs.length === 0} required>
            <option value="">Select a job</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>{job.title}</option>
            ))}
          </select>
        </label>
        <label>
          Manager
          <select name="managerId" value={assignment.managerId} onChange={updateAssignment}
            disabled={assigning || managersLoading || managers.length === 0} required>
            <option value="">Select a manager</option>
            {managers.map((manager) => (
              <option key={manager.id} value={manager.id}>
                {manager.firstName} {manager.lastName}
              </option>
            ))}
          </select>
        </label>
        <div id="current-manager" className="job-form__assignment" role="status">
          {selectedJob && (
            <p><strong>{assignmentUnverified ? "Last loaded manager: " : "Current manager: "}</strong>{currentManagerLabel}</p>
          )}
        </div>
        {replacingManager && (
          <label className="job-form__confirmation">
            <input type="checkbox" checked={replaceConfirmed} disabled={assigning}
              onChange={(event) => setReplaceConfirmed(event.target.checked)} />
            Replace the current manager for this job
          </label>
        )}
        <button type="submit" disabled={assignmentDisabled}>
          {assigning ? "Assigning..." : replacingManager ? "Reassign manager" : "Assign manager"}
        </button>
      </form>
      <SupervisorManagerDirectory
        jobs={jobs}
        jobsLoading={jobsLoading}
        jobsError={jobsError}
        managers={managers}
        managersLoading={managersLoading}
        managersError={managersError}
      />
    </section>
  );
}

export default SupervisorManagement;
