import React, { useState } from "react";
import { Ellipsis, Search, Sparkles } from "lucide-react";
import { JobLink } from "../job-links.jsx";
import { JobBadge } from "../job-badge.jsx";
import { LinkedInIcon } from "./linkedin.jsx";
import { DataPager } from "../pagination.jsx";

function saveReport(rows) {
  const escape = (value) => {
    const text = String(value ?? "");
    return (
      '"' +
      (/^\s*[=+@-]/.test(text) ? "'" : "") +
      text.replaceAll('"', '""') +
      '"'
    );
  };
  const data = [
    [
      "Job title",
      "Location",
      "Workplace",
      "Status",
      "Applications",
      "Shortlisted applicants",
      "Offers",
    ],
    ...rows.map(({ job, count, saved, offers }) => [
      job.title,
      job.location,
      job.mode,
      job.active ? "Active" : "Closed",
      count,
      saved,
      offers,
    ]),
  ];
  const csv = data.map((row) => row.map(escape).join(",")).join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "handpick-job-report.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const columns = [
  ["title", "Job title"],
  ["active", "Status"],
  ["count", "Applications"],
  ["saved", "Shortlisted"],
  ["offers", "Offers"],
];

export default function JobTable({
  initialStatus,
  jobs,
  applicants,
  shortlist,
  open,
  change,
  overview,
  canCompare,
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(initialStatus);
  const [mode, setMode] = useState("all");
  const [activity, setActivity] = useState("all");
  const [sort, setSort] = useState(null);
  const [pageSize, setPageSize] = useState(overview ? 5 : 10);
  const [offset, setOffset] = useState(0);

  const savedIds = new Set(shortlist.map((p) => p.id));
  const counts = new Map();
  for (const person of applicants) {
    const entry = counts.get(person.job) || { count: 0, saved: 0, offers: 0 };
    entry.count++;
    if (savedIds.has(person.id)) entry.saved++;
    if (
      person.offerStatus ||
      person.status === "offer" ||
      person.status === "hired"
    ) {
      entry.offers++;
    }
    counts.set(person.job, entry);
  }

  const q = search.trim().toLowerCase();
  const rows = jobs
    .map((job) => ({
      job,
      title: job.title,
      active: Number(job.active),
      ...(counts.get(job.id) || { count: 0, saved: 0, offers: 0 }),
    }))
    .filter(({ job, count, offers }) => {
      if (status !== "all" && Boolean(job.active) !== (status === "active")) {
        return false;
      }
      if (mode !== "all" && String(job.mode || "") !== mode) {
        return false;
      }
      if (activity === "has_applicants" && count === 0) return false;
      if (activity === "has_offers" && offers === 0) return false;
      if (activity === "no_applicants" && count > 0) return false;
      if (!q) return true;
      return [job.title, job.location, job.mode, job.type, job.skills].some(
        (v) => v?.toLowerCase().includes(q),
      );
    });

  if (sort) {
    rows.sort(
      (a, b) =>
        (sort.key === "title"
          ? a.title.localeCompare(b.title)
          : a[sort.key] - b[sort.key]) * sort.order,
    );
  }

  const safeOffset = offset >= rows.length ? 0 : offset;
  const most = rows.reduce((max, r) => Math.max(max, r.count), 1);
  const hasFilters = Boolean(
    q || status !== "all" || mode !== "all" || activity !== "all",
  );

  const clearFilters = () => {
    setSearch("");
    setStatus("all");
    setMode("all");
    setActivity("all");
    setOffset(0);
  };

  const sortBy = (key) => {
    setOffset(0);
    setSort({
      key,
      order: sort?.key === key ? -sort.order : key === "title" ? 1 : -1,
    });
  };

  return (
    <section className="hiring-table" aria-label="Job performance">
      <div className="report-controls">
        <h2>
          {overview ? "Job performance" : "All job posts"}{" "}
          <small>{rows.length}</small>
        </h2>
        <label>
          <Search size={16} />
          <input
            type="search"
            value={search}
            placeholder="Search jobs"
            aria-label="Search job posts"
            onChange={(e) => {
              setSearch(e.target.value);
              setOffset(0);
            }}
          />
        </label>
        <select
          aria-label="Filter job status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setOffset(0);
          }}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="closed">Closed</option>
        </select>
        <select
          aria-label="Filter workplace mode"
          value={mode}
          onChange={(e) => {
            setMode(e.target.value);
            setOffset(0);
          }}
        >
          <option value="all">All modes</option>
          <option value="Remote">Remote</option>
          <option value="Hybrid">Hybrid</option>
          <option value="On-site">On-site</option>
        </select>
        <select
          aria-label="Filter applicant activity"
          value={activity}
          onChange={(e) => {
            setActivity(e.target.value);
            setOffset(0);
          }}
        >
          <option value="all">All activity</option>
          <option value="has_applicants">Has applicants</option>
          <option value="has_offers">Has offers</option>
          <option value="no_applicants">No applicants yet</option>
        </select>
        <select
          className="report-sort"
          aria-label="Sort job posts"
          value={sort ? sort.key + ":" + sort.order : ""}
          onChange={(e) => {
            const [key, order] = e.target.value.split(":");
            setOffset(0);
            setSort(key ? { key, order: Number(order) } : null);
          }}
        >
          <option value="">Default order</option>
          {columns.flatMap(([key, label]) =>
            [1, -1].map((order) => (
              <option key={key + order} value={key + ":" + order}>
                {label} · {order === 1 ? "ascending" : "descending"}
              </option>
            )),
          )}
        </select>
        {hasFilters && (
          <button
            type="button"
            className="report-reset"
            onClick={clearFilters}
          >
            Reset
          </button>
        )}
        <button
          className="report-download"
          title="Export filtered jobs as CSV"
          aria-label="Export job report"
          disabled={!rows.length}
          onClick={() => saveReport(rows)}
        >
          Export
        </button>
      </div>
      {rows.length ? (
        <>
          <table>
            <thead>
              <tr>
                {columns.map(([key, label]) => {
                  const active = sort?.key === key;
                  return (
                    <th
                      key={key}
                      scope="col"
                      aria-sort={
                        active
                          ? sort.order === 1
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      <button onClick={() => sortBy(key)}>
                        {label}
                        {active && (
                          <span>{sort.order === 1 ? "Asc" : "Desc"}</span>
                        )}
                      </button>
                    </th>
                  );
                })}
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows
                .slice(safeOffset, safeOffset + pageSize)
                .map(({ job, count, saved, offers }) => (
                  <tr className="jobline" key={job.id}>
                    <td>
                      <button
                        className="dashitem"
                        onClick={() => open({ job })}
                      >
                        <JobBadge job={job} />
                        <span>
                          <b>{job.title}</b>
                          <small>
                            {job.location} · {job.mode}
                          </small>
                        </span>
                      </button>
                    </td>
                    <td>
                      <span
                        className={job.active ? "liveflag" : "liveflag off"}
                      >
                        {job.active ? "Active" : "Closed"}
                      </span>
                    </td>
                    <td>
                      <button
                        className="job-count"
                        aria-label={count + " applications for " + job.title}
                        onClick={() => change("applicants", job.id)}
                      >
                        {count}
                        <i aria-hidden="true">
                          <i style={{ width: (count / most) * 100 + "%" }} />
                        </i>
                        <span>Applications</span>
                      </button>
                    </td>
                    <td className="job-saved">
                      {saved}
                      <span> Shortlisted</span>
                    </td>
                    <td className="job-saved">
                      <button
                        type="button"
                        className="job-offer-count"
                        aria-label={offers + " offers for " + job.title}
                        onClick={() => change("applicants", job.id, false, "offer")}
                      >
                        {offers}
                        <span> Offers</span>
                      </button>
                    </td>
                    <td>
                      <div className="job-actions">
                        {!!job.active && <JobLink job={job} compact />}
                        {!!job.active && (
                          <button
                            className="li-table"
                            title="Share on LinkedIn"
                            aria-label={"LinkedIn post for " + job.title}
                            onClick={() => change("linkedin", job.id)}
                          >
                            <LinkedInIcon size={16} />
                          </button>
                        )}
                        {canCompare && (
                          <button
                            title="Review resumes"
                            aria-label={"Review resumes for " + job.title}
                            onClick={() => change("ai", job.id)}
                          >
                            <Sparkles size={17} />
                          </button>
                        )}
                        <button
                          title="Manage job"
                          aria-label={"Manage " + job.title}
                          onClick={() => open({ job })}
                        >
                          <Ellipsis size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          <DataPager
            className="report-pager-bar"
            total={rows.length}
            limit={pageSize}
            offset={safeOffset}
            onPageChange={setOffset}
            onLimitChange={(next) => {
              setPageSize(next);
              setOffset(0);
            }}
            pageSizes={overview ? [5, 10, 25] : [10, 25, 50]}
            itemLabel="jobs"
          />
        </>
      ) : (
        <div className="report-empty">
          {jobs.length ? (
            <>
              <b>No jobs match these filters.</b>
              <button onClick={clearFilters}>Clear filters</button>
            </>
          ) : (
            "Post a role to start tracking applications."
          )}
        </div>
      )}
    </section>
  );
}
