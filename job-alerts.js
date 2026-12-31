import { randomBytes, createHash } from "node:crypto";
import { matchingJobs, noticeVersion } from "./job-offers.js";

const digest = (x) => createHash("sha256").update(x).digest("hex");
const week = 7 * 86400000;
export function setupAlerts(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS job_alerts(
      uid TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,
      enabled INTEGER NOT NULL, token TEXT UNIQUE, changed INTEGER NOT NULL, notice TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS alert_days(
      uid TEXT REFERENCES users ON DELETE CASCADE, day TEXT, status TEXT NOT NULL,
      PRIMARY KEY(uid, day));
    CREATE TABLE IF NOT EXISTS alert_jobs(
      uid TEXT REFERENCES users ON DELETE CASCADE,
      job INTEGER REFERENCES jobs ON DELETE CASCADE,
      PRIMARY KEY(uid, job));
    CREATE INDEX IF NOT EXISTS alert_job_removal ON alert_jobs(job);
  `);
  const cols = db.prepare("PRAGMA table_info(job_alerts)").all();
  for (const [col, def] of Object.entries({
    frequency: "TEXT NOT NULL DEFAULT 'daily'",
    keywords: "TEXT NOT NULL DEFAULT ''",
    locations: "TEXT NOT NULL DEFAULT ''",
    modes: "TEXT NOT NULL DEFAULT ''",
  })) {
    if (!cols.some((c) => c.name === col)) {
      db.exec(`ALTER TABLE job_alerts ADD COLUMN ${col} ${def}`);
    }
  }
}
export function alertPreference(db, uid) {
  return !!db.prepare("SELECT enabled FROM job_alerts WHERE uid=?").get(uid)
    ?.enabled;
}
export function alertSettings(db, uid) {
  const row = db
    .prepare(
      "SELECT enabled, frequency, keywords, locations, modes, changed FROM job_alerts WHERE uid=?",
    )
    .get(uid);
  return {
    enabled: !!row?.enabled,
    frequency: row?.frequency === "weekly" ? "weekly" : "daily",
    keywords: String(row?.keywords || ""),
    locations: String(row?.locations || ""),
    modes: String(row?.modes || "")
      .split(",")
      .map((m) => m.trim())
      .filter((m) => ["Remote", "Hybrid", "On-site"].includes(m)),
    changed: row?.changed || null,
  };
}
export function setAlert(db, uid, enabled) {
  if (alertPreference(db, uid) === enabled) return;
  db.prepare(
    `INSERT INTO job_alerts(uid, enabled, token, changed, notice) VALUES(?,?,?,?,?)
    ON CONFLICT(uid) DO UPDATE SET enabled=excluded.enabled,token=excluded.token,changed=excluded.changed,notice=excluded.notice`,
  ).run(
    uid,
    Number(enabled),
    enabled ? randomBytes(32).toString("hex") : null,
    Date.now(),
    noticeVersion,
  );
}
export function updateAlertPreferences(db, uid, prefs = {}) {
  const current = alertSettings(db, uid);
  const enabled =
    typeof prefs.enabled === "boolean" ? prefs.enabled : current.enabled;
  const frequency =
    prefs.frequency === "weekly"
      ? "weekly"
      : prefs.frequency === "daily"
        ? "daily"
        : current.frequency;
  const keywords =
    typeof prefs.keywords === "string"
      ? prefs.keywords.trim().slice(0, 200)
      : current.keywords;
  const locations =
    typeof prefs.locations === "string"
      ? prefs.locations.trim().slice(0, 200)
      : current.locations;
  const allowedModes = ["Remote", "Hybrid", "On-site"];
  const modesList = Array.isArray(prefs.modes)
    ? [
        ...new Set(
          prefs.modes
            .map((m) => String(m || "").trim())
            .filter((m) => allowedModes.includes(m)),
        ),
      ]
    : current.modes;
  const modes = modesList.join(",");
  const existing = db
    .prepare("SELECT token, enabled FROM job_alerts WHERE uid=?")
    .get(uid);
  const token = enabled
    ? existing?.enabled && existing?.token
      ? existing.token
      : randomBytes(32).toString("hex")
    : null;
  db.prepare(
    `INSERT INTO job_alerts(uid, enabled, token, changed, notice, frequency, keywords, locations, modes)
     VALUES(?,?,?,?,?,?,?,?,?)
     ON CONFLICT(uid) DO UPDATE SET
       enabled=excluded.enabled,
       token=excluded.token,
       changed=excluded.changed,
       notice=excluded.notice,
       frequency=excluded.frequency,
       keywords=excluded.keywords,
       locations=excluded.locations,
       modes=excluded.modes`,
  ).run(
    uid,
    Number(enabled),
    token,
    Date.now(),
    noticeVersion,
    frequency,
    keywords,
    locations,
    modes,
  );
  return alertSettings(db, uid);
}
export function unsubscribe(db, token) {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return false;
  // Expire the link on withdrawal so an old email cannot cancel a later opt-in.
  db.prepare(
    "UPDATE job_alerts SET enabled=0,token=NULL,changed=? WHERE token=?",
  ).run(Date.now(), token);
  return true;
}
const copy = (value) =>
  String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 150);
const escape = (value) =>
  copy(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const roleWords = (s, includeTitles = false) =>
  new Set(
    String(s || "")
      .toLowerCase()
      .match(/[\p{L}\p{N}+#]{2,}/gu)
      ?.filter(
        (w) =>
          ![
            "the",
            "and",
            "with",
            "for",
            "of",
            "junior",
            "senior",
            "lead",
            "entry",
            "level",
            "associate",
            "intern",
            ...(includeTitles
              ? []
              : [
                  "specialist",
                  "assistant",
                  "officer",
                  "executive",
                  "manager",
                  "engineer",
                  "developer",
                  "analyst",
                ]),
          ].includes(w),
      ),
  );
// Suppress matches based solely on common titles, e.g. a sales manager for a product manager.
export function digestJobs(db, user, now = Date.now()) {
  if (!user.role || !alertPreference(db, user.id)) return [];
  const prefs = alertSettings(db, user.id);
  const customKeywords = prefs.keywords
    .split(/[,;]+/)
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);
  const customLocations = prefs.locations
    .split(/[,;]+/)
    .map((l) => l.trim().toLowerCase())
    .filter(Boolean);
  const queryUser = {
    ...user,
    skills: [user.skills, prefs.keywords].filter(Boolean).join(", "),
    location: prefs.locations || user.location,
  };
  const role = roleWords(user.role, true),
    skills = roleWords(queryUser.skills);
  const jobs = matchingJobs(db, queryUser, now - week);
  return jobs
    .filter((j) => {
      if (prefs.modes.length && !prefs.modes.includes(j.mode)) return false;
      if (customLocations.length) {
        const loc = String(j.location || "").toLowerCase();
        const isRemoteOk =
          prefs.modes.includes("Remote") && j.mode === "Remote";
        if (
          !isRemoteOk &&
          !customLocations.some((needle) => loc.includes(needle))
        )
          return false;
      }
      const haystack = (j.title + " " + (j.skills || "")).toLowerCase();
      if (
        customKeywords.length &&
        customKeywords.some((kw) => haystack.includes(kw))
      ) {
        return true;
      }
      const title = roleWords(j.title, true);
      const terms = roleWords(j.title + " " + j.skills);
      return (
        (role.size > 0 && [...role].every((w) => title.has(w))) ||
        [...skills].some((w) => terms.has(w))
      );
    })
    .slice(0, 5)
    .map(({ title, company, location, mode, shareKey, id }) => ({
      title,
      company,
      location,
      mode,
      shareKey,
      id,
    }));
}
export function alertMessage(jobs, token, base) {
  const link = (key) => base + "/#job?ref=" + encodeURIComponent(key);
  const off = base + "/#unsubscribe?key=" + token;
  const subject =
    jobs.length === 1
      ? "1 new job matches your profile"
      : jobs.length + " new jobs match your profile";
  const items = jobs.map((j) => {
    const meta = [j.company, j.location, j.mode]
      .filter(Boolean)
      .map(copy)
      .join(" · ");
    const url = link(j.shareKey);
    return {
      text: copy(j.title) + "\n" + meta + "\n" + url,
      html: `<div style="padding:18px 0;border-bottom:1px solid #eaeaea"><a style="font-size:18px;color:#151515;font-weight:600" href="${url}">${escape(j.title)}</a><br><span style="color:#505965">${escape(meta)}</span></div>`,
    };
  });
  return {
    subject,
    text:
      subject +
      "\n\n" +
      items.map((i) => i.text).join("\n\n") +
      "\n\nYou requested daily email alerts from Handpick.\nManage preferences: " +
      base +
      "/#account\nUnsubscribe: " +
      off,
    html: `<div style="max-width:570px;margin:auto;color:#151515;padding:24px;font:15px/1.55 Arial,sans-serif"><b style="font-size:24px;color:#dc1421">handpick</b><h1 style="font-size:27px;line-height:1.2">${subject}</h1>${items.map((i) => i.html).join("")}<p style="font-size:13px;color:#505965">You requested daily email alerts from Handpick.<br><a href="${base}/#account">Manage alerts</a> &nbsp; · &nbsp; <a href="${off}">Unsubscribe</a></p></div>`,
    headers: {
      "List-Unsubscribe": "<" + base + "/alerts/leave/" + token + ">",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}
export function mailService({ base, env, demo, request = fetch }) {
  if (
    demo ||
    !env.RESEND_API_KEY ||
    !env.JOB_ALERT_FROM ||
    !base.startsWith("https://")
  )
    return null;
  return async ({ email, token, jobs, key }) => {
    const result = await request("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      body: JSON.stringify({
        from: env.JOB_ALERT_FROM,
        to: [email],
        ...alertMessage(jobs, token, base),
      }),
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    });
    if (!result.ok || !(await result.json()).id)
      throw Error("Job alert delivery failed");
  };
}
const localTime = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Colombo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});
export async function sendDailyAlerts(
  db,
  send,
  now = Date.now(),
  pause = () => new Promise((resolve) => setTimeout(resolve, 600)),
) {
  const [day, hour] = localTime.format(now).split(" ");
  // After the 18:00–20:00 import window. A disabled provider never consumes a delivery slot.
  if (!send || Number(hour) < 20) return;
  db.prepare("DELETE FROM alert_days WHERE day<date(?, '-30 days')").run(day);
  const users = db
    .prepare(
      `SELECT uid FROM job_alerts a WHERE enabled=1 AND NOT EXISTS
    (SELECT 1 FROM alert_days d WHERE d.uid=a.uid AND d.day=?) ORDER BY a.changed LIMIT 500`,
    )
    .all(day);
  const details = db.prepare(
    `SELECT id,email,role,skills,location,token,coalesce(frequency,'daily') frequency FROM users u JOIN job_alerts a ON u.id=a.uid WHERE u.id=? AND a.enabled=1`,
  );
  const recentWeekly = db.prepare(
    "SELECT 1 FROM alert_days WHERE uid=? AND status='sent' AND day>date(?, '-7 days') LIMIT 1",
  );
  const claim = db.prepare(
    "INSERT OR IGNORE INTO alert_days VALUES(?,?,'pending')",
  );
  const done = db.prepare(
    "UPDATE alert_days SET status=? WHERE uid=? AND day=?",
  );
  const remember = db.prepare(
    "INSERT OR IGNORE INTO alert_jobs SELECT ?,id FROM jobs WHERE id=? AND EXISTS(SELECT 1 FROM users WHERE id=?)",
  );
  for (const { uid } of users) {
    const user = details.get(uid);
    if (!user) continue;
    if (user.frequency === "weekly" && recentWeekly.get(uid, day)) continue;
    if (!claim.run(uid, day).changes) continue;
    const jobs = digestJobs(db, user, now);
    if (!jobs.length) {
      done.run("empty", uid, day);
      continue;
    }
    const key = "handpick-" + day + "-" + digest(uid);
    try {
      await send({ email: user.email, token: user.token, jobs, key });
      db.exec("BEGIN IMMEDIATE");
      try {
        for (const j of jobs) remember.run(uid, j.id, uid);
        done.run("sent", uid, day);
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    } catch {
      done.run("failed", uid, day);
      console.error(
        "A job alert failed. Undelivered matches remain eligible tomorrow.",
      );
    }
    await pause();
  }
}
