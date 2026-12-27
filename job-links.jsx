import React, { useEffect, useRef, useState } from "react";
import { Check, Link2, Mail, Share2 } from "lucide-react";
import { roles } from "./company-sample.js";
import { site } from "./web-common.jsx";
import { currencies } from "./talent.js";
import { jobForReader } from "./job-preview.js";

// Session-only demo jobs have no public database row. Only their public text is
// included in the fragment. A preview never supplies an ID to an application.
const previewFields = [
  "title",
  "company",
  "location",
  "mode",
  "type",
  "description",
  "skills",
  "minYears",
  "budget",
  "currency",
  "radius",
];
export function jobURL(job) {
  const url = new URL(site.jobs, window.location.origin);
  const sample = !job.shareKey && roles.find((r) => r.id === job.id);
  const params = new URLSearchParams({
    ref: job.shareKey || (sample ? "sample-" + sample.id : "preview"),
  });
  if (!job.shareKey && !sample) {
    for (const field of previewFields)
      if (job[field]) params.set(field, job[field]);
  }
  url.hash = "job?" + params;
  return url.href;
}

export function JobLink({ job, compact = false }) {
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState(false);
  const field = useRef(null);
  const url = jobURL(job);
  const title = job.title + " at " + job.company;
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2400);
    return () => clearTimeout(timer);
  }, [copied]);
  useEffect(() => {
    if (fallback) field.current?.select();
  }, [fallback]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setFallback(false);
    } catch {
      setFallback(true);
      field.current?.select();
    }
  }
  const button = (
    <button
      type="button"
      className={"copy-job" + (copied ? " done" : "")}
      onClick={copy}
      title={"Copy link to " + title}
      aria-label={(copied ? "Copied link to " : "Copy link to ") + title}
    >
      {copied ? <Check size={16} /> : <Link2 size={16} />}
      <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
    </button>
  );
  const input = (
    <input
      ref={field}
      readOnly
      aria-label={"Job link for " + title}
      value={url}
      onFocus={(e) => e.target.select()}
      onClick={(e) => e.target.select()}
    />
  );
  if (compact)
    return (
      <div className="copy-inline">
        {button}
        {fallback && (
          <div className="copy-fallback">
            <small>Copy this link manually</small>
            {input}
          </div>
        )}
      </div>
    );
  return (
    <section className="share-job" aria-label="Share job">
      <div className="share-head">
        <b>{job.shareKey ? "Share this job" : "Share preview"}</b>
        <a href={url} target="_blank" rel="noopener noreferrer">
          Open job
        </a>
      </div>
      <div className="job-url">
        {input}
        {button}
      </div>
      {fallback && <small role="status">Select and copy the link above.</small>}
      <div className="share-actions">
        <a
          href={
            "mailto:?subject=" +
            encodeURIComponent(title) +
            "&body=" +
            encodeURIComponent(title + "\n" + url)
          }
        >
          <Mail size={16} />
          Share by email
        </a>
        {typeof navigator.share === "function" && (
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.share({ title, text: title, url });
              } catch (e) {
                if (e.name !== "AbortError") setFallback(true);
              }
            }}
          >
            <Share2 size={16} />
            Share
          </button>
        )}
      </div>
      {!job.shareKey && (
        <small>This read-only preview cannot accept applications.</small>
      )}
      {["localhost", "127.0.0.1"].includes(location.hostname) && (
        <small>This local link works only on this computer.</small>
      )}
    </section>
  );
}

async function getOpening(query, api, demo) {
  const params = new URLSearchParams(query);
  const key = params.get("ref") || "";
  if (!key && /^\d+$/.test(params.get("id")))
    return api("job/" + params.get("id"));
  // A public site only shows jobs that exist, never text supplied by a link.
  if (demo && /^sample-[0-9]+$/.test(key)) {
    const sample = roles.find((r) => "sample-" + r.id === key);
    if (sample) return { ...sample, preview: true };
  }
  if (
    demo &&
    key === "preview" &&
    query.length < 60000 &&
    params.get("title")
  ) {
    const fields = Object.fromEntries(
      previewFields.map((k) => [
        k,
        (params.get(k) || "").slice(
          0,
          k === "description" ? 5000 : k === "skills" ? 400 : 120,
        ),
      ]),
    );
    for (const key of ["minYears", "budget", "radius"]) {
      fields[key] = /^\d{1,10}$/.test(fields[key]) ? Number(fields[key]) : null;
    }
    if (!currencies.includes(fields.currency)) fields.budget = null;
    return { ...fields, preview: true };
  }
  if (!/^[a-f0-9]{24}$/.test(key)) throw Error("Job unavailable");
  return api("openings/" + key);
}

export function SharedOpening({ c, query, api, Detail }) {
  const [job, setJob] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (c.info.demo === undefined) return;
    let active = true;
    getOpening(query, api, c.info.demo)
      .then((item) => {
        if (active) {
          setError("");
          setJob(item.preview ? jobForReader(item, c.u) : item);
          document.title = item.title + " at " + item.company + " · Handpick";
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [query, c.u?.id, c.info.demo]);
  return (
    <section className="public-opening">
      <a className="browse-openings" href="#jobs">
        Browse all jobs
      </a>
      {error ? (
        <article>
          <h2>Job unavailable</h2>
          <p>
            {error === "Job unavailable"
              ? "This link is invalid or the job has been removed."
              : error}
          </p>
        </article>
      ) : !job ? (
        <p role="status">Loading job…</p>
      ) : (
        <article>
          <div className="opening-status">
            <span
              className={
                job.preview
                  ? "demo-tag"
                  : job.active
                    ? "liveflag"
                    : "liveflag off"
              }
            >
              {job.preview
                ? "Sample job"
                : job.active
                  ? "Open for applications"
                  : "Applications closed"}
            </span>
            {job.created && (
              <small>
                Posted{" "}
                {new Date(job.created).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </small>
            )}
            {job.active && !job.preview ? <JobLink job={job} compact /> : null}
          </div>
          {job.preview && (
            <p className="hint">
              This is a read-only preview. Applications are disabled.
            </p>
          )}
          <Detail c={c} j={job} />
          {!!job.mine && (
            <a href={site.talent + "#company?tab=jobs"} className="btn">
              Manage job posts
            </a>
          )}
        </article>
      )}
    </section>
  );
}
