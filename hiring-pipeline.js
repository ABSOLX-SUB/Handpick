import { createHash } from "node:crypto";
import { currencies, money } from "./talent.js";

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

export const OFFER_STATUSES = Object.freeze([
  "pending",
  "accepted",
  "declined",
  "withdrawn",
  "expired",
]);

export const OFFER_STATUS_LABELS = Object.freeze({
  pending: "Offer pending",
  accepted: "Offer accepted",
  declined: "Offer declined",
  withdrawn: "Offer withdrawn",
  expired: "Offer expired",
});

export const PAY_PERIODS = Object.freeze({
  monthly: "per month",
  annual: "per year",
  hourly: "per hour",
});

export const NOTIFICATION_CATEGORIES = Object.freeze({
  status: ["application_status", "new_application"],
  offers: [
    "offer_extended",
    "offer_withdrawn",
    "offer_accepted",
    "offer_declined",
  ],
  interviews: ["interview_scheduled", "interview_canceled"],
  feedback: ["application_feedback"],
});

const KNOWN_NOTIFICATION_KINDS = Object.values(NOTIFICATION_CATEGORIES).flat();

export function effectiveOfferStatus(status, expiresAt, now = Date.now()) {
  if (!status) return null;
  if (status === "pending" && expiresAt && Number(expiresAt) < now) {
    return "expired";
  }
  return status;
}

export function normalizeOfferRow(row, now = Date.now()) {
  if (!row) return null;
  const expiresAt = row.expires_at != null ? Number(row.expires_at) : null;
  const status = effectiveOfferStatus(row.status, expiresAt, now);
  return {
    id: Number(row.id),
    jobId: Number(row.job),
    status,
    statusLabel: OFFER_STATUS_LABELS[status] || status,
    salaryAmount: Number(row.salary_amount),
    currency: row.currency,
    payPeriod: row.pay_period,
    startDate: row.start_date || "",
    expiresAt,
    terms: row.terms || "",
    candidateNote: row.candidate_note || "",
    respondedAt: row.responded_at != null ? Number(row.responded_at) : null,
    created: Number(row.created),
    updated: Number(row.updated),
    expired: status === "expired",
  };
}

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

      CREATE TABLE IF NOT EXISTS application_offers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        job INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        recruiter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK(status IN ('pending','accepted','declined','withdrawn','expired')),
        salary_amount INTEGER NOT NULL CHECK(salary_amount > 0),
        currency TEXT NOT NULL DEFAULT 'USD',
        pay_period TEXT NOT NULL DEFAULT 'monthly' CHECK(pay_period IN ('monthly','annual','hourly')),
        start_date TEXT NOT NULL DEFAULT '',
        expires_at INTEGER,
        terms TEXT NOT NULL DEFAULT '',
        candidate_note TEXT NOT NULL DEFAULT '',
        responded_at INTEGER,
        created INTEGER NOT NULL,
        updated INTEGER NOT NULL,
        UNIQUE(uid, job)
      );
      CREATE INDEX IF NOT EXISTS app_offers_job ON application_offers(job, status);
      CREATE INDEX IF NOT EXISTS app_offers_uid ON application_offers(uid, status);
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
  if (hasTable(db, "application_offers")) {
    db.prepare(
      "DELETE FROM application_offers WHERE uid=? AND job=? AND status != 'accepted'",
    ).run(uid, jobId);
  }
}

function parseOfferExpiry(raw, now = Date.now()) {
  if (raw === null || raw === undefined || raw === "") return null;
  let ms = null;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    ms = Math.trunc(raw);
  } else if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      ms = Date.parse(trimmed + "T23:59:59Z");
    } else if (/^\d+$/.test(trimmed)) {
      ms = Number(trimmed);
    } else {
      ms = Date.parse(trimmed);
    }
  }
  if (!Number.isFinite(ms)) {
    throw Object.assign(Error("Enter a valid offer expiration date."), {
      http: 400,
    });
  }
  if (ms <= now) {
    throw Object.assign(Error("Offer expiration date must be in the future."), {
      http: 400,
    });
  }
  if (ms > now + 180 * 86400000) {
    throw Object.assign(
      Error("Offer expiration date must be within 180 days."),
      { http: 400 },
    );
  }
  return ms;
}

export function extendApplicationOffer(
  db,
  {
    recruiterId,
    jobId,
    candidateUid,
    salaryAmount,
    currency = "USD",
    payPeriod = "monthly",
    startDate = "",
    expiresAt = null,
    terms = "",
    sendEmail = null,
    now = Date.now(),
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
    .prepare("SELECT 1 FROM actions WHERE uid=? AND job=? AND kind='apply'")
    .get(candidateUid, jobId);
  if (!applied) {
    throw Object.assign(Error("Application not found for this job."), {
      http: 404,
    });
  }
  const amount = Math.round(Number(salaryAmount));
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1_000_000_000) {
    throw Object.assign(
      Error("Enter a valid positive compensation amount."),
      { http: 400 },
    );
  }
  const curr = String(currency || "USD").trim().toUpperCase();
  if (!currencies.includes(curr)) {
    throw Object.assign(Error("Choose a supported offer currency."), {
      http: 400,
    });
  }
  const period = String(payPeriod || "monthly").trim().toLowerCase();
  if (!Object.hasOwn(PAY_PERIODS, period)) {
    throw Object.assign(Error("Choose monthly, annual, or hourly pay period."), {
      http: 400,
    });
  }
  const cleanStart = String(startDate || "").trim();
  if (
    cleanStart &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(cleanStart) ||
      Number.isNaN(Date.parse(cleanStart + "T00:00:00Z")))
  ) {
    throw Object.assign(
      Error("Enter a valid proposed start date (YYYY-MM-DD)."),
      { http: 400 },
    );
  }
  const expiresMs = parseOfferExpiry(expiresAt, now);
  const cleanTerms = String(terms || "").trim().slice(0, 2000);

  const existing = db
    .prepare("SELECT * FROM application_offers WHERE uid=? AND job=?")
    .get(candidateUid, jobId);
  if (existing?.status === "accepted") {
    throw Object.assign(
      Error("This offer has already been accepted by the candidate."),
      { http: 409 },
    );
  }

  const currentTracking = db
    .prepare("SELECT status FROM application_tracking WHERE uid=? AND job=?")
    .get(candidateUid, jobId);
  const previousStatus = currentTracking?.status || "applied";
  const nextAppStatus = previousStatus === "hired" ? "hired" : "offer";
  const eventSummary = `${existing ? "Offer revised" : "Offer extended"}: ${money(amount, curr)} ${PAY_PERIODS[period]}${cleanStart ? " · Start " + cleanStart : ""}`;

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      `INSERT INTO application_offers(
         uid, job, recruiter_id, status, salary_amount, currency, pay_period,
         start_date, expires_at, terms, candidate_note, responded_at, created, updated
       ) VALUES(?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, '', NULL, ?, ?)
       ON CONFLICT(uid, job) DO UPDATE SET
         recruiter_id=excluded.recruiter_id,
         status='pending',
         salary_amount=excluded.salary_amount,
         currency=excluded.currency,
         pay_period=excluded.pay_period,
         start_date=excluded.start_date,
         expires_at=excluded.expires_at,
         terms=excluded.terms,
         candidate_note='',
         responded_at=NULL,
         updated=excluded.updated`,
    ).run(
      candidateUid,
      jobId,
      recruiterId,
      amount,
      curr,
      period,
      cleanStart,
      expiresMs,
      cleanTerms,
      now,
      now,
    );

    db.prepare(
      `INSERT INTO application_tracking(uid, job, status, recruiter_note, created, updated)
       VALUES(?, ?, ?, ?, ?, ?)
       ON CONFLICT(uid, job) DO UPDATE SET
         status=excluded.status,
         updated=excluded.updated`,
    ).run(candidateUid, jobId, nextAppStatus, "", now, now);

    db.prepare(
      `INSERT INTO application_events(uid, job, from_status, to_status, note, actor_id, created)
       VALUES(?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      candidateUid,
      jobId,
      previousStatus,
      nextAppStatus,
      eventSummary.slice(0, 600),
      recruiterId,
      now,
    );
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }

  const saved = normalizeOfferRow(
    db
      .prepare("SELECT * FROM application_offers WHERE uid=? AND job=?")
      .get(candidateUid, jobId),
    now,
  );

  notifyUser(db, {
    uid: candidateUid,
    kind: "offer_extended",
    title: `${existing ? "Updated offer" : "Job offer"}: ${job.title} at ${job.company}`,
    body: `${job.company} ${existing ? "updated your offer" : "extended an offer"} for ${job.title} (${money(amount, curr)} ${PAY_PERIODS[period]}${cleanStart ? ", start " + cleanStart : ""}${expiresMs ? ", respond by " + new Date(expiresMs).toISOString().slice(0, 10) : ""}). Open your account to review and respond.`,
    link: "#account",
    meta: {
      jobId: job.id,
      offerId: saved.id,
      salaryAmount: amount,
      currency: curr,
      payPeriod: period,
      startDate: cleanStart,
      expiresAt: expiresMs,
    },
    sendEmail,
  });

  return { offer: saved, applicationStatus: nextAppStatus };
}

export function withdrawApplicationOffer(
  db,
  {
    recruiterId,
    jobId,
    candidateUid,
    reason = "",
    nextStatus = "",
    sendEmail = null,
    now = Date.now(),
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
  const existing = db
    .prepare("SELECT * FROM application_offers WHERE uid=? AND job=?")
    .get(candidateUid, jobId);
  if (!existing) {
    throw Object.assign(Error("No offer exists for this application."), {
      http: 404,
    });
  }
  if (existing.status === "accepted") {
    throw Object.assign(Error("Accepted offers cannot be withdrawn."), {
      http: 409,
    });
  }
  if (existing.status === "withdrawn") {
    throw Object.assign(Error("This offer has already been withdrawn."), {
      http: 409,
    });
  }

  const cleanReason = String(reason || "").trim().slice(0, 500);
  const currentTracking = db
    .prepare("SELECT status FROM application_tracking WHERE uid=? AND job=?")
    .get(candidateUid, jobId);
  const previousStatus = currentTracking?.status || "offer";
  const allowedNext = ["reviewing", "shortlisted", "interview", "offer", "rejected"];
  let targetStatus = previousStatus === "offer" ? "reviewing" : previousStatus;
  if (nextStatus) {
    if (!allowedNext.includes(nextStatus)) {
      throw Object.assign(Error("Choose a valid next application stage."), {
        http: 400,
      });
    }
    targetStatus = nextStatus;
  }

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      "UPDATE application_offers SET status='withdrawn', updated=? WHERE id=?",
    ).run(now, existing.id);

    db.prepare(
      `INSERT INTO application_tracking(uid, job, status, recruiter_note, created, updated)
       VALUES(?, ?, ?, ?, ?, ?)
       ON CONFLICT(uid, job) DO UPDATE SET status=excluded.status, updated=excluded.updated`,
    ).run(candidateUid, jobId, targetStatus, "", now, now);

    db.prepare(
      `INSERT INTO application_events(uid, job, from_status, to_status, note, actor_id, created)
       VALUES(?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      candidateUid,
      jobId,
      previousStatus,
      targetStatus,
      (cleanReason ? `Offer withdrawn: ${cleanReason}` : "Offer withdrawn by employer").slice(0, 600),
      recruiterId,
      now,
    );
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }

  notifyUser(db, {
    uid: candidateUid,
    kind: "offer_withdrawn",
    title: `Offer withdrawn: ${job.title} at ${job.company}`,
    body: `${job.company} withdrew the offer for ${job.title}.${cleanReason ? " Note: " + cleanReason : ""}`,
    link: "#account",
    meta: { jobId: job.id, offerId: existing.id },
    sendEmail,
  });

  const updated = normalizeOfferRow(
    db.prepare("SELECT * FROM application_offers WHERE id=?").get(existing.id),
    now,
  );
  return { offer: updated, applicationStatus: targetStatus };
}

export function respondToApplicationOffer(
  db,
  { candidateUid, jobId, decision, note = "", sendEmail = null, now = Date.now() },
) {
  const cleanDecision = String(decision || "").trim().toLowerCase();
  if (!["accepted", "declined"].includes(cleanDecision)) {
    throw Object.assign(Error("Choose accepted or declined."), { http: 400 });
  }
  const existing = db
    .prepare("SELECT * FROM application_offers WHERE uid=? AND job=?")
    .get(candidateUid, jobId);
  if (!existing) {
    throw Object.assign(Error("No offer found for this application."), {
      http: 404,
    });
  }
  if (existing.status !== "pending") {
    throw Object.assign(
      Error(
        `This offer is already ${OFFER_STATUS_LABELS[existing.status]?.toLowerCase() || existing.status}.`,
      ),
      { http: 409 },
    );
  }
  if (existing.expires_at && Number(existing.expires_at) < now) {
    db.prepare(
      "UPDATE application_offers SET status='expired', updated=? WHERE id=?",
    ).run(now, existing.id);
    throw Object.assign(
      Error(
        "This offer has expired. Contact the employer if you would like to request a renewed offer.",
      ),
      { http: 409 },
    );
  }

  const job = db
    .prepare("SELECT id, owner, title, company FROM jobs WHERE id=?")
    .get(jobId);
  const candidate = db
    .prepare("SELECT name FROM users WHERE id=?")
    .get(candidateUid);
  const candidateName = candidate?.name || "A candidate";
  const cleanNote = String(note || "").trim().slice(0, 600);
  const currentTracking = db
    .prepare("SELECT status FROM application_tracking WHERE uid=? AND job=?")
    .get(candidateUid, jobId);
  const previousStatus = currentTracking?.status || "offer";
  const nextAppStatus =
    cleanDecision === "accepted" ? "hired" : previousStatus;

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      `UPDATE application_offers
       SET status=?, candidate_note=?, responded_at=?, updated=?
       WHERE id=?`,
    ).run(cleanDecision, cleanNote, now, now, existing.id);

    if (cleanDecision === "accepted") {
      db.prepare(
        `INSERT INTO application_tracking(uid, job, status, recruiter_note, created, updated)
         VALUES(?, ?, 'hired', '', ?, ?)
         ON CONFLICT(uid, job) DO UPDATE SET status='hired', updated=excluded.updated`,
      ).run(candidateUid, jobId, now, now);
    }

    db.prepare(
      `INSERT INTO application_events(uid, job, from_status, to_status, note, actor_id, created)
       VALUES(?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      candidateUid,
      jobId,
      previousStatus,
      nextAppStatus,
      (cleanDecision === "accepted"
        ? cleanNote
          ? `Candidate accepted offer: ${cleanNote}`
          : "Candidate accepted offer"
        : cleanNote
          ? `Candidate declined offer: ${cleanNote}`
          : "Candidate declined offer"
      ).slice(0, 600),
      candidateUid,
      now,
    );
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }

  if (job?.owner) {
    notifyUser(db, {
      uid: job.owner,
      kind: cleanDecision === "accepted" ? "offer_accepted" : "offer_declined",
      title: `Offer ${cleanDecision}: ${candidateName} for ${job.title}`,
      body: `${candidateName} ${cleanDecision} your offer for ${job.title} (${money(existing.salary_amount, existing.currency)} ${PAY_PERIODS[existing.pay_period] || existing.pay_period}).${cleanNote ? " Note: " + cleanNote : ""}`,
      link: `#company?tab=applicants&job=${job.id}`,
      meta: {
        jobId: job.id,
        candidateUid,
        offerId: existing.id,
        decision: cleanDecision,
      },
      sendEmail,
    });
  }

  const saved = normalizeOfferRow(
    db.prepare("SELECT * FROM application_offers WHERE id=?").get(existing.id),
    now,
  );
  return { offer: saved, applicationStatus: nextAppStatus };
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

  const offerByJob = new Map();
  if (apps.length && hasTable(db, "application_offers")) {
    const now = Date.now();
    for (const row of db
      .prepare("SELECT * FROM application_offers WHERE uid=?")
      .all(uid)) {
      offerByJob.set(Number(row.job), normalizeOfferRow(row, now));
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
    offer: offerByJob.get(item.jobId) || null,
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

  const activeOffers = items
    .filter((item) => item.offer && item.offer.status === "pending")
    .map((item) => ({
      jobId: item.jobId,
      title: item.title,
      company: item.company,
      employerVerified: item.employerVerified,
      offer: item.offer,
    }));

  return { items, interviews, activeOffers };
}

export function getUserNotificationsPayload(db, uid, opts = 50) {
  const cfg =
    typeof opts === "number" ? { limit: opts } : opts && typeof opts === "object" ? opts : {};
  const limit = Math.min(50, Math.max(1, parseInt(cfg.limit, 10) || 20));
  const offset = Math.max(0, parseInt(cfg.offset, 10) || 0);
  const status = ["all", "unread", "read"].includes(cfg.status)
    ? cfg.status
    : "all";
  const category = [
    "all",
    "status",
    "offers",
    "interviews",
    "feedback",
    "account",
  ].includes(cfg.category)
    ? cfg.category
    : "all";
  const q = String(cfg.q || "").trim().toLowerCase().slice(0, 100);

  const counts = {
    all: 0,
    unread: 0,
    status: 0,
    offers: 0,
    interviews: 0,
    feedback: 0,
    account: 0,
  };
  for (const row of db
    .prepare(
      "SELECT kind, read, count(*) n FROM notifications WHERE uid=? GROUP BY kind, read",
    )
    .all(uid)) {
    const n = Number(row.n || 0);
    counts.all += n;
    if (!row.read) counts.unread += n;
    let bucket = "account";
    for (const [cat, kinds] of Object.entries(NOTIFICATION_CATEGORIES)) {
      if (kinds.includes(row.kind)) {
        bucket = cat;
        break;
      }
    }
    counts[bucket] += n;
  }

  const where = ["uid=?"];
  const args = [uid];
  if (status === "unread") where.push("read=0");
  else if (status === "read") where.push("read=1");

  if (category !== "all") {
    if (category === "account") {
      where.push(
        `kind NOT IN (${KNOWN_NOTIFICATION_KINDS.map(() => "?").join(",")})`,
      );
      args.push(...KNOWN_NOTIFICATION_KINDS);
    } else {
      const kinds = NOTIFICATION_CATEGORIES[category];
      where.push(`kind IN (${kinds.map(() => "?").join(",")})`);
      args.push(...kinds);
    }
  }
  if (q) {
    where.push("(instr(lower(title),?)>0 OR instr(lower(body),?)>0)");
    args.push(q, q);
  }

  const whereSql = "WHERE " + where.join(" AND ");
  const total = Number(
    db
      .prepare(`SELECT count(*) n FROM notifications ${whereSql}`)
      .get(...args)?.n || 0,
  );
  const items = db
    .prepare(
      `SELECT id, kind, title, body, link, meta, read, created
       FROM notifications
       ${whereSql}
       ORDER BY created DESC, id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...args, limit, offset)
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

  return {
    total,
    totalAll: counts.all,
    unread: counts.unread,
    limit,
    offset,
    counts,
    items,
  };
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

    const offerRow = hasTable(db, "application_offers")
      ? one(
          "SELECT * FROM application_offers WHERE uid=? AND job=?",
          candidateUid,
          jobId,
        )
      : null;

    res.json({
      status: tracking?.status || "applied",
      recruiterNote: tracking?.recruiter_note || "",
      updated: tracking?.updated || null,
      events,
      feedback: feedback
        ? { ...feedback, shared: Boolean(feedback.shared) }
        : null,
      offer: normalizeOfferRow(offerRow),
      interviews,
    });
  });

  app.post("/api/applications/:job/:uid/offer", auth, pro, writeLimit, (req, res) => {
    const jobId = Number(req.params.job);
    const candidateUid = String(req.params.uid || "");
    check(Number.isSafeInteger(jobId), "Invalid job ID.");
    const b = req.body || {};
    const result = extendApplicationOffer(db, {
      recruiterId: req.user.id,
      jobId,
      candidateUid,
      salaryAmount: b.salaryAmount,
      currency: b.currency,
      payPeriod: b.payPeriod,
      startDate: b.startDate,
      expiresAt: b.expiresAt,
      terms: b.terms,
      sendEmail,
    });
    res.json({ ok: true, ...result });
  });

  app.post(
    "/api/applications/:job/:uid/offer/withdraw",
    auth,
    pro,
    writeLimit,
    (req, res) => {
      const jobId = Number(req.params.job);
      const candidateUid = String(req.params.uid || "");
      check(Number.isSafeInteger(jobId), "Invalid job ID.");
      const b = req.body || {};
      const result = withdrawApplicationOffer(db, {
        recruiterId: req.user.id,
        jobId,
        candidateUid,
        reason: b.reason,
        nextStatus: b.nextStatus,
        sendEmail,
      });
      res.json({ ok: true, ...result });
    },
  );

  app.post("/api/applications/:job/offer/respond", auth, writeLimit, (req, res) => {
    const jobId = Number(req.params.job);
    check(Number.isSafeInteger(jobId), "Invalid job ID.");
    const b = req.body || {};
    const result = respondToApplicationOffer(db, {
      candidateUid: req.user.id,
      jobId,
      decision: b.decision,
      note: b.note,
      sendEmail,
    });
    res.json({ ok: true, ...result });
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
  // 5. USER NOTIFICATIONS INBOX & HISTORY
  // =========================================================================
  app.get("/api/notifications", auth, (req, res) => {
    res.json(
      getUserNotificationsPayload(db, req.user.id, {
        limit: req.query.limit ?? 20,
        offset: req.query.offset ?? 0,
        status: String(req.query.status || "all"),
        category: String(req.query.category || "all"),
        q: String(req.query.q || ""),
      }),
    );
  });

  app.post("/api/notifications/read", auth, writeLimit, (req, res) => {
    const b = req.body || {};
    if (b.all === true) {
      run("UPDATE notifications SET read=1 WHERE uid=? AND read=0", req.user.id);
    } else {
      const id = Number(b.id);
      check(Number.isSafeInteger(id), "Specify a notification ID or all: true.");
      const nextRead = b.read === false ? 0 : 1;
      run(
        "UPDATE notifications SET read=? WHERE id=? AND uid=?",
        nextRead,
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
