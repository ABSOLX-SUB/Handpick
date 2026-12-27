import { leverBoards, leverListings, saveDetail } from "./job-details.js";
import { claimImport, eveningWindow, migrateSchedule } from "./job-schedule.js";
import { remoteListings } from "./remote-jobs.js";
import { itProListings } from "./itpro-jobs.js";
import { countries, marketName } from "./regions.js";
import { setTimeout as delay } from "node:timers/promises";

const markets = Object.keys(countries);
export const sources = Object.fromEntries(
  [
    "IFS1",
    "RHG",
    "AveryDennison",
    "Q4US",
    "NielsenIQ",
    "Eurofins",
    "SGS",
    "WesternDigital",
    "SopraSteria1",
    "Expeditors",
    "Ubisoft2",
    "Continental",
    "EgisGroup",
    "BESIX",
    "TurnerTownsend",
    "AccorHotel",
    "BoschGroup",
    "DeliveryHero",
    "AECOM2",
  ].map((board) => [board, markets]),
);
export const JOB_LIFETIME = 30 * 86400000;
export function migrateFeed(db) {
  migrateSchedule(db);
  const cols = db
    .prepare("PRAGMA table_info(jobs)")
    .all()
    .map((x) => x.name);
  for (const name of [
    "sourceKey",
    "feed",
    "country",
    "applyUrl",
    "checkedAt",
  ]) {
    if (!cols.includes(name))
      db.exec(
        "ALTER TABLE jobs ADD COLUMN " +
          name +
          (name === "checkedAt" ? " INTEGER" : " TEXT"),
      );
  }
  db.exec(`CREATE TABLE IF NOT EXISTS job_details(sourceKey TEXT PRIMARY KEY,content TEXT NOT NULL,updated INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS job_age ON jobs(created);
CREATE TABLE IF NOT EXISTS expired_sources(sourceKey TEXT PRIMARY KEY) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS job_sequence(singleton INTEGER PRIMARY KEY CHECK(singleton=1),last_id INTEGER NOT NULL);
INSERT OR IGNORE INTO job_sequence SELECT 1,coalesce(max(id),0) FROM jobs;
CREATE TRIGGER IF NOT EXISTS remember_job_id AFTER INSERT ON jobs BEGIN
 UPDATE job_sequence SET last_id=new.id WHERE last_id<new.id;
END;
CREATE TRIGGER IF NOT EXISTS delete_job_detail AFTER DELETE ON jobs WHEN old.sourceKey IS NOT NULL BEGIN
 DELETE FROM job_details WHERE sourceKey=old.sourceKey;
END;
CREATE UNIQUE INDEX IF NOT EXISTS importedKey ON jobs(sourceKey);
CREATE INDEX IF NOT EXISTS regional ON jobs(country,active,created);
CREATE INDEX IF NOT EXISTS feedIndex ON jobs(feed,checkedAt);
CREATE TRIGGER IF NOT EXISTS updateOpening AFTER UPDATE OF title,company,location,mode,skills,type ON jobs
BEGIN UPDATE openings SET title=new.title,company=new.company,location=new.location,mode=new.mode,skills=new.skills,type=new.type WHERE rowid=old.id; END;
CREATE TABLE IF NOT EXISTS feeds(id TEXT PRIMARY KEY,checkedAt INTEGER);`);
}
// Keep only public IDs to prevent an upstream refresh from reviving an expired ad.
export function expireJobs(db, now = Date.now()) {
  const cutoff = now - JOB_LIFETIME;
  if (!db.prepare("SELECT 1 FROM jobs WHERE created<=? LIMIT 1").get(cutoff))
    return 0;
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      "INSERT OR IGNORE INTO expired_sources SELECT sourceKey FROM jobs WHERE created<=? AND sourceKey IS NOT NULL",
    ).run(cutoff);
    const { changes } = db
      .prepare("DELETE FROM jobs WHERE created<=?")
      .run(cutoff);
    db.exec("COMMIT");
    return changes;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
const tidy = (v) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
export function normalize(post, board, code) {
  const { id, company, location: l } = post;
  if (
    !Object.hasOwn(sources, board) ||
    (!marketName(code) && l?.remote !== true) ||
    String(l?.country || "").toLowerCase() !== code ||
    !/^\d{8,24}$/.test(id) ||
    !tidy(post.name) ||
    !tidy(company?.name) ||
    !Number.isFinite(Date.parse(post.releasedDate))
  )
    throw Error("Unexpected listing format");
  const fields = [
    post.function?.label,
    post.department?.label,
    post.industry?.label,
  ]
    .map(tidy)
    .filter((s) => s && !/^(other|not applicable|unknown)$/i.test(s));
  const city = tidy(l.city).replace(/^,+|,+$/g, "").trim();
  const country = marketName(code),
    region = ["us", "ca"].includes(code) ? tidy(l.region) : "";
  const location =
    [city, region, country]
      .filter(
        (v, i, arr) =>
          v && arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i,
      )
      .join(", ") || "Check location requirements";
  const type =
    tidy(post.typeOfEmployment?.label).replace(/^Intern$/, "Internship") ||
    "See listing";
  const mode = l.remote
    ? "Remote"
    : l.hybrid
      ? "Hybrid"
      : l.remote === false && l.hybrid === false
        ? "On-site"
        : "See listing";
  const url = "https://jobs.smartrecruiters.com/" + board + "/" + id;
  return [
    board + ":" + id,
    board + ":" + (sources[board].includes(code) ? code : l.remote ? "remote" : "global"),
    code || null,
    url,
    tidy(post.name),
    tidy(company.name),
    location,
    mode,
    tidy(post.experienceLevel?.label).replace(
      /^(not applicable|unknown)$/i,
      "",
    ),
    [...new Set(fields)].join(" · "),
    type,
    Date.parse(post.releasedDate),
  ];
}
export async function fetchBoard(board, signal, request = fetch) {
  let offset = 0,
    total,
    ids = new Set(),
    rows = [];
  do {
    const url = new URL(
      "https://api.smartrecruiters.com/v1/companies/" + board + "/postings",
    );
    url.search = new URLSearchParams({ limit: 100, offset });
    await delay(250, undefined, { signal });
    const r = await request(url, {
      cache: "no-cache",
      signal: AbortSignal.any(
        [signal, AbortSignal.timeout(18000)].filter(Boolean),
      ),
      redirect: "error",
    });
    if (!r.ok) throw Error("HTTP " + r.status);
    const page = await r.json();
    if (
      !Array.isArray(page.content) ||
      !Number.isInteger(page.totalFound) ||
      page.offset !== offset ||
      page.totalFound < 0 ||
      page.totalFound > 50000 ||
      (total !== undefined && total !== page.totalFound) ||
      (!page.content.length && page.totalFound > 0)
    )
      throw Error(
        "Incomplete page at offset " +
          offset +
          " of " +
          total +
          " (received offset " +
          page.offset +
          " of " +
          page.totalFound +
          ")",
      );
    total = page.totalFound;
    for (const j of page.content) {
      ids.add(j.id);
      const code = String(j.location?.country || "").toLowerCase();
      if (!marketName(code) && j.location?.remote !== true) continue;
      rows.push({ row: normalize(j, board, code) });
    }
    offset += page.content.length;
  } while (offset < total);
  if (ids.size !== total)
    throw Error("Results changed during sync. Will retry later.");
  return rows;
}
export function commitBoard(db, feed, rows, now, details = [], runId) {
  const put =
    db.prepare(`INSERT INTO jobs(id,sourceKey,feed,country,applyUrl,title,company,location,mode,description,skills,type,created,checkedAt,active,salary) VALUES((SELECT last_id+1 FROM job_sequence),?,?,?,?,?,?,?,?,?,?,?,?,?,1,'')
ON CONFLICT(sourceKey) DO UPDATE SET feed=excluded.feed,country=excluded.country,applyUrl=excluded.applyUrl,title=excluded.title,company=excluded.company,location=excluded.location,mode=excluded.mode,description=excluded.description,skills=excluded.skills,type=excluded.type,created=min(jobs.created,excluded.created),checkedAt=excluded.checkedAt,active=1`);
  db.exec("BEGIN IMMEDIATE");
  try {
    if (
      runId &&
      !db
        .prepare("SELECT 1 FROM import_runs WHERE id=? AND status='running'")
        .get(runId)
    )
      throw Error("Import interrupted");
    db.prepare("UPDATE jobs SET active=0 WHERE feed=?").run(feed);
    const blocked = db.prepare(
      "SELECT 1 FROM expired_sources WHERE sourceKey=?",
    );
    const forget = db.prepare("DELETE FROM jobs WHERE sourceKey=?");
    const remember = db.prepare(
      "INSERT OR IGNORE INTO expired_sources VALUES(?)",
    );
    const accepted = new Set();
    for (const row of rows) {
      if (
        !Array.isArray(row) ||
        row.length !== 12 ||
        row[1] !== feed ||
        !row[0]
      )
        throw Error("Invalid posting in feed");
      if (!Number.isFinite(row[11])) throw Error("Invalid posting date");
      if (row[11] <= now - JOB_LIFETIME) {
        remember.run(row[0]);
        forget.run(row[0]);
        continue;
      }
      if (blocked.get(row[0])) continue;
      put.run(...row, now);
      accepted.add(row[0]);
    }
    for (const item of details)
      if (item.details && accepted.has(item.row[0]))
        saveDetail(db, item.row[0], item.details, now);
    if (accepted.size)
      db.exec(
        "UPDATE jobs SET active=0 WHERE owner IS NULL AND sourceKey IS NULL",
      );
    db.prepare("INSERT OR REPLACE INTO feeds(id,checkedAt) VALUES(?,?)").run(
      feed,
      now,
    );
    db.exec("COMMIT");
    return accepted.size;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
// A full board traversal covers the primary markets and all other countries.
function pendingFeeds(db, since) {
  const checked = new Set(
    db
      .prepare("SELECT id FROM feeds WHERE checkedAt>=?")
      .all(since)
      .map((x) => x.id),
  );
  const pending = [];
  for (const board of [
    ...Object.keys(leverBoards),
    "Jobicy",
    "ITPro",
    ...Object.keys(sources),
  ]) {
    const groups = board === "Jobicy" ? ["remote"] : board === "ITPro" ? ["lk"] : [...markets, "remote", "global"];
    const codes = groups.filter((code) => !checked.has(board + ":" + code));
    if (codes.length) pending.push({ board, codes });
  }
  return pending;
}
export async function syncJobs(
  db,
  force = false,
  {
    clock = Date.now,
    smart = fetchBoard,
    lever = leverListings,
    remote = remoteListings,
    itPro = itProListings,
    retrySince,
  } = {},
) {
  const now = clock(),
    window = force ? null : eveningWindow(now);
  if (!force && !window) return 0;
  const pending = pendingFeeds(
    db,
    window?.start ?? retrySince ?? Number.MAX_SAFE_INTEGER,
  );
  if (!pending.length) return 0;
  const id = claimImport(db, now, window, retrySince ? "retry" : "manual");
  if (!id) return 0;
  let failed = 0,
    succeeded = 0,
    listings = 0,
    status = "interrupted";
  const stop = new AbortController();
  const deadline =
    window && setTimeout(() => stop.abort(), Math.max(0, window.end - clock()));
  const expired = () =>
    stop.signal.aborted || (window && clock() >= window.end);
  const beat = db.prepare(
    "UPDATE import_runs SET heartbeat=? WHERE id=? AND status='running'",
  );
  const heartbeat = setInterval(() => {
    try {
      if (!beat.run(clock(), id).changes) stop.abort();
    } catch {
      stop.abort();
    }
  }, 30000);
  try {
    outer: for (const task of pending) {
      if (expired()) break;
      const { board, codes } = task;
      try {
        const provider = Object.hasOwn(leverBoards, board) ? lever : smart;
        const entries =
          board === "Jobicy"
            ? await remote(stop.signal)
            : board === "ITPro"
              ? await itPro(stop.signal)
              : await provider(board, stop.signal);
        for (const code of codes) {
          const feed = board + ":" + code;
          const details = entries.filter((e) => e.row[1] === feed);
          const rows = details.map((e) => e.row);
          if (expired()) break outer;
          const imported = commitBoard(db, feed, rows, clock(), details, id);
          succeeded++;
          listings += imported;
          if (imported) console.log(feed, imported);
        }
      } catch (e) {
        if (expired()) break;
        failed++;
        console.warn(board, e.message);
      }
    }
    db.prepare(
      "UPDATE jobs SET active=0 WHERE sourceKey IS NOT NULL AND checkedAt<? AND active=1",
    ).run(clock() - 72 * 3600000);
    status = expired() ? "interrupted" : failed ? "partial" : "complete";
    console.log("Job import", status, { succeeded, failed, listings });
    return failed || Number(status === "interrupted");
  } finally {
    clearInterval(heartbeat);
    clearTimeout(deadline);
    db.prepare(
      "UPDATE import_runs SET finished=?,status=?,succeeded=?,failed=?,listings=? WHERE id=? AND status='running'",
    ).run(clock(), status, succeeded, failed, listings, id);
  }
}
