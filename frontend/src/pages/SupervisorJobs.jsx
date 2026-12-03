import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/backendApi";
import { loadDashboardResource, startDashboardWrite } from "../api/supervisorDashboardApi";
import { useToast } from "../components/ToastContext";
import "./SupervisorJobs.css";

const emptyJobForm = { title: "", department: "", description: "" };

function SupervisorJobs() {
  const { showToast } = useToast();
  const [jobs, setJobs] = useState([]);
  const [managers, setManagers] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [managersLoading, setManagersLoading] = useState(true);
  const [jobsError, setJobsError] = useState("");
  const [managersError, setManagersError] = useState("");
  const [form, setForm] = useState(emptyJobForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    loadDashboardResource("jobs").then(({ data }) => {
      if (active) setJobs(data);
    }).catch((err) => {
      if (!active) return;
      const status = err.response?.status;
      if (status === 401) {
        setJobsError("Your session has expired. Please log in again.");
      } else if (status === 403) {
        setJobsError("Your account is not authorized to manage jobs.");
      } else {
        setJobsError("Unable to load jobs. Please try again.");
      }
    }).finally(() => {
      if (active) setJobsLoading(false);
    });

    loadDashboardResource("users").then(({ data }) => {
      if (active) setManagers(data.filter((user) => user.roles?.includes("MANAGER")));
    }).catch((err) => {
      if (!active) return;
      const status = err.response?.status;
      if (status === 401) {
        setManagersError("Your session has expired. Please log in again.");
      } else if (status === 403) {
        setManagersError("Your account is not authorized to load managers.");
      } else {
        setManagersError("Unable to load manager names. Please try again.");
      }
    }).finally(() => {
      if (active) setManagersLoading(false);
    });

    return () => { active = false; };
  }, []);

  const updateField = (event) => {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving || jobsLoading) return;

    const pending = startDashboardWrite("jobs", () => api.post("/admin/jobs", form));
    if (!pending) return;

    setError("");
    setSaving(true);
    try {
      const response = await pending;
      setJobs((current) => [...current, response.data]);
      setForm(emptyJobForm);
      showToast("Job created.", "success");
    } catch (err) {
      const status = err.response?.status;
      if (status === 401) {
        setError("Your session has expired. Please log in again.");
      } else if (status === 403) {
        setError("Your account is not authorized to create jobs.");
      } else {
        showToast("Unable to create the job. Please try again.", "error");
      }
    } finally {
      setSaving(false);
    }
  };

  const managerLabel = (managerId) => {
    if (!managerId) return "Not assigned";
    if (managersLoading) return "Loading manager…";

    const manager = managers.find((user) => user.id === managerId);
    const name = [manager?.firstName, manager?.lastName].filter(Boolean).join(" ").trim();
    return name || "Manager information unavailable";
  };

  return (
    <section className="supervisor-jobs">
      <div className="supervisor-jobs__heading">
        <h2>Jobs</h2>
        <Link to="/supervisor/assignments">Job Assignments</Link>
      </div>

      <h3>Create New Job</h3>
      {error && <p className="job-error" role="alert">{error}</p>}
      <form className="job-form" onSubmit={handleSubmit}>
        <label>
          Job title
          <input
            type="text"
            name="title"
            value={form.title}
            onChange={updateField}
            placeholder="Chemistry Lab Assistant"
            disabled={saving}
            required
          />
        </label>

        <label>
          Department
          <input
            type="text"
            name="department"
            value={form.department}
            onChange={updateField}
            placeholder="Chemistry"
            disabled={saving}
            required
          />
        </label>

        <label>
          Description
          <textarea
            name="description"
            value={form.description}
            onChange={updateField}
            placeholder="Enter a description of the job"
            disabled={saving}
            required
          />
        </label>

        <button type="submit" disabled={saving || jobsLoading}>
          {saving ? "Creating..." : "Create job"}
        </button>
      </form>

      <h3>Current Jobs</h3>
      {jobsError && <p className="job-error" role="alert">{jobsError}</p>}
      {managersError && managersError !== jobsError && (
        <p className="job-error" role="alert">{managersError}</p>
      )}
      {jobsLoading && <p role="status">Loading jobs…</p>}
      {!jobsLoading && !jobsError && jobs.length === 0 && (
        <p>No jobs have been created yet.</p>
      )}

      {jobs.length > 0 && (
        <div className="current-jobs">
          {jobs.map((job) => (
            <article className="job-card" key={job.id}>
              <h4>{job.title}</h4>
              <p>{job.department}</p>
              <p>{job.description}</p>
              <p><strong>Manager: </strong>{managerLabel(job.managerId)}</p>
            </article>
          ))}
        </div>
      )}

      </section>
  );
}

export default SupervisorJobs;
