import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  Sparkles,
} from "lucide-react";
import { JobLink } from "../job-links.jsx";
import { JobBadge } from "../job-badge.jsx";
import { LinkedInIcon } from "./linkedin.jsx";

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
    ],
    ...rows.map(({ job, count, saved }) => [
      job.title,
      job.location,
      job.mode,
      job.active ? "Active" : "Closed",
      count,
      saved,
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
  const [sort, setSort] = useState(null);
  const [page, setPage] = useState(0);
  const savedIds = new Set(shortlist.map((p) => p.id));
  const counts = new Map();
  for (const person of applicants) {
    const entry = counts.get(person.job) || { count: 0, saved: 0 };
    entry.count++;
    if (savedIds.has(person.id)) entry.saved++;
    counts.set(person.job, entry);
  }
  const q = search.trim().toLowerCase();
  const rows = jobs
    .filter(
      (j) =>
        (status === "all" || Boolean(j.active) === (status === "active")) &&
        [j.title, j.location, j.mode, j.skills].some((v) =>
          v?.toLowerCase().includes(q),
        ),
    )
    .map((job) => ({
      job,
      title: job.title,
      active: Number(job.active),
      ...(counts.get(job.id) || { count: 0, saved: 0 }),
    }));
  if (sort)
    rows.sort(
      (a, b) =>
        (sort.key === "title"
          ? a.title.localeCompare(b.title)
          : a[sort.key] - b[sort.key]) * sort.order,
    );
  const size = overview ? 5 : 12,
    pages = Math.ceil(rows.length / size),
    current = Math.max(0, Math.min(page, pages - 1));
  const most = rows.reduce((max, r) => Math.max(max, r.count), 1);
  const sortBy = (key) => {
    setPage(0);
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
              setPage(0);
            }}
          />
        </label>
        <select
          aria-label="Filter job status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(0);
          }}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="closed">Closed</option>
        </select>
        <select
          className="report-sort"
          aria-label="Sort job posts"
          value={sort ? sort.key + ":" + sort.order : ""}
          onChange={(e) => {
            const [key, order] = e.target.value.split(":");
            setPage(0);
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
        <button
          className="report-download"
          title="Export filtered jobs as CSV"
          aria-label="Export job report"
          disabled={!rows.length}
          onClick={() => saveReport(rows)}
        >
          <Download size={16} />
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
                  const Icon = active
                    ? sort.order === 1
                      ? ArrowUp
                      : ArrowDown
                    : ArrowUpDown;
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
                        {label} <Icon size={13} />
                      </button>
                    </th>
                  );
                })}
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows
                .slice(current * size, (current + 1) * size)
                .map(({ job, count, saved }) => (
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
                    <td>
                      <div className="job-actions">
                        {!!job.active && <JobLink job={job} compact />}
                        {!!job.active && (
                          <button className="li-table" title="Share on LinkedIn" aria-label={"LinkedIn post for " + job.title} onClick={() => change("linkedin", job.id)}>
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
                          <ChevronRight size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {pages > 1 && (
            <div className="report-pager">
              <span>
                {current * size + 1}–
                {Math.min(current * size + size, rows.length)} of {rows.length}{" "}
                jobs
              </span>
              <button
                aria-label="Previous jobs"
                disabled={!current}
                onClick={() => setPage(current - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                aria-label="Next jobs"
                disabled={current + 1 === pages}
                onClick={() => setPage(current + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="report-empty">
          {jobs.length ? (
            <>
              <b>No jobs match these filters.</b>
              <button
                onClick={() => {
                  setSearch("");
                  setStatus("all");
                  setPage(0);
                }}
              >
                Clear filters
              </button>
            </>
          ) : (
            "Post a role to start tracking applications."
          )}
        </div>
      )}
    </section>
  );
}
