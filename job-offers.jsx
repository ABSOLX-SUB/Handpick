import React, { useEffect, useState } from "react";
import { Bell, BellRing } from "lucide-react";

function NoticeLink() {
  return (
    <a href="#privacy" target="_blank" rel="noopener noreferrer">
      Privacy policy
    </a>
  );
}
function preference(c, api, enabled, source) {
  c.run(async () => {
    await api("offers", { enabled, source });
    await c.refresh();
    c.say(
      enabled
        ? "Job matches are on. View them in your account."
        : "Job matches turned off.",
    );
  });
}
export function OfferChoice({ c, api, external = false, checked, onChange }) {
  if (c.info.offers?.enabled)
    return (
      <div className="offer-note enabled">
        <BellRing size={17} />
        Job matches are on.
        <button onClick={() => c.go("account")}>Manage</button>
      </div>
    );
  if (external)
    return (
      <aside className="offer-note listing-opt">
        <strong>
          <Bell size={16} /> Get new job matches
        </strong>
        <div>
          Use your profile’s role, skills and location for private matches in
          your account. Turn off anytime. <NoticeLink />
        </div>
        <button
          disabled={c.busy}
          onClick={() =>
            c.u?.role
              ? preference(c, api, true, "listing")
              : c.open(c.u ? "profile" : "account")
          }
        >
          {c.u?.role
            ? "Turn on matches"
            : c.u
              ? "Create a job seeker profile"
              : "Sign in to set up matches"}
        </button>
      </aside>
    );
  if (!c.u?.role) return null;
  return (
    <aside className="offer-note">
      <label className="consent">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-describedby="offer-explainer"
        />
        <span>
          Save my preferences for new job matches <small>Optional</small>
        </span>
      </label>
      <div id="offer-explainer">
        Use my role, skills and location to show matches in my account. This
        won’t change my profile visibility or sign me up for email. I can turn
        it off anytime. <NoticeLink />
      </div>
    </aside>
  );
}
export function ProfileJobs({ c, api, Job }) {
  const [jobs, setJobs] = useState(null),
    [error, setError] = useState(""),
    [limit, more] = useState(6);
  useEffect(() => {
    let active = true;
    api("profile/jobs")
      .then((data) => {
        if (active) {
          setJobs(data.jobs);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [api, c.version]);
  return (
    <section className="profile-jobs" aria-label="Profile search results">
      <div className="row">
        <h3>Jobs for you</h3>
        <a href="#jobs">Browse all jobs</a>
      </div>
      <p>Based on your target role, skills, location and work preferences.</p>
      {error ? (
        <p role="alert">
          {error} <button onClick={() => c.run(c.refresh)}>Try again</button>
        </p>
      ) : !jobs ? (
        <p role="status">Finding jobs…</p>
      ) : jobs.length ? (
        <>
          <div className="jobgrid">
            {jobs.slice(0, limit).map((j) => (
              <Job c={c} j={j} key={j.id} />
            ))}
          </div>
          {jobs.length > limit && (
            <button className="btn outline" onClick={() => more(limit + 6)}>
              Show more matches
            </button>
          )}
        </>
      ) : (
        <p>
          We couldn’t find a close match yet.{" "}
          <a href="#profile">Update your role or skills</a> or{" "}
          <a href="#jobs">search all openings</a>.
        </p>
      )}
    </section>
  );
}
export function OfferPanel({ c, api, Job, settingsOnly }) {
  const { enabled, changed } = c.info.offers;
  const [jobs, setJobs] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (!enabled || settingsOnly) {
      setJobs(null);
      setError("");
      return;
    }
    let current = true;
    api("offers")
      .then((result) => {
        if (current) {
          setJobs(result.jobs);
          setError("");
        }
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [enabled, c.version, api, settingsOnly]);
  return (
    <section className="offer-panel" aria-label="Job matches">
      <div className="offer-head">
        <span className="offer-icon">
          {enabled ? <BellRing size={21} /> : <Bell size={21} />}
        </span>
        <div>
          <h3>{enabled ? "Your latest job matches" : "Get new job matches"}</h3>
          <p>
            {enabled
              ? "Based on your role and skills, with jobs in your country first. Check back after the evening update."
              : "Save your preference to see jobs that match your role, skills and location here. You can turn this off anytime."}
          </p>
          <small>
            {changed
              ? "Turned " +
                (enabled ? "on" : "off") +
                " " +
                new Date(changed).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                }) +
                " · "
              : ""}
            Private · In your account only · <NoticeLink />
          </small>
        </div>
        <button
          disabled={c.busy}
          className={"btn " + (enabled ? "outline" : "")}
          onClick={() => preference(c, api, !enabled, "account")}
        >
          {enabled ? "Turn off matches" : "Turn on matches"}
        </button>
      </div>
      {enabled &&
        !settingsOnly &&
        (error ? (
          <p role="alert">
            {error} <button onClick={() => c.run(c.refresh)}>Try again</button>
          </p>
        ) : !jobs ? (
          <p role="status">Finding jobs…</p>
        ) : jobs.length ? (
          <div className="jobgrid">
            {jobs.map((j) => (
              <Job c={c} j={j} key={j.id} />
            ))}
          </div>
        ) : (
          <p>
            No open matches right now. <a href="#profile">Update your skills</a>{" "}
            or <a href="#jobs">browse jobs</a>.
          </p>
        ))}
    </section>
  );
}
