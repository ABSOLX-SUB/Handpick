import { createHash } from "node:crypto";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { safeEqual } from "./google-auth.js";
import { installAdminSession } from "./admin-session.js";
import { address } from "./mail.js";
import { countryOf } from "./regions.js";
import { linkedInDraft } from "./linkedin-text.js";
import { trialLength } from "./config.js";
import {
  grantMonth,
  plansSetting,
  recruiterPlans,
  seekerPlans,
  seekerPlansSetting,
} from "./recruiter-plans.js";
import {
  initHiringPipelineSchema,
  notifyUser,
  VERIFICATION_STATUSES,
} from "./hiring-pipeline.js";

const hash = (value) => createHash("sha256").update(value).digest("hex");

export const DEFAULT_SETTINGS = Object.freeze({
  announcement_banner: "",
  maintenance_mode: "false",
  allow_registrations: "true",
  job_posting_enabled: "true",
  reviews_enabled: "true",
  ai_cv_review_override: "inherit",
  ai_writing_enabled: "true",
  free_trial_days: "",
  recruiter_plans: "",
  seeker_plans: "",
});

const SETTING_VALIDATORS = {
  announcement_banner: (v) =>
    typeof v === "string" && v.trim().length <= 240 ? v.trim() : null,
  maintenance_mode: (v) =>
    ["true", "false"].includes(String(v)) ? String(v) : null,
  allow_registrations: (v) =>
    ["true", "false"].includes(String(v)) ? String(v) : null,
  job_posting_enabled: (v) =>
    ["true", "false"].includes(String(v)) ? String(v) : null,
  reviews_enabled: (v) =>
    ["true", "false"].includes(String(v)) ? String(v) : null,
  ai_cv_review_override: (v) =>
    ["inherit", "enabled", "disabled"].includes(String(v)) ? String(v) : null,
  ai_writing_enabled: (v) =>
    ["true", "false"].includes(String(v)) ? String(v) : null,
  free_trial_days: (v) =>
    ["", "0", "7", "14"].includes(String(v)) ? String(v) : null,
  recruiter_plans: plansSetting,
  seeker_plans: seekerPlansSetting,
};

export function parseAdminEmails(env = process.env) {
  const raw = String(env.ADMIN_EMAILS || "");
  const out = [];
  for (const part of raw.split(/[,;\s]+/)) {
    const email = part.trim().toLowerCase();
    if (email && address(email) && !out.includes(email)) out.push(email);
  }
  return out;
}

// Fail-closed in production (DEMO=false): requires explicit ADMIN_EMAILS allowlist.
// In local DEMO=true without ADMIN_EMAILS, only the local demo recruiter account is admin.
export function isAdminUser(user, env = process.env, demo = env.DEMO !== "false") {
  if (!user || Number(user.suspended) === 1) return false;
  const email = String(user.email || "").trim().toLowerCase();
  if (!email) return false;
  const configured = parseAdminEmails(env);
  if (configured.length > 0) {
    return configured.some((allowed) => safeEqual(email, allowed));
  }
  if (demo && user.id === "hiring" && safeEqual(email, "jordan@example.com")) {
    return true;
  }
  return false;
}

// Owners come only from ADMIN_EMAILS on the server, so nobody can make
// themselves one from the dashboard. Anything not listed here is for owners.
export const ROLES = Object.freeze({
  support: ["users"],
  moderator: ["jobs", "moderation"],
});

export function initAdminSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_staff (
      email TEXT PRIMARY KEY,
      role TEXT NOT NULL,
      added_by TEXT NOT NULL,
      created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id TEXT NOT NULL,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      summary TEXT NOT NULL,
      details TEXT,
      ip TEXT,
      created INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS admin_audit_recent ON admin_audit_log(created DESC);
    CREATE INDEX IF NOT EXISTS admin_audit_action ON admin_audit_log(action, created DESC);
    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated INTEGER NOT NULL,
      updated_by TEXT
    );
  `);
  const cols = db.prepare("PRAGMA table_info(users)").all();
  for (const [col, def] of Object.entries({
    suspended: "INTEGER NOT NULL DEFAULT 0",
    suspended_reason: "TEXT",
    suspended_at: "INTEGER",
  })) {
    if (!cols.some((c) => c.name === col)) {
      db.exec(`ALTER TABLE users ADD COLUMN ${col} ${def}`);
    }
  }
  initHiringPipelineSchema(db);
}

export function getPlatformSettings(db, env = process.env) {
  const rows = db.prepare("SELECT key, value FROM platform_settings").all();
  const map = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (Object.hasOwn(DEFAULT_SETTINGS, row.key)) map[row.key] = row.value;
  }
  const effectiveTrialDays =
    map.free_trial_days !== ""
      ? Number(map.free_trial_days)
      : trialLength(env);
  const parsedSeekerPlans = seekerPlans(map.seeker_plans);
  const resumePack = parsedSeekerPlans.find((p) => p.id === "resume_pack");
  return {
    ...map,
    maintenanceMode: map.maintenance_mode === "true",
    allowRegistrations: map.allow_registrations !== "false",
    jobPostingEnabled: map.job_posting_enabled !== "false",
    reviewsEnabled: map.reviews_enabled !== "false",
    aiWritingEnabled: map.ai_writing_enabled !== "false",
    effectiveTrialDays,
    plans: recruiterPlans(map.recruiter_plans),
    seekerPlans: parsedSeekerPlans,
    pdfPriceUSD: resumePack?.priceUSD ?? 2,
    resumeFreeOverride: resumePack?.freeOverride === true,
  };
}

function csvCell(value) {
  let str = value == null ? "" : String(value);
  // Prevent CSV formula injection in Excel/Sheets
  if (/^[=+\-@\t\r]/.test(str)) str = "'" + str;
  if (/[",\r\n]/.test(str)) return '"' + str.replace(/"/g, '""') + '"';
  return str;
}

function toCSV(headers, rows) {
  return [
    headers.map(csvCell).join(","),
    ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(",")),
  ].join("\r\n");
}

function listBackups(env) {
  const folder = resolve(env.BACKUP_DIR || "data/backups");
  if (!existsSync(folder)) return { folder, files: [] };
  const pattern = /^(?:handpick|demo)-\d{4}-\d\d-\d\dT[\d-]+Z\.sqlite$/;
  const files = readdirSync(folder)
    .filter((f) => pattern.test(f))
    .map((name) => {
      const st = statSync(join(folder, name));
      return { name, size: st.size, created: Math.round(st.mtimeMs) };
    })
    .sort((a, b) => b.created - a.created);
  return { folder, files };
}

function dbSizeBytes(env, demo) {
  if (env.NODE_ENV === "test") return 0;
  const path = resolve("data/" + (demo ? "demo" : "handpick") + ".sqlite");
  try {
    return existsSync(path) ? statSync(path).size : 0;
  } catch {
    return 0;
  }
}

function tableExists(db, name) {
  return Boolean(
    db
      .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?")
      .get(name),
  );
}

function safeCount(db, sql, ...args) {
  try {
    return Number(db.prepare(sql).get(...args)?.n || 0);
  } catch {
    return 0;
  }
}

export function installAdmin({
  app,
  db,
  auth,
  one,
  all,
  run,
  check,
  clean,
  rateLimit,
  demo,
  env,
  base,
  talent,
  onepay,
  stripe,
  deliverAlert,
  speechAvailable,
  insertJob,
  syncJobs,
  expireJobs,
  createBackup,
  aiReviewActive,
  login,
}) {
  initAdminSchema(db);

  const optText = (x, max = 300) => {
    if (x == null || String(x).trim() === "") return "";
    return clean(String(x), max);
  };
  const lower = (email) => String(email || "").trim().toLowerCase();
  const roleOf = (user) => {
    if (isAdminUser(user, env, demo)) return "owner";
    if (!user || Number(user.suspended) === 1) return null;
    const role = one(
      "SELECT role FROM admin_staff WHERE email=?",
      lower(user.email),
    )?.role;
    return Object.hasOwn(ROLES, role || "") ? role : null;
  };
  // The dashboard only exists for a signed-in team member, on one address.
  const visible = (req) =>
    !!roleOf(req.user) &&
    (!talent || req.hostname === new URL(talent).hostname);
  const readLimit = rateLimit({ windowMs: 60000, limit: 120 });
  const writeLimit = rateLimit({ windowMs: 60000, limit: 40 });
  const heavyLimit = rateLimit({ windowMs: 60000, limit: 5 });

  // Same answer as an address that doesn't exist, so nobody learns more.
  app.use("/api/admin", (req, res, next) => {
    check(visible(req), "Page not found.", 404);
    res.set("Cache-Control", "private, no-store");
    next();
  });
  // Checked on every request, so a changed role applies at once.
  const can = (permission) => [
    (req, res, next) => requireSession(req, res, next),
    (req, res, next) => {
      const role = roleOf(req.user);
      check(
        role === "owner" || ROLES[role]?.includes(permission),
        "Your role doesn't include this.",
        403,
      );
      next();
    },
  ];
  // Only an owner may act on someone who can open the dashboard.
  const mayChange = (req, user) =>
    check(
      roleOf(req.user) === "owner" || !roleOf(user),
      "Only an owner can change a team member's account.",
      403,
    );

  function audit(req, action, targetType, targetId, summary, details = null) {
    run(
      `INSERT INTO admin_audit_log(actor_id, actor_email, action, target_type, target_id, summary, details, ip, created)
       VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      req.user.id,
      String(req.user.email || ""),
      action,
      targetType,
      targetId == null ? null : String(targetId),
      String(summary).slice(0, 300),
      details ? JSON.stringify(details).slice(0, 4000) : null,
      String(req.ip || "").slice(0, 64),
      Date.now(),
    );
  }

  const { requireSession, requireFresh, start } = installAdminSession({
    app,
    db,
    one,
    run,
    check,
    rateLimit,
    demo,
    origin: talent || base,
    access: (user) => ({
      role: roleOf(user),
      sections: ROLES[roleOf(user)] || null,
    }),
    login,
    audit,
  });

  function integrationStatus() {
    const mailKeyReady =
      Buffer.from(env.MAIL_ENCRYPTION_KEY || "", "base64").length === 32;
    const googleReady = Boolean(
      String(env.GOOGLE_CLIENT_ID || "").trim() &&
        String(env.GOOGLE_CLIENT_SECRET || "").trim(),
    );
    return {
      mode: demo ? "demo" : "production",
      baseUrl: base,
      talentUrl: talent || base + "/talent/",
      adminEmailsCount: parseAdminEmails(env).length,
      googleAuth: googleReady,
      openai: Boolean(env.OPENAI_API_KEY),
      openaiModel: env.OPENAI_MODEL || "gpt-6-luna",
      aiCvReviewEnv: env.AI_CV_REVIEW === "true",
      aiCvReviewEffective: aiReviewActive(),
      speechModel: Boolean(speechAvailable),
      onepay: Boolean(onepay?.configured),
      onepayCurrency: onepay?.configured ? onepay.config.currency : null,
      stripe: Boolean(stripe),
      mailEncryptionKey: mailKeyReady,
      gmail: !demo && mailKeyReady && Boolean(env.GMAIL_CLIENT_ID || env.GOOGLE_CLIENT_ID),
      outlook: !demo && mailKeyReady && Boolean(env.OUTLOOK_CLIENT_ID && env.OUTLOOK_CLIENT_SECRET),
      googleCalendar: !demo && mailKeyReady && Boolean(env.CALENDAR_CLIENT_ID || env.GOOGLE_CLIENT_ID),
      zoom: !demo && mailKeyReady && Boolean(env.ZOOM_CLIENT_ID && env.ZOOM_CLIENT_SECRET),
      teams: !demo && mailKeyReady && Boolean((env.TEAMS_CLIENT_ID || env.OUTLOOK_CLIENT_ID) && (env.TEAMS_CLIENT_SECRET || env.OUTLOOK_CLIENT_SECRET)),
      googleDriveCv: !demo && Boolean((env.DRIVE_CLIENT_ID || env.GOOGLE_CLIENT_ID) && (env.DRIVE_CLIENT_SECRET || env.GOOGLE_CLIENT_SECRET)),
      linkedin: !demo && mailKeyReady && Boolean(env.LINKEDIN_CLIENT_ID && env.LINKEDIN_CLIENT_SECRET),
      resendAlerts: Boolean(deliverAlert),
      autoBackup: !demo && env.AUTO_BACKUP !== "false",
      importJobs: env.IMPORT_JOBS !== "false",
      privacyComplete: Boolean(
        env.PRIVACY_OPERATOR &&
          env.PRIVACY_ADDRESS &&
          env.PRIVACY_EMAIL &&
          env.PRIVACY_HOSTING,
      ),
    };
  }

  let syncInProgress = false;
  let lastSyncError = null;

  // =========================================================================
  // 1. OVERVIEW & COMMAND CENTER
  // =========================================================================
  app.get("/api/admin/overview", auth, can("owner"), readLimit, (req, res) => {
    const now = Date.now();
    const dayAgo = now - 86400000;
    const weekAgo = now - 7 * 86400000;
    const backups = listBackups(env);

    const kpis = {
      totalUsers: safeCount(db, "SELECT count(*) n FROM users"),
      candidates: safeCount(db, "SELECT count(*) n FROM users WHERE role IS NOT NULL AND role <> ''"),
      discoverableCandidates: safeCount(db, "SELECT count(*) n FROM users WHERE visible=1"),
      recruiters: safeCount(db, "SELECT count(*) n FROM recruiters"),
      activePro: safeCount(
        db,
        "SELECT count(*) n FROM users u JOIN recruiters r ON r.id=u.id WHERE u.until>? AND coalesce(u.suspended,0)=0",
        now,
      ),
      activeTrials: safeCount(
        db,
        "SELECT count(*) n FROM trials t JOIN users u ON u.id=t.id WHERE t.until>? AND u.until=t.until",
        now,
      ),
      suspendedUsers: safeCount(db, "SELECT count(*) n FROM users WHERE suspended=1"),
      activeSessions: safeCount(db, "SELECT count(*) n FROM sessions WHERE expires>?", now),
      totalJobs: safeCount(db, "SELECT count(*) n FROM jobs"),
      activeJobs: safeCount(db, "SELECT count(*) n FROM jobs WHERE active=1"),
      directJobs: safeCount(db, "SELECT count(*) n FROM jobs WHERE owner IS NOT NULL AND active=1"),
      importedJobs: safeCount(db, "SELECT count(*) n FROM jobs WHERE sourceKey IS NOT NULL AND active=1"),
      closedJobs: safeCount(db, "SELECT count(*) n FROM jobs WHERE active=0"),
      newJobs24h: safeCount(db, "SELECT count(*) n FROM jobs WHERE created>?", dayAgo),
      applications: safeCount(db, "SELECT count(*) n FROM actions WHERE kind='apply'"),
      saves: safeCount(db, "SELECT count(*) n FROM actions WHERE kind='save'"),
      shortlists: safeCount(db, "SELECT count(*) n FROM shortlist"),
      invites: safeCount(db, "SELECT count(*) n FROM invites"),
      resumeDownloads: safeCount(db, "SELECT count(*) n FROM downloads WHERE paid=1"),
      reviews: safeCount(db, "SELECT count(*) n FROM reviews"),
      flaggedReviews: safeCount(db, "SELECT count(DISTINCT review) n FROM review_flags"),
      openJobReports: safeCount(db, "SELECT count(*) n FROM job_reports WHERE status='open'"),
      pendingVerifications: safeCount(db, "SELECT count(*) n FROM recruiters WHERE verification_status='pending'"),
      verifiedRecruiters: safeCount(db, "SELECT count(*) n FROM recruiters WHERE verification_status='verified'"),
      shortlistedApps: safeCount(db, "SELECT count(*) n FROM application_tracking WHERE status='shortlisted'"),
      sharedFeedback: safeCount(db, "SELECT count(*) n FROM application_feedback WHERE shared=1"),
      voiceInterviews: safeCount(db, "SELECT count(*) n FROM voice_interviews WHERE active=1 AND expires>?", now),
      voiceResponses: safeCount(db, "SELECT count(*) n FROM voice_responses"),
      bookings: safeCount(db, "SELECT count(*) n FROM interview_bookings"),
      mailSent7d: safeCount(db, "SELECT count(*) n FROM mail_log WHERE created>?", weekAgo),
      linkedinQueued: tableExists(db, "linkedin_posts")
        ? safeCount(db, "SELECT count(*) n FROM linkedin_posts WHERE state='scheduled'")
        : 0,
      linkedinFailed: tableExists(db, "linkedin_posts")
        ? safeCount(db, "SELECT count(*) n FROM linkedin_posts WHERE state='failed'")
        : 0,
    };

    const revenue = {
      paidOrders: safeCount(db, "SELECT count(*) n FROM payment_orders WHERE status='paid'"),
      pendingOrders: safeCount(db, "SELECT count(*) n FROM payment_orders WHERE status='pending'"),
      failedOrders: safeCount(db, "SELECT count(*) n FROM payment_orders WHERE status IN ('failed','expired')"),
      totalUSD:
        Number(
          one("SELECT coalesce(sum(amount_usd),0) s FROM payment_orders WHERE status='paid'")?.s ||
            0,
        ),
      byCurrency: all(
        `SELECT currency, count(*) count, round(sum(CAST(amount AS REAL)), 2) total
         FROM payment_orders WHERE status='paid' GROUP BY currency`,
      ),
    };

    const latestImport = one(
      "SELECT * FROM import_runs ORDER BY id DESC LIMIT 1",
    );
    const recentAudit = all(
      "SELECT * FROM admin_audit_log ORDER BY id DESC LIMIT 12",
    );

    res.json({
      kpis,
      revenue,
      integrations: integrationStatus(),
      settings: getPlatformSettings(db, env),
      system: {
        dbSizeBytes: dbSizeBytes(env, demo),
        uptimeSeconds: Math.round(process.uptime()),
        memoryMB: Math.round(process.memoryUsage().rss / 1048576),
        nodeVersion: process.version,
        latestBackup: backups.files[0] || null,
        backupCount: backups.files.length,
        latestImport: latestImport || null,
        syncInProgress,
        lastSyncError,
      },
      recentAudit,
    });
  });

  // =========================================================================
  // 2. USERS & EMPLOYERS MANAGEMENT
  // =========================================================================
  app.get("/api/admin/users", auth, can("users"), readLimit, (req, res) => {
    const q = String(req.query.q || "").trim().toLowerCase().slice(0, 120);
    const filter = String(req.query.filter || "all");
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 25));
    const offset = Math.max(0, parseInt(req.query.offset) || 0);
    const now = Date.now();

    const where = ["1=1"];
    const args = [];
    if (q) {
      where.push(
        "(instr(lower(coalesce(u.email,'')),?)>0 OR instr(lower(coalesce(u.name,'')),?)>0 OR instr(lower(coalesce(u.role,'')),?)>0 OR instr(lower(coalesce(r.company,'')),?)>0 OR instr(lower(u.id),?)>0)",
      );
      args.push(q, q, q, q, q);
    }
    if (filter === "recruiters") where.push("r.id IS NOT NULL");
    else if (filter === "pro") {
      where.push("r.id IS NOT NULL AND u.until>? AND coalesce(u.suspended,0)=0");
      args.push(now);
    } else if (filter === "candidates") where.push("u.role IS NOT NULL AND u.role <> ''");
    else if (filter === "suspended") where.push("coalesce(u.suspended,0)=1");
    else if (filter === "pending_verification") where.push("r.verification_status='pending'");
    else if (filter === "verified") where.push("r.verification_status='verified'");

    const baseSql = `FROM users u LEFT JOIN recruiters r ON r.id=u.id WHERE ${where.join(" AND ")}`;
    const total = Number(one(`SELECT count(*) n ${baseSql}`, ...args)?.n || 0);
    const rows = all(
      `SELECT u.id, u.email, u.name, u.role, u.location, u.visible, u.until, u.sub, u.customer,
              u.aiConsent, coalesce(u.suspended,0) suspended, u.suspended_reason, u.suspended_at,
              r.company, r.title recruiterTitle, r.location recruiterLocation,
              coalesce(r.verification_status,'unverified') verificationStatus,
              (SELECT count(*) FROM jobs j WHERE j.owner=u.id) jobsCount,
              (SELECT count(*) FROM actions a WHERE a.uid=u.id AND a.kind='apply') appsCount,
              (SELECT count(*) FROM sessions s WHERE s.uid=u.id AND s.expires>?) activeSessions,
              (SELECT until FROM trials t WHERE t.id=u.id) trialUntil
       ${baseSql}
       ORDER BY u.rowid DESC
       LIMIT ? OFFSET ?`,
      now,
      ...args,
      limit,
      offset,
    ).map((row) => ({
      ...row,
      isRecruiter: Boolean(row.company),
      isPro: row.until > now && Boolean(row.company) && !row.suspended,
      isAdmin: !!roleOf(row),
    }));

    const items = filter === "admins" ? rows.filter((r) => r.isAdmin) : rows;
    res.json({ total: filter === "admins" ? items.length : total, items });
  });

  app.get("/api/admin/users/:id", auth, can("users"), readLimit, (req, res) => {
    const id = String(req.params.id || "");
    const user = one(
      `SELECT id, email, name, role, location, skills, visible, sub, customer, until,
              linkedin, experience, years, expected, currency, aiConsent,
              coalesce(suspended,0) suspended, suspended_reason, suspended_at,
              exists(select 1 from files where id=users.id) hasResume
       FROM users WHERE id=?`,
      id,
    );
    check(user, "User not found.", 404);
    const now = Date.now();
    const rec = one("SELECT * FROM recruiters WHERE id=?", id) || null;
    const trial = one("SELECT * FROM trials WHERE id=?", id) || null;
    const activeSessions = safeCount(
      db,
      "SELECT count(*) n FROM sessions WHERE uid=? AND expires>?",
      id,
      now,
    );
    const jobs = all(
      "SELECT id, title, company, location, mode, active, created, shareKey FROM jobs WHERE owner=? ORDER BY created DESC LIMIT 20",
      id,
    );
    const orders = all(
      "SELECT id, provider, plan, amount_usd, amount, currency, gateway_tx_id, status, created, settled FROM payment_orders WHERE uid=? ORDER BY created DESC LIMIT 20",
      id,
    );
    const downloads = all(
      "SELECT id, paid, created FROM downloads WHERE uid=? ORDER BY created DESC LIMIT 20",
      id,
    );
    const mailbox = one("SELECT provider, email FROM mailboxes WHERE uid=?", id) || null;
    const calendars = all(
      "SELECT provider, email FROM calendar_accounts WHERE uid=?",
      id,
    );
    const linkedin = tableExists(db, "linkedin_accounts")
      ? one("SELECT member, expires FROM linkedin_accounts WHERE uid=?", id) || null
      : null;

    res.json({
      user: {
        ...user,
        isPro: user.until > now && Boolean(rec) && !user.suspended,
        isAdmin: !!roleOf(user),
      },
      recruiter: rec,
      trial,
      activeSessions,
      jobs,
      orders,
      downloads,
      connections: { mailbox, calendars, linkedin },
    });
  });

  app.post("/api/admin/users/:id/access", auth, can("owner"), requireFresh, writeLimit, (req, res) => {
    const id = String(req.params.id || "");
    const user = one("SELECT id, email, name, until FROM users WHERE id=?", id);
    check(user, "User not found.", 404);
    const b = req.body || {};
    const action = String(b.action || "");
    check(
      ["grant_days", "set_until", "revoke", "reset_trial", "upsert_recruiter"].includes(
        action,
      ),
      "Choose a valid access action.",
    );

    const existingRec = one("SELECT * FROM recruiters WHERE id=?", id);
    if (b.recruiter && typeof b.recruiter === "object") {
      const rName = clean(b.recruiter.name || existingRec?.name || user.name || "Recruiter");
      const rCompany = clean(b.recruiter.company || existingRec?.company || "");
      const rTitle = clean(b.recruiter.title || existingRec?.title || "Hiring Manager");
      const rLocation = clean(b.recruiter.location || existingRec?.location || "Colombo, Sri Lanka");
      check(rCompany, "Company name is required for a recruiter profile.");
      run(
        `INSERT INTO recruiters(id, name, company, title, location) VALUES(?,?,?,?,?)
         ON CONFLICT(id) DO UPDATE SET
           name=excluded.name,
           company=excluded.company,
           title=excluded.title,
           location=excluded.location`,
        id,
        rName,
        rCompany,
        rTitle,
        rLocation,
      );
    }

    let nextUntil = user.until;
    if (action === "grant_days") {
      const days = Number(b.days);
      check(
        Number.isInteger(days) && days >= 1 && days <= 3650,
        "Days must be a whole number between 1 and 3650.",
      );
      check(
        one("SELECT 1 FROM recruiters WHERE id=?", id),
        "Create a recruiter company profile for this user before granting Pro access.",
      );
      const baseTime = Math.max(Date.now(), Number(user.until) || 0);
      nextUntil = baseTime + days * 86400000;
      run("UPDATE users SET until=? WHERE id=?", nextUntil, id);
      audit(
        req,
        "user.grant_pro",
        "user",
        id,
        `Granted +${days} days Pro access to ${user.email}`,
        { days, until: nextUntil, reason: optText(b.reason, 240) },
      );
    } else if (action === "set_until") {
      const ts = Number(b.until);
      check(Number.isFinite(ts) && ts >= 0, "Invalid expiration timestamp.");
      nextUntil = Math.round(ts);
      run("UPDATE users SET until=? WHERE id=?", nextUntil, id);
      audit(
        req,
        "user.set_pro_until",
        "user",
        id,
        `Set Pro expiration for ${user.email}`,
        { until: nextUntil, reason: optText(b.reason, 240) },
      );
    } else if (action === "revoke") {
      nextUntil = 0;
      run("UPDATE users SET until=0 WHERE id=?", id);
      audit(
        req,
        "user.revoke_pro",
        "user",
        id,
        `Revoked Pro access for ${user.email}`,
        { previousUntil: user.until, reason: optText(b.reason, 240) },
      );
    } else if (action === "reset_trial") {
      run("DELETE FROM trials WHERE id=?", id);
      audit(
        req,
        "user.reset_trial",
        "user",
        id,
        `Reset free trial eligibility for ${user.email}`,
        { reason: optText(b.reason, 240) },
      );
    } else if (action === "upsert_recruiter") {
      check(b.recruiter, "Provide recruiter company details.");
      audit(
        req,
        "user.update_recruiter",
        "user",
        id,
        `Updated recruiter company profile for ${user.email}`,
        { company: b.recruiter.company },
      );
    }

    res.json({ ok: true, until: nextUntil });
  });

  app.post("/api/admin/users/:id/suspend", auth, can("users"), requireFresh, writeLimit, (req, res) => {
    const id = String(req.params.id || "");
    check(id !== req.user.id, "You cannot suspend your own administrator account.");
    const user = one("SELECT id, email, suspended FROM users WHERE id=?", id);
    check(user, "User not found.", 404);
    mayChange(req, { ...user, suspended: 0 });
    const suspend = req.body?.suspended === true;
    const reason = optText(req.body?.reason, 240);
    if (suspend) {
      db.exec("BEGIN IMMEDIATE");
      try {
        run(
          "UPDATE users SET suspended=1, suspended_reason=?, suspended_at=? WHERE id=?",
          reason || "Suspended by platform administrator",
          Date.now(),
          id,
        );
        run("DELETE FROM sessions WHERE uid=?", id);
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      audit(
        req,
        "user.suspend",
        "user",
        id,
        `Suspended ${user.email} and revoked all sessions`,
        { reason },
      );
    } else {
      run(
        "UPDATE users SET suspended=0, suspended_reason=NULL, suspended_at=NULL WHERE id=?",
        id,
      );
      audit(
        req,
        "user.unsuspend",
        "user",
        id,
        `Restored access for ${user.email}`,
        { reason },
      );
    }
    res.json({ ok: true, suspended: suspend });
  });

  app.post("/api/admin/users/:id/profile", auth, can("users"), writeLimit, (req, res) => {
    const id = String(req.params.id || "");
    const user = one("SELECT id, email, visible, aiConsent FROM users WHERE id=?", id);
    check(user, "User not found.", 404);
    mayChange(req, user);
    const b = req.body || {};
    const updates = [];
    const vals = [];
    check(
      b.visible !== true && b.aiConsent !== true,
      "Only the user can turn on AI consent or directory visibility.",
      403,
    );
    if (b.visible === false) updates.push("visible=0");
    // NULL, not 0, so the user's next consent records a new time.
    if (b.aiConsent === false) updates.push("aiConsent=NULL");
    if (typeof b.name === "string" && b.name.trim()) {
      updates.push("name=?");
      vals.push(clean(b.name, 120));
    }
    check(updates.length > 0, "Provide at least one profile field to update.");
    run(`UPDATE users SET ${updates.join(", ")} WHERE id=?`, ...vals, id);
    audit(req, "user.update_profile", "user", id, `Updated profile flags for ${user.email}`, {
      visible: b.visible,
      aiConsent: b.aiConsent,
    });
    res.json({ ok: true });
  });

  app.post("/api/admin/users/:id/sessions/revoke", auth, can("users"), writeLimit, (req, res) => {
    const id = String(req.params.id || "");
    const user = one("SELECT id, email FROM users WHERE id=?", id);
    check(user, "User not found.", 404);
    mayChange(req, user);
    const currentHash = req.cookies?.hp ? hash(req.cookies.hp) : "";
    const result =
      id === req.user.id
        ? run("DELETE FROM sessions WHERE uid=? AND hash<>?", id, currentHash)
        : run("DELETE FROM sessions WHERE uid=?", id);
    audit(
      req,
      "user.revoke_sessions",
      "user",
      id,
      `Revoked ${result.changes} session(s) for ${user.email}`,
    );
    res.json({ ok: true, revoked: result.changes });
  });

  app.delete("/api/admin/users/:id", auth, can("owner"), requireFresh, writeLimit, (req, res) => {
    const id = String(req.params.id || "");
    check(id !== req.user.id, "You cannot delete your own administrator account.");
    const user = one("SELECT id, email FROM users WHERE id=?", id);
    check(user, "User not found.", 404);
    run("DELETE FROM users WHERE id=?", id);
    audit(req, "user.delete", "user", id, `Permanently deleted account ${user.email}`);
    res.json({ ok: true });
  });

  // =========================================================================
  // 3. JOBS CONTROL (DIRECT + IMPORTED)
  // =========================================================================
  app.get("/api/admin/jobs", auth, can("jobs"), readLimit, (req, res) => {
    const q = String(req.query.q || "").trim().toLowerCase().slice(0, 120);
    const source = String(req.query.source || "all");
    const status = String(req.query.status || "all");
    const country = String(req.query.country || "").trim().toLowerCase().slice(0, 12);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 25));
    const offset = Math.max(0, parseInt(req.query.offset) || 0);

    const where = ["1=1"];
    const args = [];
    if (q) {
      where.push(
        "(instr(lower(coalesce(j.title,'')),?)>0 OR instr(lower(coalesce(j.company,'')),?)>0 OR instr(lower(coalesce(j.location,'')),?)>0 OR instr(lower(coalesce(j.skills,'')),?)>0 OR CAST(j.id AS TEXT)=?)",
      );
      args.push(q, q, q, q, q);
    }
    if (source === "direct") where.push("j.owner IS NOT NULL");
    else if (source === "imported") where.push("j.sourceKey IS NOT NULL");
    if (status === "active") where.push("j.active=1");
    else if (status === "closed") where.push("j.active=0");
    if (country) {
      where.push("lower(coalesce(j.country,''))=?");
      args.push(country);
    }

    const baseSql = `FROM jobs j LEFT JOIN users u ON u.id=j.owner WHERE ${where.join(" AND ")}`;
    const total = Number(one(`SELECT count(*) n ${baseSql}`, ...args)?.n || 0);
    const items = all(
      `SELECT j.id, j.owner, u.email ownerEmail, j.title, j.company, j.location, j.country,
              j.mode, j.salary, j.type, j.skills, j.description, j.active, j.created,
              j.sourceKey, j.feed, j.applyUrl, j.shareKey,
              (SELECT count(*) FROM actions a WHERE a.job=j.id AND a.kind='apply') applicantsCount
       ${baseSql}
       ORDER BY j.created DESC, j.id DESC
       LIMIT ? OFFSET ?`,
      ...args,
      limit,
      offset,
    );
    res.json({ total, items });
  });

  app.post("/api/admin/jobs", auth, can("jobs"), writeLimit, (req, res) => {
    const b = req.body || {};
    const title = clean(b.title, 120);
    const company = clean(b.company, 120);
    const location = clean(b.location, 120);
    const mode = clean(b.mode || "On-site", 40);
    const salary = clean(b.salary || "", 80);
    const description = clean(b.description || "", 5000);
    const skills = clean(b.skills || "", 400);
    const type = clean(b.type || "Full-time", 40);
    check(title && company && location, "Title, company, and location are required.");
    check(["On-site", "Hybrid", "Remote"].includes(mode), "Choose On-site, Hybrid, or Remote.");

    let owner = b.ownerId ? String(b.ownerId).trim() : req.user.id;
    if (owner) {
      check(one("SELECT 1 FROM users WHERE id=?", owner), "Owner account not found.", 404);
    }
    let job;
    db.exec("BEGIN IMMEDIATE");
    try {
      const id = Number(
        insertJob(owner, [title, company, location, mode, salary, description, skills, type])
          .lastInsertRowid,
      );
      const code = countryOf(location);
      if (code) run("UPDATE jobs SET country=? WHERE id=?", code, id);
      job = one("SELECT * FROM jobs WHERE id=?", id);
      run(
        "INSERT OR IGNORE INTO linkedin_drafts(job, body) VALUES(?, ?)",
        id,
        linkedInDraft(job),
      );
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    audit(req, "job.create", "job", job.id, `Created direct job "${title}" at ${company}`);
    res.status(201).json({ job });
  });

  app.patch("/api/admin/jobs/:id", auth, can("jobs"), writeLimit, (req, res) => {
    const id = Number(req.params.id);
    check(Number.isSafeInteger(id), "Invalid job ID.");
    const job = one("SELECT * FROM jobs WHERE id=?", id);
    check(job, "Job not found.", 404);
    const b = req.body || {};
    const next = {
      title: b.title !== undefined ? clean(b.title, 120) : job.title,
      company: b.company !== undefined ? clean(b.company, 120) : job.company,
      location: b.location !== undefined ? clean(b.location, 120) : job.location,
      mode: b.mode !== undefined ? clean(b.mode, 40) : job.mode,
      salary: b.salary !== undefined ? clean(b.salary, 80) : job.salary,
      type: b.type !== undefined ? clean(b.type, 40) : job.type,
      skills: b.skills !== undefined ? clean(b.skills, 400) : job.skills,
      description: b.description !== undefined ? clean(b.description, 5000) : job.description,
      active: typeof b.active === "boolean" ? Number(b.active) : job.active,
    };
    check(next.title && next.company && next.location, "Title, company, and location are required.");
    const code = countryOf(next.location) || job.country;

    db.exec("BEGIN IMMEDIATE");
    try {
      run(
        `UPDATE jobs SET title=?, company=?, location=?, country=?, mode=?, salary=?, type=?, skills=?, description=?, active=? WHERE id=?`,
        next.title,
        next.company,
        next.location,
        code,
        next.mode,
        next.salary,
        next.type,
        next.skills,
        next.description,
        next.active,
        id,
      );
      // Keep FTS5 openings index synchronized
      run("DELETE FROM openings WHERE rowid=?", id);
      run(
        "INSERT INTO openings(rowid,title,company,mode,location,skills,type) VALUES(?,?,?,?,?,?,?)",
        id,
        next.title,
        next.company,
        next.mode,
        next.location,
        next.skills,
        next.type,
      );
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    const statusLabel =
      typeof b.active === "boolean" && b.active !== Boolean(job.active)
        ? b.active
          ? "Reopened"
          : "Closed"
        : "Updated";
    audit(req, "job.update", "job", id, `${statusLabel} job #${id} "${next.title}"`, {
      active: Boolean(next.active),
    });
    res.json({ ok: true, job: one("SELECT * FROM jobs WHERE id=?", id) });
  });

  app.delete("/api/admin/jobs/:id", auth, can("jobs"), requireFresh, writeLimit, (req, res) => {
    const id = Number(req.params.id);
    check(Number.isSafeInteger(id), "Invalid job ID.");
    const job = one("SELECT id, title, company FROM jobs WHERE id=?", id);
    check(job, "Job not found.", 404);
    run("DELETE FROM jobs WHERE id=?", id);
    audit(req, "job.delete", "job", id, `Deleted job #${id} "${job.title}" (${job.company})`);
    res.json({ ok: true });
  });

  // =========================================================================
  // 4. BILLING, ORDERS & DOWNLOADS
  // =========================================================================
  app.get("/api/admin/orders", auth, can("owner"), readLimit, (req, res) => {
    const q = String(req.query.q || "").trim().toLowerCase().slice(0, 120);
    const status = String(req.query.status || "all");
    const plan = String(req.query.plan || "all");
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 25));
    const offset = Math.max(0, parseInt(req.query.offset) || 0);

    const where = ["1=1"];
    const args = [];
    if (q) {
      where.push(
        "(instr(lower(o.id),?)>0 OR instr(lower(coalesce(o.gateway_tx_id,'')),?)>0 OR instr(lower(coalesce(u.email,'')),?)>0 OR instr(lower(coalesce(u.name,'')),?)>0)",
      );
      args.push(q, q, q, q);
    }
    if (["pending", "paid", "failed", "expired"].includes(status)) {
      where.push("o.status=?");
      args.push(status);
    }
    if (["pro", "pdf"].includes(plan)) {
      where.push("o.plan=?");
      args.push(plan);
    }

    const baseSql = `FROM payment_orders o LEFT JOIN users u ON u.id=o.uid WHERE ${where.join(" AND ")}`;
    const total = Number(one(`SELECT count(*) n ${baseSql}`, ...args)?.n || 0);
    const items = all(
      `SELECT o.*, u.email userEmail, u.name userName
       ${baseSql}
       ORDER BY o.created DESC
       LIMIT ? OFFSET ?`,
      ...args,
      limit,
      offset,
    );
    const downloads = all(
      `SELECT d.id, d.uid, d.paid, d.created, u.email userEmail, u.name userName
       FROM downloads d LEFT JOIN users u ON u.id=d.uid
       ORDER BY d.created DESC LIMIT 25`,
    );
    const summary = {
      paidCount: safeCount(db, "SELECT count(*) n FROM payment_orders WHERE status='paid'"),
      pendingCount: safeCount(db, "SELECT count(*) n FROM payment_orders WHERE status='pending'"),
      failedCount: safeCount(db, "SELECT count(*) n FROM payment_orders WHERE status IN ('failed','expired')"),
      totalUSD: Number(
        one("SELECT coalesce(sum(amount_usd),0) s FROM payment_orders WHERE status='paid'")?.s || 0,
      ),
      byCurrency: all(
        "SELECT currency, count(*) count, round(sum(CAST(amount AS REAL)),2) total FROM payment_orders WHERE status='paid' GROUP BY currency",
      ),
    };
    res.json({ total, items, downloads, summary });
  });

  app.post("/api/admin/orders/:id/status", auth, can("owner"), requireFresh, writeLimit, (req, res) => {
    const id = String(req.params.id || "");
    const status = String(req.body?.status || "");
    const reason = clean(req.body?.reason || "", 240);
    check(["paid", "failed", "expired"].includes(status), "Choose paid, failed, or expired.");
    check(reason.length >= 3, "Provide a brief reason for this billing override.");

    const order = one("SELECT * FROM payment_orders WHERE id=?", id);
    check(order, "Payment order not found.", 404);
    check(order.status !== "paid", "This order is already settled as paid.", 409);

    const now = Date.now();
    db.exec("BEGIN IMMEDIATE");
    try {
      const updated = run(
        "UPDATE payment_orders SET status=?, settled=CASE WHEN ?='paid' THEN ? ELSE settled END WHERE id=? AND status<>'paid'",
        status,
        status,
        now,
        id,
      );
      check(updated.changes === 1, "Order state changed concurrently.", 409);
      if (status === "paid") {
        if (order.plan === "pro") {
          grantMonth({ one, run }, order.uid, {
            tier: order.tier,
            jobs: order.jobs,
            usd: order.amount_usd,
          });
        } else if (order.plan === "pdf" && order.download_id) {
          run("UPDATE downloads SET paid=1 WHERE id=? AND uid=?", order.download_id, order.uid);
        }
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }

    audit(
      req,
      "order.override_status",
      "payment_order",
      id,
      `Marked order ${id} (${order.plan}, ${order.currency} ${order.amount}) as ${status}`,
      { reason, uid: order.uid },
    );
    res.json({ ok: true, status });
  });

  app.post("/api/admin/downloads/:id/unlock", auth, can("owner"), writeLimit, (req, res) => {
    const id = String(req.params.id || "");
    const dl = one("SELECT id, uid, paid FROM downloads WHERE id=?", id);
    check(dl, "Resume download not found.", 404);
    run("UPDATE downloads SET paid=1 WHERE id=?", id);
    audit(req, "download.unlock", "download", id, `Unlocked resume download ${id} for user ${dl.uid}`);
    res.json({ ok: true });
  });

  // =========================================================================
  // 5. MODERATION (REVIEWS, INTERVIEWS, LINKEDIN, MAIL)
  // =========================================================================
  app.get("/api/admin/moderation", auth, can("moderation"), readLimit, (req, res) => {
    const flaggedOnly = req.query.flaggedOnly === "true";
    const reviews = all(
      `SELECT r.id, r.company, r.uid, u.email authorEmail, u.name authorName,
              r.rating, r.title, r.role, r.employment, r.pros, r.cons, r.advice, r.recommend, r.updated,
              (SELECT count(*) FROM review_flags f WHERE f.review=r.id) flagCount,
              (SELECT group_concat(f.reason, ' · ') FROM review_flags f WHERE f.review=r.id) flagReasons
       FROM reviews r
       LEFT JOIN users u ON u.id=r.uid
       ${flaggedOnly ? "WHERE EXISTS(SELECT 1 FROM review_flags f WHERE f.review=r.id)" : ""}
       ORDER BY flagCount DESC, r.updated DESC
       LIMIT 60`,
    );
    const voiceInterviews = all(
      `SELECT v.id, v.owner, u.email ownerEmail, v.company, v.name, v.interviewer,
              v.active, v.created, v.expires,
              (SELECT count(*) FROM voice_responses vr WHERE vr.interview=v.id) responses
       FROM voice_interviews v
       LEFT JOIN users u ON u.id=v.owner
       ORDER BY v.created DESC LIMIT 40`,
    );
    const bookings = all(
      `SELECT b.id, b.owner, u.email ownerEmail, b.company, b.role, b.name candidateName,
              b.provider, b.starts, b.ends, b.zone, b.state, b.created
       FROM interview_bookings b
       LEFT JOIN users u ON u.id=b.owner
       ORDER BY b.created DESC LIMIT 40`,
    );
    const linkedinPosts = tableExists(db, "linkedin_posts")
      ? all(
          `SELECT p.id, p.uid, u.email ownerEmail, p.job, p.authorName, p.due, p.zone,
                  p.state, p.detail, p.changed, p.body
           FROM linkedin_posts p
           LEFT JOIN users u ON u.id=p.uid
           ORDER BY p.changed DESC LIMIT 40`,
        )
      : [];
    const mailLogs = all(
      `SELECT m.id, m.uid, u.email senderEmail, m.target, t.email targetEmail,
              m.job, m.provider, m.kind, m.status, m.created
       FROM mail_log m
       LEFT JOIN users u ON u.id=m.uid
       LEFT JOIN users t ON t.id=m.target
       ORDER BY m.created DESC LIMIT 40`,
    );
    const jobReports = all(
      `SELECT jr.id, jr.job_id, jr.reporter_uid, jr.reason, jr.details, jr.status,
              jr.resolution_action, jr.resolution_note, jr.resolved_by, jr.resolved_at, jr.created,
              j.title AS jobTitle, j.company AS jobCompany, j.location AS jobLocation,
              j.active AS jobActive, j.owner AS jobOwner,
              u.email AS reporterEmail, u.name AS reporterName,
              ou.email AS ownerEmail, coalesce(ou.suspended,0) AS ownerSuspended,
              (SELECT count(*) FROM job_reports x WHERE x.job_id=jr.job_id AND x.status='open') AS openCount
       FROM job_reports jr
       JOIN jobs j ON j.id=jr.job_id
       LEFT JOIN users u ON u.id=jr.reporter_uid
       LEFT JOIN users ou ON ou.id=j.owner
       ORDER BY CASE WHEN jr.status='open' THEN 0 ELSE 1 END, jr.created DESC
       LIMIT 80`,
    );
    res.json({ reviews, jobReports, voiceInterviews, bookings, linkedinPosts, mailLogs });
  });

  // =========================================================================
  // 5B. RECRUITER VERIFICATION QUEUE & JOB ABUSE REPORTS RESOLUTION
  // =========================================================================
  app.get("/api/admin/verifications", auth, can("users"), readLimit, (req, res) => {
    const status = String(req.query.status || "pending");
    const q = String(req.query.q || "").trim().toLowerCase().slice(0, 120);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const offset = Math.max(0, parseInt(req.query.offset, 10) || 0);
    const where = ["1=1"];
    const args = [];
    if (VERIFICATION_STATUSES.includes(status)) {
      where.push("coalesce(r.verification_status,'unverified')=?");
      args.push(status);
    }
    if (q) {
      where.push(
        "(instr(lower(coalesce(r.company,'')),?)>0 OR instr(lower(coalesce(r.name,'')),?)>0 OR instr(lower(coalesce(u.email,'')),?)>0 OR instr(lower(coalesce(r.verification_domain,'')),?)>0)",
      );
      args.push(q, q, q, q);
    }
    const baseSql = `FROM recruiters r JOIN users u ON u.id=r.id WHERE ${where.join(" AND ")}`;
    const total = Number(one(`SELECT count(*) n ${baseSql}`, ...args)?.n || 0);
    const now = Date.now();
    const items = all(
      `SELECT r.id, r.name, r.company, r.title, r.location,
              coalesce(r.verification_status,'unverified') AS status,
              r.verification_domain AS domain,
              r.verification_reg_no AS regNo,
              r.verification_note AS note,
              r.verification_reason AS reason,
              r.verification_submitted_at AS submittedAt,
              r.verified_at AS verifiedAt,
              r.verified_by AS verifiedBy,
              u.email, u.until, coalesce(u.suspended,0) AS suspended,
              (SELECT count(*) FROM jobs j WHERE j.owner=r.id AND j.active=1) AS activeJobs
       ${baseSql}
       ORDER BY CASE WHEN r.verification_status='pending' THEN 0 ELSE 1 END,
                coalesce(r.verification_submitted_at, r.verified_at, 0) DESC
       LIMIT ? OFFSET ?`,
      ...args,
      limit,
      offset,
    ).map((row) => ({
      ...row,
      isPro: row.until > now && !row.suspended,
    }));
    const counts = {
      pending: safeCount(db, "SELECT count(*) n FROM recruiters WHERE verification_status='pending'"),
      verified: safeCount(db, "SELECT count(*) n FROM recruiters WHERE verification_status='verified'"),
      rejected: safeCount(db, "SELECT count(*) n FROM recruiters WHERE verification_status='rejected'"),
      unverified: safeCount(db, "SELECT count(*) n FROM recruiters WHERE coalesce(verification_status,'unverified')='unverified'"),
    };
    res.json({ total, limit, offset, items, counts });
  });

  app.post("/api/admin/users/:id/verify", auth, can("users"), writeLimit, (req, res) => {
    const id = String(req.params.id || "");
    const rec = one(
      "SELECT r.*, u.email FROM recruiters r JOIN users u ON u.id=r.id WHERE r.id=?",
      id,
    );
    check(rec, "Recruiter profile not found.", 404);
    const status = String(req.body?.status || "").trim();
    check(
      ["verified", "rejected", "unverified"].includes(status),
      "Choose verified, rejected, or unverified.",
    );
    const reason = optText(req.body?.reason, 300);
    check(
      status !== "rejected" || reason.length >= 4,
      "Provide a short reason when rejecting verification.",
    );
    const now = Date.now();
    run(
      `UPDATE recruiters
       SET verification_status=?,
           verification_reason=?,
           verified_at=CASE WHEN ?='verified' THEN ? ELSE NULL END,
           verified_by=CASE WHEN ?='verified' THEN ? ELSE NULL END
       WHERE id=?`,
      status,
      reason || null,
      status,
      now,
      status,
      String(req.user.email || ""),
      id,
    );
    audit(
      req,
      "recruiter.verify",
      "recruiter",
      id,
      `Set verification for ${rec.company} (${rec.email}) to ${status}`,
      { status, reason, company: rec.company },
    );
    if (status === "verified" || status === "rejected") {
      notifyUser(db, {
        uid: id,
        kind: status === "verified" ? "verification_approved" : "verification_rejected",
        title:
          status === "verified"
            ? `${rec.company} is now a Verified Employer`
            : `Employer verification needs attention`,
        body:
          status === "verified"
            ? `Your company verification for ${rec.company} was approved. A Verified Employer badge now appears on your job postings.`
            : `Your verification request for ${rec.company} could not be approved.${reason ? " Reason: " + reason : ""}`,
        link: "#company",
        meta: { status, company: rec.company },
      });
    }
    res.json({ ok: true, status, verifiedAt: status === "verified" ? now : null });
  });

  app.get("/api/admin/job-reports", auth, can("moderation"), readLimit, (req, res) => {
    const status = String(req.query.status || "open");
    const q = String(req.query.q || "").trim().toLowerCase().slice(0, 120);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const offset = Math.max(0, parseInt(req.query.offset, 10) || 0);
    const where = ["1=1"];
    const args = [];
    if (["open", "dismissed", "actioned"].includes(status)) {
      where.push("jr.status=?");
      args.push(status);
    }
    if (q) {
      where.push(
        "(instr(lower(coalesce(j.title,'')),?)>0 OR instr(lower(coalesce(j.company,'')),?)>0 OR instr(lower(coalesce(jr.details,'')),?)>0 OR instr(lower(coalesce(u.email,'')),?)>0)",
      );
      args.push(q, q, q, q);
    }
    const baseSql = `FROM job_reports jr
       JOIN jobs j ON j.id=jr.job_id
       LEFT JOIN users u ON u.id=jr.reporter_uid
       LEFT JOIN users ou ON ou.id=j.owner
       WHERE ${where.join(" AND ")}`;
    const total = Number(one(`SELECT count(*) n ${baseSql}`, ...args)?.n || 0);
    const items = all(
      `SELECT jr.id, jr.job_id, jr.reporter_uid, jr.reason, jr.details, jr.status,
              jr.resolution_action, jr.resolution_note, jr.resolved_by, jr.resolved_at, jr.created,
              j.title AS jobTitle, j.company AS jobCompany, j.location AS jobLocation,
              j.active AS jobActive, j.owner AS jobOwner,
              u.email AS reporterEmail, u.name AS reporterName,
              ou.email AS ownerEmail, coalesce(ou.suspended,0) AS ownerSuspended,
              (SELECT count(*) FROM job_reports x WHERE x.job_id=jr.job_id AND x.status='open') AS openCount
       ${baseSql}
       ORDER BY CASE WHEN jr.status='open' THEN 0 ELSE 1 END, jr.created DESC
       LIMIT ? OFFSET ?`,
      ...args,
      limit,
      offset,
    );
    const counts = {
      open: safeCount(db, "SELECT count(*) n FROM job_reports WHERE status='open'"),
      actioned: safeCount(db, "SELECT count(*) n FROM job_reports WHERE status='actioned'"),
      dismissed: safeCount(db, "SELECT count(*) n FROM job_reports WHERE status='dismissed'"),
    };
    res.json({ total, limit, offset, items, counts });
  });

  app.post("/api/admin/job-reports/:id/resolve", auth, can("moderation"), writeLimit, (req, res) => {
    const id = Number(req.params.id);
    check(Number.isSafeInteger(id), "Invalid report ID.");
    const report = one(
      `SELECT jr.*, j.title AS jobTitle, j.company AS jobCompany, j.owner AS jobOwner
       FROM job_reports jr JOIN jobs j ON j.id=jr.job_id WHERE jr.id=?`,
      id,
    );
    check(report, "Job report not found.", 404);
    const action = String(req.body?.action || "").trim();
    check(
      ["dismiss", "close_job", "delete_job", "suspend_owner"].includes(action),
      "Choose dismiss, close_job, delete_job, or suspend_owner.",
    );
    const note = optText(req.body?.note, 300);
    const now = Date.now();
    const actor = String(req.user.email || "");

    if (action === "suspend_owner") {
      check(
        roleOf(req.user) === "owner",
        "Only a platform owner can suspend an account from a job report.",
        403,
      );
      check(report.jobOwner, "This imported job has no local owner account to suspend.");
      check(report.jobOwner !== req.user.id, "You cannot suspend your own account.");
      const ownerUser = one("SELECT id, email, suspended FROM users WHERE id=?", report.jobOwner);
      check(ownerUser, "Job owner account not found.", 404);
      mayChange(req, { ...ownerUser, suspended: 0 });
      db.exec("BEGIN IMMEDIATE");
      try {
        run("UPDATE jobs SET active=0 WHERE id=?", report.job_id);
        run(
          "UPDATE users SET suspended=1, suspended_reason=?, suspended_at=? WHERE id=?",
          note || `Suspended following job abuse report on "${report.jobTitle}"`,
          now,
          report.jobOwner,
        );
        run("DELETE FROM sessions WHERE uid=?", report.jobOwner);
        run(
          `UPDATE job_reports
           SET status='actioned', resolution_action='suspend_owner', resolution_note=?, resolved_by=?, resolved_at=?
           WHERE job_id=? AND status='open'`,
          note || "Closed job and suspended employer account",
          actor,
          now,
          report.job_id,
        );
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      audit(
        req,
        "job_report.suspend_owner",
        "job_report",
        id,
        `Closed job #${report.job_id} "${report.jobTitle}" and suspended owner ${ownerUser.email}`,
        { jobId: report.job_id, ownerId: report.jobOwner, note },
      );
      return res.json({ ok: true, status: "actioned", action });
    }

    if (action === "delete_job") {
      run("DELETE FROM jobs WHERE id=?", report.job_id);
      audit(
        req,
        "job_report.delete_job",
        "job_report",
        id,
        `Deleted reported job #${report.job_id} "${report.jobTitle}" (${report.jobCompany})`,
        { jobId: report.job_id, reason: report.reason, note },
      );
      return res.json({ ok: true, status: "actioned", action, deletedJob: true });
    }

    if (action === "close_job") {
      db.exec("BEGIN IMMEDIATE");
      try {
        run("UPDATE jobs SET active=0 WHERE id=?", report.job_id);
        run(
          `UPDATE job_reports
           SET status='actioned', resolution_action='close_job', resolution_note=?, resolved_by=?, resolved_at=?
           WHERE job_id=? AND status='open'`,
          note || "Job closed by moderation",
          actor,
          now,
          report.job_id,
        );
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      if (report.jobOwner) {
        notifyUser(db, {
          uid: report.jobOwner,
          kind: "job_moderated",
          title: `Job posting closed by moderation: ${report.jobTitle}`,
          body:
            note ||
            `Your job posting "${report.jobTitle}" was closed following a moderation review.`,
          link: "#company?tab=jobs",
          meta: { jobId: report.job_id },
        });
      }
      audit(
        req,
        "job_report.close_job",
        "job_report",
        id,
        `Closed reported job #${report.job_id} "${report.jobTitle}" (${report.jobCompany})`,
        { jobId: report.job_id, note },
      );
      return res.json({ ok: true, status: "actioned", action });
    }

    run(
      `UPDATE job_reports
       SET status='dismissed', resolution_action='dismiss', resolution_note=?, resolved_by=?, resolved_at=?
       WHERE id=?`,
      note || "No policy violation found",
      actor,
      now,
      id,
    );
    audit(
      req,
      "job_report.dismiss",
      "job_report",
      id,
      `Dismissed abuse report #${id} on job #${report.job_id} "${report.jobTitle}"`,
      { jobId: report.job_id, note },
    );
    res.json({ ok: true, status: "dismissed", action });
  });

  // =========================================================================
  // 5C. DUAL-PLATFORM SUBSCRIPTION PLANS MANAGEMENT
  // =========================================================================
  app.get("/api/admin/plans", auth, can("owner"), readLimit, (req, res) => {
    const live = getPlatformSettings(db, env);
    res.json({
      recruiterPlans: live.plans,
      seekerPlans: live.seekerPlans,
      freeTrialDays: live.free_trial_days,
      effectiveTrialDays: live.effectiveTrialDays,
      pdfPriceUSD: live.pdfPriceUSD,
      resumeFreeOverride: live.resumeFreeOverride,
      paymentProvider: demo
        ? "demo"
        : onepay?.configured
          ? "onepay"
          : stripe
            ? "stripe"
            : null,
      paymentCurrency: onepay?.configured ? onepay.config.currency : "USD",
      paymentRateLKR:
        onepay?.configured && onepay.config.currency === "LKR"
          ? onepay.config.lkrRate
          : null,
    });
  });

  app.put("/api/admin/plans", auth, can("owner"), requireFresh, writeLimit, (req, res) => {
    const b = req.body || {};
    const changed = {};
    const now = Date.now();
    db.exec("BEGIN IMMEDIATE");
    try {
      if (Object.hasOwn(b, "recruiterPlans")) {
        const val = plansSetting(b.recruiterPlans);
        run(
          "INSERT OR REPLACE INTO platform_settings(key, value, updated, updated_by) VALUES('recruiter_plans',?,?,?)",
          val,
          now,
          String(req.user.email || ""),
        );
        changed.recruiter_plans = true;
      }
      if (Object.hasOwn(b, "seekerPlans")) {
        const val = seekerPlansSetting(b.seekerPlans);
        run(
          "INSERT OR REPLACE INTO platform_settings(key, value, updated, updated_by) VALUES('seeker_plans',?,?,?)",
          val,
          now,
          String(req.user.email || ""),
        );
        changed.seeker_plans = true;
      }
      if (Object.hasOwn(b, "freeTrialDays")) {
        const val = SETTING_VALIDATORS.free_trial_days(b.freeTrialDays);
        check(val !== null, "Trial duration must be inherit, 0, 7, or 14 days.");
        run(
          "INSERT OR REPLACE INTO platform_settings(key, value, updated, updated_by) VALUES('free_trial_days',?,?,?)",
          val,
          now,
          String(req.user.email || ""),
        );
        changed.free_trial_days = val;
      }
      check(Object.keys(changed).length > 0, "Provide recruiterPlans, seekerPlans, or freeTrialDays.");
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    const updated = getPlatformSettings(db, env);
    audit(
      req,
      "plans.update",
      "platform",
      "plans",
      `Updated subscription plans (${Object.keys(changed).join(", ")})`,
      {
        recruiterPlans: updated.plans,
        seekerPlans: updated.seekerPlans.map((p) => ({
          id: p.id,
          priceUSD: p.priceUSD,
          active: p.active,
          freeOverride: p.freeOverride,
        })),
        effectiveTrialDays: updated.effectiveTrialDays,
      },
    );
    res.json({
      ok: true,
      recruiterPlans: updated.plans,
      seekerPlans: updated.seekerPlans,
      freeTrialDays: updated.free_trial_days,
      effectiveTrialDays: updated.effectiveTrialDays,
      pdfPriceUSD: updated.pdfPriceUSD,
      resumeFreeOverride: updated.resumeFreeOverride,
    });
  });

  app.post("/api/admin/reviews/:id/dismiss-flags", auth, can("moderation"), writeLimit, (req, res) => {
    const id = Number(req.params.id);
    check(Number.isSafeInteger(id), "Invalid review ID.");
    const rev = one("SELECT id, company FROM reviews WHERE id=?", id);
    check(rev, "Review not found.", 404);
    const removed = run("DELETE FROM review_flags WHERE review=?", id).changes;
    audit(req, "review.dismiss_flags", "review", id, `Dismissed ${removed} flag(s) on ${rev.company} review #${id}`);
    res.json({ ok: true, dismissed: removed });
  });

  app.delete("/api/admin/reviews/:id", auth, can("moderation"), requireFresh, writeLimit, (req, res) => {
    const id = Number(req.params.id);
    check(Number.isSafeInteger(id), "Invalid review ID.");
    const rev = one("SELECT id, company, title FROM reviews WHERE id=?", id);
    check(rev, "Review not found.", 404);
    run("DELETE FROM reviews WHERE id=?", id);
    audit(req, "review.delete", "review", id, `Deleted review #${id} on ${rev.company}`);
    res.json({ ok: true });
  });

  app.post("/api/admin/interviews/:id/status", auth, can("moderation"), writeLimit, (req, res) => {
    const id = String(req.params.id || "");
    const item = one("SELECT id, company, name FROM voice_interviews WHERE id=?", id);
    check(item, "Voice interview not found.", 404);
    if (req.body?.remove === true) {
      run("DELETE FROM voice_interviews WHERE id=?", id);
      audit(req, "interview.delete", "voice_interview", id, `Deleted voice interview "${item.name}" (${item.company})`);
    } else {
      check(typeof req.body?.active === "boolean", "Specify active boolean or remove=true.");
      run("UPDATE voice_interviews SET active=? WHERE id=?", Number(req.body.active), id);
      audit(
        req,
        "interview.toggle",
        "voice_interview",
        id,
        `${req.body.active ? "Reopened" : "Paused"} voice interview "${item.name}" (${item.company})`,
      );
    }
    res.json({ ok: true });
  });

  app.post("/api/admin/linkedin/:id/cancel", auth, can("moderation"), writeLimit, (req, res) => {
    check(tableExists(db, "linkedin_posts"), "LinkedIn table unavailable.", 404);
    const id = String(req.params.id || "");
    const post = one("SELECT id, authorName, state FROM linkedin_posts WHERE id=?", id);
    check(post, "LinkedIn post not found.", 404);
    run("DELETE FROM linkedin_posts WHERE id=?", id);
    audit(req, "linkedin.cancel_post", "linkedin_post", id, `Removed ${post.state} LinkedIn post for ${post.authorName}`);
    res.json({ ok: true });
  });

  // =========================================================================
  // 6. SYSTEM OPERATIONS, BACKUPS & DATA HYGIENE
  // =========================================================================
  app.get("/api/admin/operations", auth, can("owner"), readLimit, (req, res) => {
    const now = Date.now();
    const runs = all("SELECT * FROM import_runs ORDER BY id DESC LIMIT 20");
    const feedsTotal = safeCount(db, "SELECT count(*) n FROM feeds");
    const feedsRecent = safeCount(db, "SELECT count(*) n FROM feeds WHERE checkedAt>?", now - 86400000);
    const backups = listBackups(env);

    const tableNames = all(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%_data' AND name NOT LIKE '%_idx' AND name NOT LIKE '%_docsize' AND name NOT LIKE '%_config' AND name NOT LIKE '%_content' ORDER BY name",
    ).map((t) => t.name);
    const tables = tableNames.map((name) => ({
      name,
      rows: safeCount(db, `SELECT count(*) n FROM "${name}"`),
    }));

    res.json({
      syncInProgress,
      lastSyncError,
      importRuns: runs,
      feeds: { total: feedsTotal, checked24h: feedsRecent },
      backups: backups.files,
      dbSizeBytes: dbSizeBytes(env, demo),
      tables,
      hygiene: {
        activeSessions: safeCount(db, "SELECT count(*) n FROM sessions WHERE expires>?", now),
        expiredSessions: safeCount(db, "SELECT count(*) n FROM sessions WHERE expires<=?", now),
        pendingOauthStates: safeCount(db, "SELECT count(*) n FROM oauth_states WHERE expires>?", now),
        expiredOauthStates: safeCount(db, "SELECT count(*) n FROM oauth_states WHERE expires<=?", now),
        unpaidStaleDownloads: safeCount(
          db,
          "SELECT count(*) n FROM downloads WHERE paid=0 AND created<?",
          now - 7 * 86400000,
        ),
      },
    });
  });

  app.post("/api/admin/operations/backup", auth, can("owner"), heavyLimit, async (req, res) => {
    check(env.NODE_ENV !== "test" || env.BACKUP_DIR, "Backup requires a disk-backed database.", 400);
    const file = await createBackup(env);
    const st = statSync(file);
    audit(req, "ops.backup", "system", file, `Created verified SQLite backup (${Math.round(st.size / 1024)} KB)`);
    res.json({ ok: true, file, size: st.size, backups: listBackups(env).files });
  });

  app.get("/api/admin/operations/backups/:name", auth, can("owner"), requireFresh, heavyLimit, (req, res) => {
    const name = String(req.params.name || "");
    check(
      /^(?:handpick|demo)-\d{4}-\d\d-\d\dT[\d-]+Z\.sqlite$/.test(name),
      "Invalid backup filename.",
      400,
    );
    const { folder } = listBackups(env);
    const full = join(folder, name);
    check(existsSync(full), "Backup file not found.", 404);
    audit(req, "ops.download_backup", "system", name, `Downloaded SQLite backup ${name}`);
    res.download(full, name);
  });

  app.post("/api/admin/operations/sync", auth, can("owner"), heavyLimit, (req, res) => {
    check(!syncInProgress, "A job-board sync is already running.", 409);
    syncInProgress = true;
    lastSyncError = null;
    audit(req, "ops.trigger_sync", "system", "import_runs", "Triggered manual job-board sync");
    syncJobs(db, true)
      .catch((err) => {
        lastSyncError = err?.message || "Sync failed";
      })
      .finally(() => {
        syncInProgress = false;
      });
    res.status(202).json({ ok: true, started: true });
  });

  app.post("/api/admin/operations/cleanup", auth, can("owner"), writeLimit, (req, res) => {
    const now = Date.now();
    const expiredJobs = expireJobs(db);
    const expiredSessions = run("DELETE FROM sessions WHERE expires<=?", now).changes;
    const expiredOauth = run("DELETE FROM oauth_states WHERE expires<=?", now).changes;
    const staleDownloads = run(
      "DELETE FROM downloads WHERE paid=0 AND created<?",
      now - 7 * 86400000,
    ).changes;
    const summary = { expiredJobs, expiredSessions, expiredOauth, staleDownloads };
    audit(
      req,
      "ops.cleanup",
      "system",
      "hygiene",
      `Ran data hygiene cleanup (${expiredJobs} jobs, ${expiredSessions} sessions, ${expiredOauth} oauth states, ${staleDownloads} drafts)`,
      summary,
    );
    res.json({ ok: true, ...summary });
  });

  app.post("/api/admin/operations/revoke-all-sessions", auth, can("owner"), requireFresh, heavyLimit, (req, res) => {
    const currentHash = req.cookies?.hp ? hash(req.cookies.hp) : "";
    const revoked = run("DELETE FROM sessions WHERE hash<>?", currentHash).changes;
    audit(
      req,
      "ops.revoke_all_sessions",
      "system",
      "sessions",
      `Emergency global sign-out revoked ${revoked} other session(s)`,
    );
    res.json({ ok: true, revoked });
  });

  // =========================================================================
  // 7. PLATFORM CONTROLS & SETTINGS
  // =========================================================================
  app.get("/api/admin/settings", auth, can("owner"), readLimit, (req, res) => {
    res.json({
      settings: getPlatformSettings(db, env),
      integrations: integrationStatus(),
    });
  });

  app.put("/api/admin/settings", auth, can("owner"), requireFresh, writeLimit, (req, res) => {
    const b = req.body || {};
    const changed = {};
    const now = Date.now();
    db.exec("BEGIN IMMEDIATE");
    try {
      for (const [key, validator] of Object.entries(SETTING_VALIDATORS)) {
        if (!Object.hasOwn(b, key)) continue;
        const parsed = validator(b[key]);
        check(parsed !== null, `Invalid value for ${key}.`);
        run(
          "INSERT OR REPLACE INTO platform_settings(key, value, updated, updated_by) VALUES(?,?,?,?)",
          key,
          parsed,
          now,
          String(req.user.email || ""),
        );
        changed[key] = parsed;
      }
      check(Object.keys(changed).length > 0, "No recognized settings were supplied.");
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    audit(
      req,
      "settings.update",
      "platform",
      "settings",
      `Updated platform controls: ${Object.keys(changed).join(", ")}`,
      changed,
    );
    res.json({ ok: true, settings: getPlatformSettings(db, env) });
  });

  // =========================================================================
  // 8. AUDIT LOG & CSV EXPORTS
  // =========================================================================
  app.get("/api/admin/audit", auth, can("owner"), readLimit, (req, res) => {
    const q = String(req.query.q || "").trim().toLowerCase().slice(0, 120);
    const action = String(req.query.action || "").trim();
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 30));
    const offset = Math.max(0, parseInt(req.query.offset) || 0);

    const where = ["1=1"];
    const args = [];
    if (q) {
      where.push(
        "(instr(lower(actor_email),?)>0 OR instr(lower(action),?)>0 OR instr(lower(summary),?)>0 OR instr(lower(coalesce(target_id,'')),?)>0)",
      );
      args.push(q, q, q, q);
    }
    if (action) {
      where.push("action=?");
      args.push(action);
    }
    const baseSql = `FROM admin_audit_log WHERE ${where.join(" AND ")}`;
    const total = Number(one(`SELECT count(*) n ${baseSql}`, ...args)?.n || 0);
    const items = all(
      `SELECT * ${baseSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
      ...args,
      limit,
      offset,
    );
    const actions = all(
      "SELECT DISTINCT action FROM admin_audit_log ORDER BY action ASC",
    ).map((r) => r.action);
    res.json({ total, items, actions });
  });

  app.get("/api/admin/export/:kind", auth, can("owner"), requireFresh, heavyLimit, (req, res) => {
    const kind = String(req.params.kind || "");
    check(["users", "jobs", "orders", "audit"].includes(kind), "Unsupported export type.");
    let headers = [];
    let rows = [];
    if (kind === "users") {
      headers = ["id", "email", "name", "role", "location", "company", "visible", "until", "suspended"];
      rows = all(
        `SELECT u.id, u.email, u.name, u.role, u.location, r.company, u.visible, u.until, coalesce(u.suspended,0) suspended
         FROM users u LEFT JOIN recruiters r ON r.id=u.id ORDER BY u.rowid DESC LIMIT 5000`,
      );
    } else if (kind === "jobs") {
      headers = ["id", "title", "company", "location", "country", "mode", "type", "active", "owner", "sourceKey", "created"];
      rows = all(
        "SELECT id, title, company, location, country, mode, type, active, owner, sourceKey, created FROM jobs ORDER BY created DESC LIMIT 10000",
      );
    } else if (kind === "orders") {
      headers = ["id", "uid", "provider", "plan", "amount_usd", "amount", "currency", "gateway_tx_id", "status", "created", "settled"];
      rows = all("SELECT * FROM payment_orders ORDER BY created DESC LIMIT 5000");
    } else {
      headers = ["id", "created", "actor_email", "action", "target_type", "target_id", "summary", "ip"];
      rows = all(
        "SELECT id, created, actor_email, action, target_type, target_id, summary, ip FROM admin_audit_log ORDER BY id DESC LIMIT 5000",
      );
    }
    audit(req, "ops.export_csv", "export", kind, `Exported ${rows.length} ${kind} rows to CSV`);
    res
      .set("Cache-Control", "private, no-store")
      .type("text/csv; charset=utf-8")
      .attachment(`handpick-${kind}-${new Date().toISOString().slice(0, 10)}.csv`)
      .send(toCSV(headers, rows));
  });

  // =========================================================================
  // TEAM & ROLES
  // =========================================================================
  const team = () => ({
    owners: parseAdminEmails(env),
    staff: all("SELECT email, role, added_by, created FROM admin_staff ORDER BY email"),
  });
  app.get("/api/admin/team", auth, can("owner"), readLimit, (req, res) =>
    res.json(team()),
  );
  app.put("/api/admin/team", auth, can("owner"), requireFresh, writeLimit, (req, res) => {
    const email = lower(req.body?.email);
    const role = String(req.body?.role || "");
    check(address(email), "Enter a valid email address.");
    check(Object.hasOwn(ROLES, role), "Choose a role.");
    check(!parseAdminEmails(env).includes(email), "This person is already an owner.", 409);
    run(
      `INSERT INTO admin_staff VALUES(?,?,?,?)
       ON CONFLICT(email) DO UPDATE SET role=excluded.role`,
      email,
      role,
      String(req.user.email),
      Date.now(),
    );
    audit(req, "team.set_role", "staff", email, `Made ${email} ${role}`, { role });
    res.json(team());
  });
  app.delete("/api/admin/team/:email", auth, can("owner"), requireFresh, writeLimit, (req, res) => {
    const email = lower(req.params.email);
    check(
      run("DELETE FROM admin_staff WHERE email=?", email).changes,
      "Team member not found.",
      404,
    );
    // Added again later, they start with a new password.
    run(
      "DELETE FROM admin_passwords WHERE uid IN (SELECT id FROM users WHERE lower(email)=?)",
      email,
    );
    run(
      "DELETE FROM admin_logins WHERE uid IN (SELECT id FROM users WHERE lower(email)=?)",
      email,
    );
    audit(req, "team.remove", "staff", email, `Removed ${email} from the team`);
    res.json(team());
  });

  return {
    visible,
    role: roleOf,
    signedIn: (req, res, user, siteToken, method) =>
      roleOf(user) &&
      start(req, res, user, siteToken, method),
  };
}
