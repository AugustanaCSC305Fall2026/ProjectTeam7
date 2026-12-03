import { Link } from "react-router-dom";
import "./SupervisorDashboard.css";

function SupervisorDashboard() {
  return (
    <section className="supervisor-dashboard">
      <h2>Supervisor Dashboard</h2>
      <p className="supervisor-dashboard__intro">
        Manage campus jobs, manager accounts, and employee scheduling.
      </p>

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

        <Link
          className="supervisor-dashboard__card"
          to="/supervisor/assignments"
        >
          <span className="supervisor-dashboard__card-title">
            Assign a job
          </span>
          <span className="supervisor-dashboard__card-description">
            Connect a student to an active campus job.
          </span>
        </Link>

        <Link
          className="supervisor-dashboard__card"
          to="/supervisor/schedule"
        >
          <span className="supervisor-dashboard__card-title">
            Create a shift
          </span>
          <span className="supervisor-dashboard__card-description">
            Schedule work for an existing job.
          </span>
        </Link>

        <Link
          className="supervisor-dashboard__card"
          to="/supervisor/corrections"
        >
          <span className="supervisor-dashboard__card-title">
            Review correction requests
          </span>
          <span className="supervisor-dashboard__card-description">
            View and respond to pending time corrections.
          </span>
        </Link>
      </div>
    </section>
  );
}

export default SupervisorDashboard;
