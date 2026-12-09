import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { loadDashboardResource } from "../api/supervisorDashboardApi";
import "./SupervisorDashboard.css";

function SummaryCard({ label, count }) {
  return (
    <div className="supervisor-dashboard__stat">
      <dt>{label}</dt>
      <dd className={typeof count === "number" ? "supervisor-dashboard__count" : undefined}>
        {count === undefined ? "Loading…" : count === null ? "Unavailable" : count}
      </dd>
    </div>
  );
}

function SupervisorDashboard() {
  const [jobs, setJobs] = useState();
  const [users, setUsers] = useState();

  useEffect(() => {
    let active = true;

    function load(resource, setData) {
      loadDashboardResource(resource).then(
        ({ data }) => { if (active) setData(data); },
        () => { if (active) setData(null); },
      );
    }

    load("jobs", setJobs);
    load("users", setUsers);
    return () => { active = false; };
  }, []);

  return (
    <section className="supervisor-dashboard">
      <h2>Administrator Dashboard</h2>
      <p className="supervisor-dashboard__intro">
        Oversee campus employment and manage jobs and managers.
      </p>

      <dl className="supervisor-dashboard__stats" aria-label="Administrator dashboard summary" aria-live="polite">
        <SummaryCard label="Total Jobs" count={jobs?.length ?? jobs} />
        <SummaryCard label="Total Managers"
          count={users?.filter((user) => user.roles?.includes("MANAGER")).length ?? users} />
        <SummaryCard label="Total Student Accounts"
          count={users?.filter((user) => user.roles?.includes("USER")).length ?? users} />
        <SummaryCard label="Jobs Without Managers"
          count={jobs?.filter((job) => !job.managerId).length ?? jobs} />
      </dl>

      <div className="supervisor-dashboard__actions">
        <Link className="supervisor-dashboard__card" to="/supervisor/jobs">
          <span className="supervisor-dashboard__card-title">Jobs</span>
          <span className="supervisor-dashboard__card-description">
            View current jobs and create new ones.
          </span>
        </Link>

        <Link className="supervisor-dashboard__card" to="/supervisor/management">
          <span className="supervisor-dashboard__card-title">Management</span>
          <span className="supervisor-dashboard__card-description">
            Create manager accounts and assign managers to jobs.
          </span>
        </Link>
      </div>
    </section>
  );
}

export default SupervisorDashboard;
