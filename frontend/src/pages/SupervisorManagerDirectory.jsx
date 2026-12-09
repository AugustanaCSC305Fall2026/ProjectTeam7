import { useState } from "react";

function SupervisorManagerDirectory({
  jobs,
  jobsLoading,
  jobsError,
  managers,
  managersLoading,
  managersError,
}) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const jobsByManager = new Map();

  for (const { managerId, title } of jobs) {
    if (!managerId) continue;
    const titles = jobsByManager.get(managerId) ?? [];
    titles.push(title);
    jobsByManager.set(managerId, titles);
  }

  const matches = managers.map(({ id, firstName, lastName, email }) => ({
    id,
    name: [firstName, lastName].filter(Boolean).join(" "),
    email,
    titles: jobsByManager.get(id) ?? [],
  })).filter(({ name, email, titles }) =>
    [name, email, ...titles].some((text) => text?.toLowerCase().includes(term))
  );

  let statusMessage;
  if (managersLoading) statusMessage = "Loading managers…";
  else if (managersError) statusMessage = "Manager directory unavailable.";
  else if (!managers.length) statusMessage = "No managers yet.";
  else if (!matches.length) statusMessage = "No managers match your search.";

  return (
    <section className="manager-directory" aria-labelledby="manager-directory-heading">
      <h3 id="manager-directory-heading">Manager Directory</h3>
      <label className="manager-directory__search">
        Search managers
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder="Name, email, or job title" disabled={managersLoading || Boolean(managersError)} />
      </label>
      {statusMessage ? (
        <p role="status">{statusMessage}</p>
      ) : (
        <ul className="manager-directory__list">
          {matches.map(({ id, name, email, titles }) => (
            <li key={id} className="job-card manager-directory__manager">
              <div>
                <h4>{name || email}</h4>
                {name && <p>{email}</p>}
              </div>
              <div>
                {jobsLoading ? (
                  <p>Loading assignment…</p>
                ) : jobsError ? (
                  <p>Assignment unavailable</p>
                ) : (
                  <>
                    <span className={titles.length ? "manager-directory__assigned" : "manager-directory__status"}>
                      {titles.length ? "Assigned" : "Unassigned"}
                    </span>
                    {titles.length > 0 && <p>{titles.join(", ")}</p>}
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default SupervisorManagerDirectory;
