import React from "react";
import { api, types, modes, form, Field, site } from "../web-common.jsx";
import { JobCriteria } from "./talent-ui.jsx";
export default function Post({ c }) {
  const limit = c.u?.plan?.jobs ?? Infinity;
  const full = c.u?.activeJobs >= limit;
  return (
    <section className="dashpanel work-post">
      <a className="accent" href="#company?tab=jobs">
        Cancel and return to job posts
      </a>
      <p>Describe the work, who you’re looking for and what you’ll pay.</p>
      {limit < Infinity && (
        <p className="trial-note" role="status">
          <b>
            {c.u.activeJobs} of {limit} active jobs used.
          </b>{" "}
          {full && "Close a job to post another, or "}
          <a href={site.jobs + "#plans"}>{full ? "choose a bigger plan" : "See plans"}</a>
          {full && "."}
        </p>
      )}
      <form
        className="gridform"
        onSubmit={(e) => {
          e.preventDefault();
          const data = form(e);
          c.run(async () => {
            const posted = await api("jobs", data);
            await c.refresh();
            c.go("company?tab=jobs&published=" + posted.shareKey);
            c.say("Job published.");
          });
        }}
      >
        <Field label="Job title" name="title" required />
        <Field
          label="Company"
          name="company"
          defaultValue={c.u?.recruiter?.company}
          required
        />
        <Field label="Location" name="location" required />
        <Field label="Salary range and currency" name="salary" required />
        <Field label="Job type" name="type" list={types} />
        <Field label="Workplace" name="mode" list={modes} />
        <Field
          label="Description and requirements"
          name="description"
          span
          area={6}
          maxLength={5000}
          required
        />
        <Field label="Skills" span name="skills" maxLength={400} required />
        <JobCriteria />
        <small className="full">
          Handpick deletes this job, its application records and its public link
          30 days after publication. You can close applications earlier.
          Once published, you can review an automatic LinkedIn draft and choose when to share it.
        </small>
        <button className="btn full" disabled={full}>
          Publish job
        </button>
      </form>
    </section>
  );
}
