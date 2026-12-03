import { useEffect, useState } from "react";
import api from "../api/backendApi";
import StudentLayout from "../components/StudentLayout";
import { useToast } from "../components/ToastContext";
import "./StudentJobs.css";

function StudentJobs() {
  const { showToast } = useToast();
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [statements, setStatements] = useState({});
  const [answers, setAnswers] = useState({});
  const [appliedJobIds, setAppliedJobIds] = useState([]);
  const [staleJobIds, setStaleJobIds] = useState([]);
  const [submittingId, setSubmittingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([api.get("/jobs/open", { signal }), api.get("/jobs/applications", { signal })])
      .then(([jobsResponse, applicationsResponse]) => {
        if (signal.aborted) return;
        setJobs(jobsResponse.data);
        setApplications(applicationsResponse.data);
        setAppliedJobIds(
          applicationsResponse.data.map((application) => application.jobId)
        );
      })
      .catch((error) => {
        if (signal.aborted) return;
        console.error(error);
        setMessage("Could not load your jobs and applications.");
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const markApplied = (jobId) => {
    setAppliedJobIds((current) =>
      current.includes(jobId) ? current : [...current, jobId]
    );
  };

  const refreshQuestionnaire = async (jobId) => {
    try {
      const { data } = await api.get("/jobs/open");
      const updatedJob = data.find((job) => job.id === jobId);
      setJobs((current) => updatedJob
        ? current.map((job) => job.id === jobId ? updatedJob : job)
        : current.filter((job) => job.id !== jobId)
      );
      setAnswers((current) => ({ ...current, [jobId]: {} }));
      setStaleJobIds((current) => current.filter((id) => id !== jobId));
      setMessage(updatedJob
        ? "The questionnaire changed. Review the current questions before applying."
        : "This job is no longer accepting applications."
      );
    } catch {
      setMessage("Could not reload the questionnaire. Use Reload questions to try again.");
    }
  };

  const applyToJob = async (event, job) => {
    event.preventDefault();
    const jobId = job.id;
    const questions = job.questionnaire?.questions ?? [];
    const jobAnswers = answers[jobId] ?? {};
    const submittedAnswers = questions.map((question) => ({
      questionId: question.id,
      answer: jobAnswers[question.id] ?? "",
    }));

    if (questions.some((question) => question.required && !jobAnswers[question.id]?.trim())) {
      setMessage("Answer all required questions before applying.");
      return;
    }

    setMessage("");
    setSubmittingId(jobId);

    try {
      await api.post(`/jobs/${jobId}/applications`, {
        applicationStatement: statements[jobId] || "",
        questionnaireRevision: job.questionnaire?.revision,
        answers: submittedAnswers,
      });
    } catch (error) {
      const { code, detail } = error.response?.data ?? {};
      if (code === "ALREADY_APPLIED") {
        markApplied(jobId);
        setMessage("You have already applied to this job.");
      } else if (code === "APPLICATIONS_CLOSED") {
        setJobs((current) => current.filter((openJob) => openJob.id !== jobId));
        setMessage("This job is no longer accepting applications.");
      } else if (code === "STALE_QUESTIONNAIRE") {
        setStaleJobIds((current) => [...current, jobId]);
        await refreshQuestionnaire(jobId);
      } else {
        showToast(detail || "Could not submit your application. Try again.", "error");
      }
      setSubmittingId("");
      return;
    }

    markApplied(jobId);
    try {
      const applicationsResponse = await api.get("/jobs/applications");
      setApplications(applicationsResponse.data);
      showToast("Application submitted.", "success");
    } catch {
      showToast("Application submitted.", "success");
      setMessage("Could not refresh your application list. Reload the page to see your updated applications.");
    } finally {
      setSubmittingId("");
    }
  };

  return (
    <StudentLayout
      title="Available Jobs"
      subtitle="Browse open campus jobs and submit an application."
    >
      {message && (
        <p className="student-jobs__message" role="status">
          {message}
        </p>
      )}

      <section className="student-jobs__applications" aria-labelledby="my-applications-heading">
        <div className="student-jobs__section-heading">
          <h2 id="my-applications-heading">My Applications</h2>
          <p>Track the jobs you have applied to and their current status.</p>
        </div>

        {loading ? (
          <p className="student-jobs__state">Loading your applications…</p>
        ) : applications.length === 0 ? (
          <p className="student-jobs__state">
            You have not applied to any jobs yet.
          </p>
        ) : (
          <div className="student-jobs__application-list">
            {applications.map((application) => (
              <article
                className="student-application-card"
                key={application.applicationId}
              >
                <div>
                  <h3>{application.jobTitle}</h3>
                  <p className="student-application-card__department">
                    {application.department}
                  </p>
                </div>
                <span
                  className={`student-application-card__status student-application-card__status--${application.status.toLowerCase()}`}
                >
                  {application.status}
                </span>
                {application.applicationStatement && (
                  <p className="student-application-card__statement">
                    {application.applicationStatement}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="student-jobs__section-heading student-jobs__available-heading">
        <h2>Available Jobs</h2>
        <p>Browse open campus jobs and submit an application.</p>
      </div>

      {loading ? (
        <p className="student-jobs__state">Loading available jobs…</p>
      ) : jobs.length === 0 ? (
        <p className="student-jobs__state">
          No jobs are currently accepting applications.
        </p>
      ) : (
        <div className="student-jobs__list">
          {jobs.map((job) => {
            const alreadyApplied = appliedJobIds.includes(job.id);
            const needsRefresh = staleJobIds.includes(job.id);
            const isSubmitting = submittingId === job.id;

            return (
              <article className="student-job-card" key={job.id}>
                <h2 className="student-job-card__title">{job.title}</h2>
                <p className="student-job-card__department">
                  {job.department}
                </p>
                <p className="student-job-card__description">
                  {job.description}
                </p>

                <form onSubmit={(event) => applyToJob(event, job)}>
                  <label className="student-job-card__statement">
                    Application statement (optional)
                    <textarea
                      className="student-job-card__textarea"
                      rows={4}
                      value={statements[job.id] || ""}
                      onChange={(event) =>
                        setStatements((current) => ({
                          ...current,
                          [job.id]: event.target.value,
                        }))
                      }
                      disabled={alreadyApplied || isSubmitting}
                    />
                  </label>

                  {!alreadyApplied && job.questionnaire?.questions.map((question) => (
                    <label className="student-job-card__statement" key={question.id}>
                      {question.prompt} ({question.required ? "required" : "optional"})
                      <textarea
                        className="student-job-card__textarea"
                        rows={3}
                        maxLength={2000}
                        required={question.required}
                        disabled={isSubmitting || needsRefresh}
                        value={answers[job.id]?.[question.id] ?? ""}
                        onChange={(event) =>
                          setAnswers((current) => ({
                            ...current,
                            [job.id]: { ...current[job.id], [question.id]: event.target.value },
                          }))
                        }
                      />
                    </label>
                  ))}

                  {needsRefresh ? (
                    <button
                      className="student-job-card__apply"
                      type="button"
                      disabled={Boolean(submittingId)}
                      onClick={async () => {
                        setSubmittingId(job.id);
                        await refreshQuestionnaire(job.id);
                        setSubmittingId("");
                      }}
                    >
                      Reload questions
                    </button>
                  ) : (
                    <button
                      className="student-job-card__apply"
                      type="submit"
                      disabled={alreadyApplied || Boolean(submittingId)}
                    >
                      {alreadyApplied ? "Applied" : isSubmitting ? "Submitting…" : "Apply"}
                    </button>
                  )}
                </form>
              </article>
            );
          })}
        </div>
      )}
    </StudentLayout>
  );
}

export default StudentJobs;
