import { setTimeout as wait } from "node:timers/promises";
import { clean } from "./job-details.js";
import { regionCode } from "./regions.js";

const text = (value) => clean(value).replace(/\s+/g, " ").trim();
const types = {
  "full-time": "Full-time",
  "part-time": "Part-time",
  contract: "Contract",
  freelance: "Freelance",
  internship: "Internship",
};
export function remoteEntry(job, now = Date.now()) {
  const id = String(job.id),
    url = new URL(job.url);
  if (
    !/^\d+$/.test(id) ||
    url.origin !== "https://jobicy.com" ||
    url.username ||
    url.password ||
    !url.pathname.startsWith("/jobs/" + id + "-")
  )
    throw Error("Invalid Jobicy posting link");
  const title = text(job.jobTitle),
    company = text(job.companyName),
    created = Date.parse(job.pubDate);
  if (!title || !company || !Number.isFinite(created))
    throw Error("Invalid Jobicy listing");
  const closes = Date.parse(job.expiryDate) || null;
  if (closes && closes <= now) return null;
  const geo = text(job.jobGeo),
    location =
      /^(worldwide|anywhere|global|worldwide remote|anywhere in the world)$/i.test(
        geo,
      )
        ? "Worldwide"
        : geo || "Check location requirements";
  const type = text(job.jobType?.[0]);
  const details = {
    closes,
    sections: [
      {
        title: "About the role",
        text: clean(job.jobDescription || job.jobExcerpt),
      },
    ].filter((s) => s.text),
  };
  if (job.salaryMin || job.salaryMax) {
    const range = [job.salaryMin, job.salaryMax]
      .filter((x) => Number(x) > 0)
      .map((x) => Number(x).toLocaleString("en-US"))
      .join(" – ");
    if (range)
      details.sections.unshift({
        title: "Compensation",
        text: [range, text(job.salaryCurrency), text(job.salaryPeriod)]
          .filter(Boolean)
          .join(" "),
      });
  }
  return {
    row: [
      "Jobicy:" + id,
      "Jobicy:remote",
      regionCode(location) || null,
      url.href,
      title,
      company,
      location,
      "Remote",
      text(job.jobLevel),
      (job.jobIndustry || []).map(text).filter(Boolean).join(" · "),
      types[type.toLowerCase().replace(" ", "-")] || type || "See listing",
      created,
    ],
    details,
  };
}

// A traversal uses the same filters and an opaque cursor on every page.
export async function remoteListings(
  signal,
  { request = fetch, pause = wait } = {},
) {
  const seen = new Set(),
    jobs = new Map();
  let cursor;
  do {
    const url = new URL("https://jobicy.com/api/jobs");
    url.searchParams.set("count", "100");
    if (cursor) {
      if (seen.has(cursor)) throw Error("Repeated Jobicy cursor");
      seen.add(cursor);
      await pause(1100, undefined, { signal });
      url.searchParams.set("cursor", cursor);
    }
    const res = await request(url, {
      redirect: "error",
      signal: AbortSignal.any(
        [signal, AbortSignal.timeout(25000)].filter(Boolean),
      ),
    });
    if (!res.ok) throw Error("Jobicy HTTP " + res.status);
    const page = await res.json();
    if (
      !page.success ||
      !Array.isArray(page.jobs) ||
      page.jobCount !== page.jobs.length ||
      typeof page.hasMore !== "boolean" ||
      (page.hasMore &&
        (!page.jobs.length ||
          typeof page.nextCursor !== "string" ||
          !page.nextCursor))
    )
      throw Error("Incomplete Jobicy page");
    for (const job of page.jobs) {
      const entry = remoteEntry(job);
      if (entry) jobs.set(entry.row[0], entry);
    }
    cursor = page.hasMore ? page.nextCursor : null;
  } while (cursor);
  return Array.from(jobs.values());
}
