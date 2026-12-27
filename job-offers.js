import { countryOf } from "./regions.js";
import { careerOf } from "./career.js";
import { JOB_LIFETIME } from "./import-jobs.js";
import { isITJob } from "./job-search.js";

export const noticeVersion = "2026-12-22";
export function setupOffers(db) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS offer_choices(
  id INTEGER PRIMARY KEY,
  uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
  source TEXT NOT NULL, notice TEXT NOT NULL, changed INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS offer_history ON offer_choices(uid,id DESC);
 `);
}
export function offerChoice(db, uid) {
  const entry = db
    .prepare(
      "SELECT enabled,changed,notice FROM offer_choices WHERE uid=? ORDER BY id DESC LIMIT 1",
    )
    .get(uid);
  return { ...entry, enabled: !!entry?.enabled };
}
// Store a choice only when it changes. Never make a second copy of the profile.
export function chooseOffers(db, uid, enabled, source) {
  if (offerChoice(db, uid).enabled === enabled) return;
  db.prepare(
    "INSERT INTO offer_choices(uid,enabled,source,notice,changed) VALUES(?,?,?,?,?)",
  ).run(uid, Number(enabled), source, noticeVersion, Date.now());
}
export function saveAction(db, user, job, kind, offers) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const { changes } = db
      .prepare("INSERT OR IGNORE INTO actions VALUES(?,?,?)")
      .run(user.id, job, kind);
    if (changes && kind === "apply" && offers === true)
      chooseOffers(db, user.id, true, "application");
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

const ignored = new Set(
  "and for with the of at in to senior junior lead level entry".split(" "),
);
function terms(text) {
  return [
    ...new Set(
      String(text ?? "")
        .toLowerCase()
        .match(/[\p{L}\p{N}]{2,}/gu),
    ),
  ].filter((t) => !ignored.has(t));
}
export function jobOffers(db, user) {
  if (!user.role || !offerChoice(db, user.id).enabled) return [];
  return matchingJobs(db, user);
}

// A private search on save or on demand. It never enrolls the user in alerts.
export function profileJobs(db, user) {
  if (!user.role) return [];
  const prefs = careerOf(user);
  const role = terms(user.role);
  const skills = terms(user.skills);
  const keywords = [...new Set([...role, ...skills])].slice(0, 48);
  if (!keywords.length) return [];
  const region = countryOf(user.location);
  const city = user.location?.split(",")[0].trim().toLowerCase();
  const technical = isITJob(user.role, "");
  // Start with the FTS hits. Scanning every active job first is costly on
  // the international board, especially for searches with several skills.
  const candidates = db
    .prepare(
      `SELECT j.* FROM openings CROSS JOIN jobs j ON j.id=openings.rowid
    WHERE openings MATCH ? AND j.active=1 AND j.created>?
      AND (j.owner IS NULL OR j.owner<>?)
      AND NOT EXISTS(SELECT 1 FROM actions a WHERE a.uid=? AND a.job=j.id AND a.kind='apply')
    ORDER BY bm25(openings,4,0,0,0,1,0) * CASE WHEN j.country=? THEN 1.5 ELSE 1 END, j.created DESC LIMIT 800`,
    )
    .all(
      "{title skills} : (" +
        keywords.map((k) => '"' + k + '"').join(" OR ") +
        ")",
      Date.now() - JOB_LIFETIME,
      user.id,
      user.id,
      region,
    );
  const results = [];
  const broad = new Set([
    "manager",
    "officer",
    "assistant",
    "specialist",
    "analyst",
    "engineer",
    "executive",
    "associate",
    "director",
    "intern",
    "team",
    "support",
    "coordinator",
    "developer",
    "hotel",
    "hospitality",
    "communication",
    "management",
    "leadership",
    "teamwork",
    "business",
  ]);
  const focus = role.filter((t) => !broad.has(t));
  for (const j of candidates) {
    if (technical && !isITJob(j.title, j.skills)) continue;
    const title = new Set(terms(j.title));
    const tags = new Set([
      ...title,
      ...terms(j.skills?.split(" · ").slice(0, 2).join(" ")),
    ]);
    const roleHits = role.filter((t) => title.has(t));
    const skillHits = skills.filter((t) => tags.has(t) && !broad.has(t));
    const whole = role.length && roleHits.length === role.length;
    const relevant =
      whole || (focus.length > 0 && focus.every((t) => title.has(t)));
    // A shared industry or an isolated generic tag isn't evidence of a fit.
    if (
      !relevant &&
      skillHits.length < 2 &&
      !skillHits.some((t) => title.has(t))
    )
      continue;
    const reasons = [
      whole ? "Target role" : relevant ? "Related role" : "",
      ...skillHits.slice(0, 2),
    ];
    let score =
      (whole ? 14 : relevant ? 6 : 0) + Math.min(4, skillHits.length) * 2;
    if (city && j.location?.toLowerCase().split(",")[0].trim() === city) {
      score += 5;
      reasons.push("Your location");
    } else if (region && j.country === region) {
      score += 3;
      reasons.push("Your country");
    } else if (j.mode === "Remote" && j.location === "Worldwide") {
      score += 2;
      reasons.push("Worldwide");
    }
    if (prefs.modes?.includes(j.mode)) {
      score += 3;
      reasons.push(j.mode);
    }
    if (prefs.types?.includes(j.type)) {
      score += 2;
      reasons.push(j.type);
    }
    results.push({ job: j, score, reasons: reasons.filter(Boolean) });
  }
  return results
    .sort((a, b) => b.score - a.score || b.job.created - a.job.created)
    .slice(0, 24)
    .map(({ job, reasons }) => ({ ...job, reasons }));
}

// Each channel checks its own opt-in before requesting matches.
export function matchingJobs(db, user, since = null) {
  const keywords = [
    ...new Set([...terms(user.role), ...terms(user.skills)]),
  ].slice(0, 32);
  if (!keywords.length) return [];
  const region = countryOf(user.location);
  const match =
    "{title skills} : (" +
    keywords.map((t) => '"' + t + '"').join(" OR ") +
    ")";
  return db
    .prepare(
      `
 SELECT j.* FROM openings CROSS JOIN jobs j ON j.id=openings.rowid
 WHERE openings MATCH ? AND j.active=1 AND (j.owner IS NULL OR j.owner<>?)
 AND NOT EXISTS(SELECT 1 FROM actions a WHERE a.uid=? AND a.job=j.id AND a.kind='apply')
 ${since === null ? "" : "AND j.created >= ? AND j.shareKey IS NOT NULL AND NOT EXISTS (SELECT 1 FROM alert_jobs sent WHERE sent.uid=? AND sent.job=j.id)"}
 ORDER BY CASE WHEN j.country=? THEN 0 WHEN j.mode='Remote' THEN 1 ELSE 2 END,
  CASE WHEN instr(lower(j.title),lower(?))>0 THEN 0 ELSE 1 END,
  date(j.created/1000,'unixepoch') DESC, bm25(openings,4,0,0,0,1,0),j.id DESC LIMIT ?
 `,
    )
    .all(
      match,
      user.id,
      user.id,
      ...(since === null ? [] : [since, user.id]),
      region,
      user.role,
      since === null ? 6 : 60,
    );
}
