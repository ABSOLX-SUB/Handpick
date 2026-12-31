import { createHash } from "node:crypto";

export const APPLICATION_STATUSES = Object.freeze([
  "applied",
  "reviewing",
  "shortlisted",
  "interview",
  "offer",
  "hired",
  "rejected",
]);

export const STATUS_LABELS = Object.freeze({
  applied: "Applied",
  reviewing: "Under review",
  shortlisted: "Shortlisted",
  interview: "Interview scheduled",
  offer: "Offer extended",
  hired: "Hired",
  rejected: "Not moving forward",
});

export const JOB_REPORT_REASONS = Object.freeze({
  scam: "Suspected scam or fraud",
  misleading: "Misleading role or compensation",
  expired: "Expired or already filled",
  discriminatory: "Discriminatory or inappropriate content",
  spam: "Spam or duplicate posting",
  other: "Other concern",
});

export const VERIFICATION_STATUSES = Object.freeze([
  "unverified",
  "pending",
  "verified",
  "rejected",
]);

function hasTable(db, name) {
  return Boolean(
    db
      .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?")
      .get(name),
  );
}

export function initHiringPipelineSchema(db) {
  if (!hasTable(db, "users")) return;

  if (hasTable(db, "recruiters")) {
    const cols = db.prepare("PRAGMA table_info(recruiters)").all();
    for (const [col, def] of Object.entries({
      verification_status: "TEXT NOT NULL DEFAULT 'unverified'",
      verification_domain: "TEXT",
      verification_reg_no: "TEXT",
      verification_note: "TEXT",
      verification_reason: "TEXT",
      verification_submitted_at: "INTEGER",
      verified_at: "INTEGER",
      verified_by: "TEXT",
    })) {
      if (!cols.some((c) => c.name === col)) {
        db.exec(`ALTER TABLE recruiters ADD COLUMN ${col} ${def}`);
      }
    }
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link TEXT NOT NULL DEFAULT '',
      meta TEXT,
      read INTEGER NOT NULL DEFAULT 0 CHECK(read IN (0,1)),
      created INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS notifications_user ON notifications(uid, read, created DESC);
  `);

  if (hasTable(db, "jobs")) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS job_reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        reporter_uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        reason TEXT NOT NULL CHECK(reason IN ('scam','misleading','expired','discriminatory','spam','other')),
        details TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','dismissed','actioned')),
        resolution_action TEXT,
        resolution_note TEXT,
        resolved_by TEXT,
        resolved_at INTEGER,
        created INTEGER NOT NULL,
        UNIQUE(job_id, reporter_uid)
      );
      CREATE INDEX IF NOT EXISTS job_reports_status ON job_reports(status, created DESC);
      CREATE INDEX IF NOT EXISTS job_reports_job ON job_reports(job_id);

      CREATE TABLE IF NOT EXISTS application_tracking (
        uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        job INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        status TEXT NOT NULL DEFAULT 'applied'
          CHECK(status IN ('applied','reviewing','shortlisted','interview','offer','hired','rejected')),
        recruiter_note TEXT NOT NULL DEFAULT '',
        created INTEGER NOT NULL,
        updated INTEGER NOT NULL,
        PRIMARY KEY(uid, job)
      );
      CREATE INDEX IF NOT EXISTS app_tracking_job ON application_tracking(job, status);
      CREATE INDEX IF NOT EXISTS app_tracking_uid ON application_tracking(uid, updated DESC);

      CREATE TABLE IF NOT EXISTS application_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        job INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        from_status TEXT,
        to_status TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        actor_id TEXT,
        created INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS app_events_lookup ON application_events(uid, job, created DESC);

      CREATE TABLE IF NOT EXISTS application_feedback (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        job INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        recruiter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        rating INTEGER CHECK(rating IS NULL OR (rating >= 1 AND rating <= 5)),
        strengths TEXT NOT NULL DEFAULT '',
        improvements TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL DEFAULT '',
        shared INTEGER NOT NULL DEFAULT 0 CHECK(shared IN (0,1)),
        created INTEGER NOT NULL,
        updated INTEGER NOT NULL,
        UNIQUE(uid, job)
      );
      CREATE INDEX IF NOT EXISTS app_feedback_uid ON application_feedback(uid, shared);
    `);
  }
}

const escapeHtml = (value) =>
  String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export function transactionalMailer({ base, env, demo, request = fetch }) {
  if (
    demo ||
    !env?.RESEND_API_KEY ||
    !env?.JOB_ALERT_FROM ||
    !String(base || "").startsWith("https://")
  ) {
    return null;
  }
  return async ({ email, subject, title, body, link, key }) => {
    if (!email) return;
    const href = link
      ? link.startsWith("http")
        ? link
        : base.replace(/\/+$/, "") + (link.startsWith("/") ? link : "/" + link)
      : base + "/#account";
    const text = `${title}\n\n${body}\n\nView details: ${href}\n`;
    const html = `<div style="max-width:560px;margin:auto;color:#141414;padding:24px;font:15px/1.55 Inter,Arial,sans-serif">
      <b style="font-size:22px;color:#dd1020">handpick</b>
      <h1 style="font-size:22px;line-height:1.25;margin:16px 0 8px">${escapeHtml(title)}</h1>
      <p style="margin:0 0 18px;color:#3a3a3e">${escapeHtml(body)}</p>
      <p><a href="${escapeHtml(href)}" style="display:inline-block;padding:10px 16px;background:#141414;color:#ffffff;text-decoration:none;border-radius:7px;font-weight:600">Open in Handpick</a></p>
    </div>`;
    const res = await request("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      body: JSON.stringify({
        from: env.JOB_ALERT_FROM,
        to: [email],
        subject,
        text,
        html,
      }),
      signal: AbortSignal.timeout(12000),
      redirect: "error",
    });
    if (!res.ok) throw Error("Notification email failed");
  };
}

export function notifyUser(
  db,
  { uid, kind, title, body, link = "#account", meta = null, sendEmail = null },
) {
  if (!uid || !title) return null;
  const now = Date.now();
  const res = db
    .prepare(
      `INSERT INTO notifications(uid, kind, title, body, link, meta, read, created)
       VALUES(?, ?, ?, ?, ?, ?, 0, ?)`,
    )
    .run(
      uid,
      String(kind || "info").slice(0, 48),
      String(title).slice(0, 180),
      String(body || "").slice(0, 800),
      String(link || "#account").slice(0, 240),
      meta ? JSON.stringify(meta).slice(0, 2000) : null,
      now,
    );
  const id = Number(res.lastInsertRowid);
  if (sendEmail) {
    const recipient = db
      .prepare("SELECT email FROM users WHERE id=? AND coalesce(suspended,0)=0")
      .get(uid);
    if (recipient?.email) {
      const key =
        "hp-notify-" +
        id +
        "-" +
        createHash("sha256")
          .update(`${uid}:${kind}:${id}`)
          .digest("hex")
          .slice(0, 16);
      Promise.resolve()
        .then(() =>
          sendEmail({
            email: recipient.email,
            subject: title,
            title,
            body,
            link,
            key,
          }),
        )
        .catch(() => {
          console.error("Notification email delivery failed for event", id);
        });
    }
  }
  return id;
}

export function recordApplicationCreated(db, uid, jobId, sendEmail = null) {
  const now = Date.now();
  const inserted = db
    .prepare(
      `INSERT OR IGNORE INTO application_tracking(uid, job, status, recruiter_note, created, updated)
       VALUES(?, ?, 'applied', '', ?, ?)`,
    )
    .run(uid, jobId, now, now);
  if (inserted.changes) {
    db.prepare(
      `INSERT INTO application_events(uid, job, from_status, to_status, note, actor_id, created)
       VALUES(?, ?, NULL, 'applied', '', ?, ?)`,
    ).run(uid, jobId, uid, now);
    const job = db
      .prepare("SELECT id, owner, title, company FROM jobs WHERE id=?")
      .get(jobId);
    const applicant = db.prepare("SELECT name FROM users WHERE id=?").get(uid);
    if (job?.owner && job.owner !== uid) {
      notifyUser(db, {
        uid: job.owner,
        kind: "new_application",
        title: `New applicant for ${job.title}`,
        body: `${applicant?.name || "A candidate"} applied for ${job.title} at ${job.company}.`,
        link: `#company?tab=applicants&job=${job.id}`,
        meta: { jobId: job.id, candidateUid: uid },
        sendEmail,
      });
    }
  }
}

export function removeApplicationTracking(db, uid, jobId) {
  db.prepare("DELETE FROM application_tracking WHERE uid=? AND job=?").run(
    uid,
    jobId,
  );
}

export function updateApplicationStatus(
  db,
  {
    recruiterId,
    jobId,
    candidateUid,
    status,
    note = "",
    syncShortlist = true,
    sendEmail = null,
    suppressNotify = false,
  },
) {
  const job = db
    .prepare("SELECT id, owner, title, company FROM jobs WHERE id=?")
    .get(jobId);
  if (!job || job.owner !== recruiterId) {
    throw Object.assign(Error("Job not found in your workspace."), {
      http: 404,
    });
  }
  const applied = db
    .prepare(
      "SELECT 1 FROM actions WHERE uid=? AND job=? AND kind='apply'",
    )
    .get(candidateUid, jobId);
  if (!applied) {
    throw Object.assign(Error("Application not found for this job."), {
      http: 404,
    });
  }
  const now = Date.now();
  const cleanNote = String(note || "").trim().slice(0, 600);
  const current = db
    .prepare("SELECT status FROM application_tracking WHERE uid=? AND job=?")
    .get(candidateUid, jobId);
  const previous = current?.status || "applied";

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      `INSERT INTO application_tracking(uid, job, status, recruiter_note, created, updated)
       VALUES(?, ?, ?, ?, ?, ?)
       ON CONFLICT(uid, job) DO UPDATE SET status=excluded.status, recruiter_note=excluded.recruiter_note, updated=excluded.updated`,
    ).run(candidateUid, jobId, status, cleanNote, now, now);

    if (previous !== status || cleanNote) {
      db.prepare(
        `INSERT INTO application_events(uid, job, from_status, to_status, note, actor_id, created)
         VALUES(?, ?, ?, ?, ?, ?, ?)`,
      ).run(candidateUid, jobId, previous, status, cleanNote, recruiterId, now);
    }

    if (syncShortlist && status === "shortlisted") {
      db.prepare("INSERT OR IGNORE INTO shortlist VALUES(?,?,?)").run(
        recruiterId,
        candidateUid,
        now,
      );
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }

  if (!suppressNotify && previous !== status) {
    const label = STATUS_LABELS[status] || status;
    const body =
      status === "shortlisted"
        ? `${job.company} shortlisted your application for ${job.title}.${cleanNote ? " Note: " + cleanNote : ""}`
        : status === "interview"
          ? `${job.company} moved your application for ${job.title} to the interview stage.${cleanNote ? " Note: " + cleanNote : ""}`
          : status === "offer"
            ? `${job.company} updated your application for ${job.title} to Offer extended.${cleanNote ? " Note: " + cleanNote : ""}`
            : status === "hired"
              ? `Congratulations! ${job.company} marked your application for ${job.title} as Hired.${cleanNote ? " " + cleanNote : ""}`
              : status === "rejected"
                ? `${job.company} updated your application for ${job.title} (${label}).${cleanNote ? " Note: " + cleanNote : ""}`
                : `${job.company} updated your application for ${job.title} to ${label}.${cleanNote ? " Note: " + cleanNote : ""}`;
    notifyUser(db, {
      uid: candidateUid,
      kind: "application_status",
      title: `Application update: ${job.title} — ${label}`,
      body,
      link: "#account",
      meta: { jobId: job.id, status, company: job.company },
      sendEmail,
    });
  }

  return { status, previous, updated: now };
}

export function syncShortlistToApplications(
  db,
  { recruiterId, candidateUid, jobId = null, removed = false, sendEmail = null },
) {
  if (removed) return;
  const rows = jobId
    ? db
        .prepare(
          `SELECT a.job FROM actions a JOIN jobs j ON j.id=a.job
           LEFT JOIN application_tracking t ON t.uid=a.uid AND t.job=a.job
           WHERE a.uid=? AND a.job=? AND a.kind='apply' AND j.owner=?
             AND coalesce(t.status,'applied') IN ('applied','reviewing')`,
        )
        .all(candidateUid, jobId, recruiterId)
    : db
        .prepare(
          `SELECT a.job FROM actions a JOIN jobs j ON j.id=a.job
           LEFT JOIN application_tracking t ON t.uid=a.uid AND t.job=a.job
           WHERE a.uid=? AND a.kind='apply' AND j.owner=?
             AND coalesce(t.status,'applied') IN ('applied','reviewing')`,
        )
        .all(candidateUid, recruiterId);

  for (const row of rows) {
    updateApplicationStatus(db, {
      recruiterId,
      jobId: row.job,
      candidateUid,
      status: "shortlisted",
      note: "",
      syncShortlist: false,
      sendEmail,
    });
  }
}

export function linkScheduledInterviewToPipeline(
  db,
  { booking, recruiterId, jobId = null, candidateUid = null, sendEmail = null },
) {
  if (!recruiterId || !booking) return null;
  let resolvedUid = candidateUid || null;
  let resolvedJobId = jobId ? Number(jobId) : null;

  if (!resolvedUid && booking.email) {
    const matchedUser = db
      .prepare("SELECT id FROM users WHERE lower(email)=lower(?) LIMIT 1")
      .get(booking.email);
    if (matchedUser) resolvedUid = matchedUser.id;
  }

  if (resolvedUid && !resolvedJobId) {
    const appRow = db
      .prepare(
        `SELECT j.id FROM actions a JOIN jobs j ON j.id=a.job
         WHERE a.uid=? AND a.kind='apply' AND j.owner=?
         ORDER BY CASE WHEN lower(j.title)=lower(?) THEN 0 ELSE 1 END, j.created DESC
         LIMIT 1`,
      )
      .get(resolvedUid, recruiterId, booking.role || "");
    if (appRow) resolvedJobId = appRow.id;
  }

  if (resolvedJobId) {
    const owned = db
      .prepare("SELECT id FROM jobs WHERE id=? AND owner=?")
      .get(resolvedJobId, recruiterId);
    if (!owned) resolvedJobId = null;
  }

  if (resolvedUid || resolvedJobId) {
    db.prepare(
      "UPDATE interview_bookings SET job_id=?, candidate_uid=? WHERE id=?",
    ).run(resolvedJobId, resolvedUid, booking.id);
  }

  if (resolvedUid && resolvedJobId) {
    const appExists = db
      .prepare(
        "SELECT 1 FROM actions WHERE uid=? AND job=? AND kind='apply'",
      )
      .get(resolvedUid, resolvedJobId);
    if (appExists) {
      const current = db
        .prepare("SELECT status FROM application_tracking WHERE uid=? AND job=?")
        .get(resolvedUid, resolvedJobId);
      if (!current || !["offer", "hired"].includes(current.status)) {
        updateApplicationStatus(db, {
          recruiterId,
          jobId: resolvedJobId,
          candidateUid: resolvedUid,
          status: "interview",
          note: `Interview scheduled (${booking.provider})`,
          syncShortlist: false,
          suppressNotify: true,
        });
      }
    }
  }

  if (resolvedUid) {
    const when = new Date(booking.starts).toLocaleString("en-US", {
      timeZone: booking.zone || "UTC",
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
    const platform =
      booking.provider === "meet"
        ? "Google Meet"
        : booking.provider === "zoom"
          ? "Zoom"
          : "Microsoft Teams";
    notifyUser(db, {
      uid: resolvedUid,
      kind: "interview_scheduled",
      title: `Interview scheduled: ${booking.role} at ${booking.company}`,
      body: `Your ${platform} interview is set for ${when} (${booking.zone}).${booking.note ? " Note: " + booking.note : ""}`,
      link: "#account",
      meta: {
        bookingId: booking.id,
        jobId: resolvedJobId,
        provider: booking.provider,
        starts: booking.starts,
        ends: booking.ends,
        zone: booking.zone,
        link: booking.link || null,
      },
      sendEmail,
    });
  }

  return { jobId: resolvedJobId, candidateUid: resolvedUid };
}

export function notifyInterviewCanceled(db, { booking, sendEmail = null }) {
  if (!booking) return;
  let uid = booking.candidate_uid || null;
  if (!uid && booking.email) {
    uid =
      db
        .prepare("SELECT id FROM users WHERE lower(email)=lower(?) LIMIT 1")
        .get(booking.email)?.id || null;
  }
  if (!uid) return;
  notifyUser(db, {
    uid,
    kind: "interview_canceled",
    title: `Interview canceled: ${booking.role} at ${booking.company}`,
    body: `${booking.company} canceled the scheduled interview for ${booking.role}. Watch your inbox or account for a rescheduled time.`,
    link: "#account",
    meta: { bookingId: booking.id, jobId: booking.job_id || null },
    sendEmail,
  });
}

export function getUserApplicationsPayload(db, user) {
  const uid = user.id;
  const apps = db
    .prepare(
      `SELECT j.id AS jobId, j.shareKey, j.title, j.company, j.location, j.mode, j.type,
              j.salary, j.active, j.created AS jobCreated,
              coalesce(r.verification_status='verified', 0) AS employerVerified,
              coalesce(t.status, 'applied') AS status,
              coalesce(t.created, j.created) AS appliedAt,
              coalesce(t.updated, j.created) AS updatedAt
       FROM actions a
       JOIN jobs j ON j.id=a.job
       LEFT JOIN recruiters r ON r.id=j.owner
       LEFT JOIN application_tracking t ON t.uid=a.uid AND t.job=a.job
       WHERE a.uid=? AND a.kind='apply'
       ORDER BY coalesce(t.updated, a.rowid) DESC`,
    )
    .all(uid);

  const eventsByJob = new Map();
  if (apps.length) {
    for (const ev of db
      .prepare(
        `SELECT id, job, from_status, to_status, note, created
         FROM application_events
         WHERE uid=?
         ORDER BY created DESC, id DESC`,
      )
      .all(uid)) {
      if (!eventsByJob.has(ev.job)) eventsByJob.set(ev.job, []);
      eventsByJob.get(ev.job).push(ev);
    }
  }

  const feedbackByJob = new Map();
  if (apps.length) {
    for (const fb of db
      .prepare(
        `SELECT job, rating, strengths, improvements, summary, updated
         FROM application_feedback
         WHERE uid=? AND shared=1`,
      )
      .all(uid)) {
      feedbackByJob.set(fb.job, fb);
    }
  }

  const interviews = hasTable(db, "interview_bookings")
    ? db
        .prepare(
          `SELECT id, job_id AS jobId, company, role, provider, starts, ends, zone, note, link, state, created
           FROM interview_bookings
           WHERE (candidate_uid=? OR lower(email)=lower(?))
             AND state IN ('scheduled', 'demo')
           ORDER BY starts ASC`,
        )
        .all(uid, String(user.email || ""))
    : [];

  const items = apps.map((item) => ({
    ...item,
    employerVerified: Boolean(item.employerVerified),
    statusLabel: STATUS_LABELS[item.status] || item.status,
    events: eventsByJob.get(item.jobId) || [],
    feedback: feedbackByJob.get(item.jobId) || null,
    interviews: interviews.filter(
      (b) =>
        b.jobId === item.jobId ||
        (!b.jobId &&
          String(b.company || "").toLowerCase() ===
            String(item.company || "").toLowerCase() &&
          String(b.role || "").toLowerCase() ===
            String(item.title || "").toLowerCase()),
    ),
  }));

  return { items, interviews };
}

export function getUserNotificationsPayload(db, uid, limit = 50) {
  const items = db
    .prepare(
      `SELECT id, kind, title, body, link, meta, read, created
       FROM notifications
       WHERE uid=?
       ORDER BY created DESC, id DESC
       LIMIT ?`,
    )
    .all(uid, limit)
    .map((n) => ({
      ...n,
      read: Boolean(n.read),
      meta: n.meta
        ? (() => {
            try {
              return JSON.parse(n.meta);
            } catch {
              return null;
            }
          })()
        : null,
    }));
  const unread = Number(
    db
      .prepare("SELECT count(*) n FROM notifications WHERE uid=? AND read=0")
      .get(uid)?.n || 0,
  );
  return { unread, items };
}

export function installHiringPipeline({
  app,
  db,
  auth,
  pro,
  one,
  all,
  run,
  check,
  clean,
  rateLimit,
  sendEmail = null,
}) {
  initHiringPipelineSchema(db);

  const reportLimit = rateLimit({ windowMs: 60000, limit: 15 });
  const writeLimit = rateLimit({ windowMs: 60000, limit: 60 });

  // =========================================================================
  // 1. RECRUITER VERIFICATION SUBMISSION
  // =========================================================================
  app.post("/api/recruiter/verification", auth, writeLimit, (req, res) => {
    const rec = one("SELECT * FROM recruiters WHERE id=?", req.user.id);
    check(rec, "Create your hiring profile before requesting verification.", 400);
    const b = req.body || {};
    const rawDomain = String(b.domain || "").trim().toLowerCase();
    const domain = rawDomain
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0]
      .slice(0, 120);
    check(
      !domain || /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i.test(domain),
      "Enter a valid company website domain (e.g. company.com).",
    );
    const regNo = String(b.regNo || "").trim().slice(0, 80);
    const note = String(b.note || "").trim().slice(0, 600);
    check(
      domain || regNo || note.length >= 10,
      "Provide your company domain, business registration number, or verification details.",
    );
    const now = Date.now();
    run(
      `UPDATE recruiters
       SET verification_status='pending',
           verification_domain=?,
           verification_reg_no=?,
           verification_note=?,
           verification_reason=NULL,
           verification_submitted_at=?
       WHERE id=?`,
      domain || null,
      regNo || null,
      note || null,
      now,
      req.user.id,
    );
    res.json({
      ok: true,
      verification: {
        status: "pending",
        domain: domain || null,
        regNo: regNo || null,
        note: note || null,
        submittedAt: now,
      },
    });
  });

  // =========================================================================
  // 2. JOB ABUSE REPORTING (CANDIDATES / USERS)
  // =========================================================================
  app.post("/api/jobs/:id/report", auth, reportLimit, (req, res) => {
    const jobId = Number(req.params.id);
    check(Number.isSafeInteger(jobId), "Invalid job ID.");
    const job = one("SELECT id, owner, title, company FROM jobs WHERE id=?", jobId);
    check(job, "Job unavailable.", 404);
    check(job.owner !== req.user.id, "You cannot report your own job posting.");
    const reason = String(req.body?.reason || "").trim();
    check(
      Object.hasOwn(JOB_REPORT_REASONS, reason),
      "Choose a valid reason for reporting this job.",
    );
    const details = String(req.body?.details || "").trim().slice(0, 1000);
    check(
      reason !== "other" || details.length >= 8,
      "Please explain the issue (at least 8 characters).",
    );
    const existing = one(
      "SELECT id, status FROM job_reports WHERE job_id=? AND reporter_uid=?",
      jobId,
      req.user.id,
    );
    check(
      !existing,
      "You have already reported this job. Our moderation team is reviewing it.",
      409,
    );
    const inserted = run(
      `INSERT INTO job_reports(job_id, reporter_uid, reason, details, status, created)
       VALUES(?, ?, ?, ?, 'open', ?)`,
      jobId,
      req.user.id,
      reason,
      details,
      Date.now(),
    );
    res.status(201).json({
      ok: true,
      id: Number(inserted.lastInsertRowid),
      reason,
      status: "open",
    });
  });

  // =========================================================================
  // 3. CANDIDATE APPLICATION TRACKER (STATUS, TIMELINE, INTERVIEWS, SHARED FEEDBACK)
  // =========================================================================
  app.get("/api/applications", auth, (req, res) => {
    res.json(getUserApplicationsPayload(db, req.user));
  });

  // =========================================================================
  // 4. RECRUITER APPLICATION STATUS, TIMELINE & CANDIDATE FEEDBACK
  // =========================================================================
  app.get("/api/applications/:job/:uid", auth, pro, (req, res) => {
    const jobId = Number(req.params.job);
    const candidateUid = String(req.params.uid || "");
    check(Number.isSafeInteger(jobId), "Invalid job ID.");
    const job = one("SELECT id, owner, title, company FROM jobs WHERE id=?", jobId);
    check(job && job.owner === req.user.id, "Job not found in your workspace.", 404);
    const applied = one(
      "SELECT 1 FROM actions WHERE uid=? AND job=? AND kind='apply'",
      candidateUid,
      jobId,
    );
    check(applied, "Application not found.", 404);

    const tracking = one(
      "SELECT status, recruiter_note, created, updated FROM application_tracking WHERE uid=? AND job=?",
      candidateUid,
      jobId,
    );
    const events = all(
      "SELECT id, from_status, to_status, note, created FROM application_events WHERE uid=? AND job=? ORDER BY created DESC, id DESC",
      candidateUid,
      jobId,
    );
    const feedback =
      one(
        `SELECT id, rating, strengths, improvements, summary, shared, created, updated
         FROM application_feedback WHERE uid=? AND job=?`,
        candidateUid,
        jobId,
      ) || null;
    const candidate = one("SELECT email FROM users WHERE id=?", candidateUid);
    const interviews = hasTable(db, "interview_bookings")
      ? all(
          `SELECT id, provider, starts, ends, zone, note, link, state
           FROM interview_bookings
           WHERE owner=? AND (job_id=? OR (candidate_uid=? OR lower(email)=lower(?)))
           ORDER BY starts DESC LIMIT 10`,
          req.user.id,
          jobId,
          candidateUid,
          String(candidate?.email || ""),
        )
      : [];

    res.json({
      status: tracking?.status || "applied",
      recruiterNote: tracking?.recruiter_note || "",
      updated: tracking?.updated || null,
      events,
      feedback: feedback
        ? { ...feedback, shared: Boolean(feedback.shared) }
        : null,
      interviews,
    });
  });

  app.post("/api/applications/:job/:uid/status", auth, pro, writeLimit, (req, res) => {
    const jobId = Number(req.params.job);
    const candidateUid = String(req.params.uid || "");
    check(Number.isSafeInteger(jobId), "Invalid job ID.");
    const status = String(req.body?.status || "").trim();
    check(
      APPLICATION_STATUSES.includes(status),
      "Choose a valid application status.",
    );
    const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";
    check(note.length <= 600, "Note must be 600 characters or fewer.");

    const result = updateApplicationStatus(db, {
      recruiterId: req.user.id,
      jobId,
      candidateUid,
      status,
      note,
      syncShortlist: true,
      sendEmail,
    });
    res.json({ ok: true, ...result, label: STATUS_LABELS[result.status] });
  });

  app.post("/api/applications/:job/:uid/feedback", auth, pro, writeLimit, (req, res) => {
    const jobId = Number(req.params.job);
    const candidateUid = String(req.params.uid || "");
    check(Number.isSafeInteger(jobId), "Invalid job ID.");
    const job = one("SELECT id, owner, title, company FROM jobs WHERE id=?", jobId);
    check(job && job.owner === req.user.id, "Job not found in your workspace.", 404);
    const applied = one(
      "SELECT 1 FROM actions WHERE uid=? AND job=? AND kind='apply'",
      candidateUid,
      jobId,
    );
    check(applied, "Application not found.", 404);

    const b = req.body || {};
    const rating =
      b.rating === null || b.rating === "" || b.rating === undefined
        ? null
        : Number(b.rating);
    check(
      rating === null || (Number.isInteger(rating) && rating >= 1 && rating <= 5),
      "Rating must be a whole number between 1 and 5.",
    );
    const strengths = String(b.strengths || "").trim().slice(0, 1000);
    const improvements = String(b.improvements || "").trim().slice(0, 1000);
    const summary = String(b.summary || "").trim().slice(0, 1200);
    const shared = b.shared === true;
    check(
      rating !== null || strengths || improvements || summary,
      "Enter a rating or written feedback before saving.",
    );

    const existing = one(
      "SELECT shared FROM application_feedback WHERE uid=? AND job=?",
      candidateUid,
      jobId,
    );
    const now = Date.now();
    run(
      `INSERT INTO application_feedback(uid, job, recruiter_id, rating, strengths, improvements, summary, shared, created, updated)
       VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(uid, job) DO UPDATE SET
         recruiter_id=excluded.recruiter_id,
         rating=excluded.rating,
         strengths=excluded.strengths,
         improvements=excluded.improvements,
         summary=excluded.summary,
         shared=excluded.shared,
         updated=excluded.updated`,
      candidateUid,
      jobId,
      req.user.id,
      rating,
      strengths,
      improvements,
      summary,
      Number(shared),
      now,
      now,
    );

    if (shared) {
      const verb = existing?.shared ? "updated" : "shared";
      notifyUser(db, {
        uid: candidateUid,
        kind: "application_feedback",
        title: `${job.company} ${verb} feedback on your ${job.title} application`,
        body:
          summary ||
          strengths ||
          `Open your account to view recruiter feedback for ${job.title}.`,
        link: "#account",
        meta: { jobId: job.id, rating },
        sendEmail,
      });
    }

    res.json({
      ok: true,
      feedback: {
        rating,
        strengths,
        improvements,
        summary,
        shared,
        updated: now,
      },
    });
  });

  // =========================================================================
  // 5. USER NOTIFICATIONS INBOX
  // =========================================================================
  app.get("/api/notifications", auth, (req, res) => {
    res.json(getUserNotificationsPayload(db, req.user.id, 50));
  });

  app.post("/api/notifications/read", auth, writeLimit, (req, res) => {
    const b = req.body || {};
    if (b.all === true) {
      run("UPDATE notifications SET read=1 WHERE uid=? AND read=0", req.user.id);
    } else {
      const id = Number(b.id);
      check(Number.isSafeInteger(id), "Specify a notification ID or all: true.");
      run(
        "UPDATE notifications SET read=1 WHERE id=? AND uid=?",
        id,
        req.user.id,
      );
    }
    const unread = Number(
      one(
        "SELECT count(*) n FROM notifications WHERE uid=? AND read=0",
        req.user.id,
      )?.n || 0,
    );
    res.json({ ok: true, unread });
  });
}
