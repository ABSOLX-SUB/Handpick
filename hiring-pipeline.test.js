import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { chromium } from "playwright";
import {
  recruiterPlans,
  plansSetting,
  seekerPlans,
  seekerPlansSetting,
} from "./recruiter-plans.js";
import {
  setupAlerts,
  updateAlertPreferences,
  alertSettings,
  digestJobs,
} from "./job-alerts.js";
import { setupOffers } from "./job-offers.js";
import {
  initHiringPipelineSchema,
  recordApplicationCreated,
  updateApplicationStatus,
  syncShortlistToApplications,
  linkScheduledInterviewToPipeline,
  extendApplicationOffer,
  withdrawApplicationOffer,
  respondToApplicationOffer,
  effectiveOfferStatus,
  notifyUser,
  getUserNotificationsPayload,
} from "./hiring-pipeline.js";

test("Dual-platform plan validators enforce bounds for both Recruiter and Job Seeker plans", () => {
  const defaultSeeker = seekerPlans("");
  assert.equal(defaultSeeker.length, 2);
  assert.equal(defaultSeeker[0].id, "resume_pack");
  assert.equal(defaultSeeker[0].priceUSD, 2);
  assert.equal(defaultSeeker[1].id, "career_plus");
  assert.equal(defaultSeeker[1].active, false);

  const saved = seekerPlansSetting([
    {
      id: "resume_pack",
      name: "Resume Bundle",
      priceUSD: 4,
      freeOverride: true,
      description: "Clean PDF & DOCX",
    },
    {
      id: "career_plus",
      name: "Career Pro",
      priceUSD: 12,
      active: true,
      description: "Unlimited resumes",
    },
  ]);
  const parsed = seekerPlans(saved);
  assert.equal(parsed[0].priceUSD, 4);
  assert.equal(parsed[0].freeOverride, true);
  assert.equal(parsed[1].active, true);
  assert.equal(parsed[1].priceUSD, 12);

  assert.throws(() =>
    seekerPlansSetting([{ id: "resume_pack", priceUSD: 0 }]),
  );
  assert.throws(() =>
    seekerPlansSetting([{ id: "resume_pack", priceUSD: 999 }]),
  );

  const recSaved = plansSetting([
    { monthlyUSD: 110, jobs: 4, description: "For small teams" },
    { monthlyUSD: 260, jobs: 12 },
    { monthlyUSD: 520, jobs: null },
  ]);
  const recParsed = recruiterPlans(recSaved);
  assert.equal(recParsed[0].monthlyUSD, 110);
  assert.equal(recParsed[0].description, "For small teams");
  assert.equal(recParsed[2].jobs, null);
});

test("Granular job alert preferences filter digest matches by mode, location, and keywords", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const now = Date.parse("2026-12-22T15:00:00Z");
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,role TEXT,skills TEXT,location TEXT);
    CREATE TABLE jobs(id INTEGER PRIMARY KEY,title TEXT,company TEXT,location TEXT,mode TEXT,owner TEXT,country TEXT,skills TEXT,created INTEGER,shareKey TEXT,active INTEGER);
    CREATE TABLE actions(uid TEXT,job INTEGER,kind TEXT);
    CREATE VIRTUAL TABLE openings USING fts5(title,company,mode,location,skills,type);
    CREATE TRIGGER add_job AFTER INSERT ON jobs BEGIN INSERT INTO openings(rowid,title,company,mode,location,skills) VALUES(new.id,new.title,new.company,new.mode,new.location,new.skills); END;
  `);
  setupOffers(db);
  setupAlerts(db);
  const user = {
    id: "cand1",
    role: "Backend Engineer",
    skills: "Node.js, SQL",
    location: "Colombo, Sri Lanka",
  };
  db.prepare("INSERT INTO users VALUES(?,?,?,?,?)").run(
    user.id,
    "cand1@example.com",
    user.role,
    user.skills,
    user.location,
  );
  const addJob = (id, title, location, mode, skills) =>
    db
      .prepare(
        "INSERT INTO jobs VALUES(?,?,?,?,?,'rec1','lk',?,?,?,1)",
      )
      .run(
        id,
        title,
        "Acme",
        location,
        mode,
        skills,
        now - 3600000,
        String(id).padStart(24, "a"),
      );
  addJob(1, "Backend Engineer", "Colombo, Sri Lanka", "On-site", "Node.js, SQL");
  addJob(2, "Backend Engineer", "Remote", "Remote", "Node.js, Rust");
  addJob(3, "Platform Engineer", "Colombo, Sri Lanka", "Hybrid", "Rust, Go");

  updateAlertPreferences(db, user.id, {
    enabled: true,
    frequency: "weekly",
    keywords: "Rust",
    locations: "Colombo",
    modes: ["Remote", "Hybrid"],
  });
  const prefs = alertSettings(db, user.id);
  assert.equal(prefs.enabled, true);
  assert.equal(prefs.frequency, "weekly");
  assert.equal(prefs.keywords, "Rust");
  assert.deepEqual(prefs.modes, ["Remote", "Hybrid"]);

  const matched = digestJobs(db, user, now).map((j) => j.id);
  assert.ok(!matched.includes(1), "On-site job must be excluded by mode filter");
  assert.ok(matched.includes(2), "Remote Rust job should match");
  assert.ok(matched.includes(3), "Hybrid Colombo Rust job should match");
});

test("Hiring pipeline schema syncs application status, shortlist, interviews, and notifications cleanly", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,name TEXT,suspended INTEGER DEFAULT 0);
    CREATE TABLE recruiters(id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,name TEXT,company TEXT,title TEXT,location TEXT);
    CREATE TABLE jobs(id INTEGER PRIMARY KEY,owner TEXT REFERENCES users(id) ON DELETE CASCADE,title TEXT,company TEXT,active INTEGER DEFAULT 1,created INTEGER);
    CREATE TABLE actions(uid TEXT REFERENCES users(id) ON DELETE CASCADE,job INTEGER REFERENCES jobs(id) ON DELETE CASCADE,kind TEXT,PRIMARY KEY(uid,job,kind));
    CREATE TABLE shortlist(sender TEXT REFERENCES users(id) ON DELETE CASCADE,target TEXT REFERENCES users(id) ON DELETE CASCADE,created INTEGER,PRIMARY KEY(sender,target));
    CREATE TABLE interview_bookings(id TEXT PRIMARY KEY,owner TEXT,preview TEXT,company TEXT,role TEXT,name TEXT,email TEXT,provider TEXT,starts INTEGER,ends INTEGER,zone TEXT,note TEXT,organizer TEXT,zoom_host TEXT,zoom_id TEXT,link TEXT,state TEXT,created INTEGER,job_id INTEGER,candidate_uid TEXT);
  `);
  initHiringPipelineSchema(db);
  const now = Date.now();
  db.prepare("INSERT INTO users VALUES('rec','rec@acme.lk','Jordan',0)").run();
  db.prepare("INSERT INTO users VALUES('cand','cand@example.com','Alex',0)").run();
  db.prepare("INSERT INTO recruiters(id,name,company,title,location) VALUES('rec','Jordan','Acme Studio','CTO','Colombo')").run();
  db.prepare("INSERT INTO jobs VALUES(10,'rec','Staff Engineer','Acme Studio',1,?)").run(now);
  db.prepare("INSERT INTO actions VALUES('cand',10,'apply')").run();

  recordApplicationCreated(db, "cand", 10);
  assert.equal(
    db.prepare("SELECT status FROM application_tracking WHERE uid='cand' AND job=10").get().status,
    "applied",
  );
  assert.equal(
    db.prepare("SELECT count(*) n FROM notifications WHERE uid='rec' AND kind='new_application'").get().n,
    1,
  );

  // Shortlisting auto-promotes application & notifies candidate
  db.prepare("INSERT OR IGNORE INTO shortlist VALUES('rec','cand',?)").run(now);
  syncShortlistToApplications(db, { recruiterId: "rec", candidateUid: "cand", jobId: 10 });
  assert.equal(
    db.prepare("SELECT status FROM application_tracking WHERE uid='cand' AND job=10").get().status,
    "shortlisted",
  );
  assert.equal(
    db.prepare("SELECT count(*) n FROM notifications WHERE uid='cand' AND kind='application_status'").get().n,
    1,
  );

  // Booking interview auto-advances application to 'interview' & notifies candidate
  const booking = {
    id: "bk1",
    company: "Acme Studio",
    role: "Staff Engineer",
    email: "cand@example.com",
    provider: "meet",
    starts: now + 86400000,
    ends: now + 86400000 + 1800000,
    zone: "Asia/Colombo",
    note: "System design round",
    link: "https://meet.google.com/abc-defg-hij",
  };
  db.prepare(
    "INSERT INTO interview_bookings(id,owner,company,role,name,email,provider,starts,ends,zone,note,link,state,created) VALUES('bk1','rec','Acme Studio','Staff Engineer','Alex','cand@example.com','meet',?,?, 'Asia/Colombo','System design round',?,'scheduled',?)",
  ).run(booking.starts, booking.ends, booking.link, now);
  linkScheduledInterviewToPipeline(db, { booking, recruiterId: "rec", jobId: 10, candidateUid: "cand" });

  assert.equal(
    db.prepare("SELECT status FROM application_tracking WHERE uid='cand' AND job=10").get().status,
    "interview",
  );
  assert.equal(
    db.prepare("SELECT candidate_uid FROM interview_bookings WHERE id='bk1'").get().candidate_uid,
    "cand",
  );
  assert.equal(
    db.prepare("SELECT count(*) n FROM notifications WHERE uid='cand' AND kind='interview_scheduled'").get().n,
    1,
  );

  // Updating status to 'offer' appends timeline & sends notification
  updateApplicationStatus(db, {
    recruiterId: "rec",
    jobId: 10,
    candidateUid: "cand",
    status: "offer",
    note: "Formal offer packet sent",
  });
  const events = db
    .prepare("SELECT to_status FROM application_events WHERE uid='cand' AND job=10 ORDER BY id ASC")
    .all()
    .map((e) => e.to_status);
  assert.deepEqual(events, ["applied", "shortlisted", "interview", "offer"]);
});

test("Offer stage lifecycle enforces validation, expiry, withdrawal, accept->hired sync, and lock after acceptance", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,name TEXT,suspended INTEGER DEFAULT 0);
    CREATE TABLE recruiters(id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,name TEXT,company TEXT,title TEXT,location TEXT);
    CREATE TABLE jobs(id INTEGER PRIMARY KEY,owner TEXT REFERENCES users(id) ON DELETE CASCADE,title TEXT,company TEXT,active INTEGER DEFAULT 1,created INTEGER);
    CREATE TABLE actions(uid TEXT REFERENCES users(id) ON DELETE CASCADE,job INTEGER REFERENCES jobs(id) ON DELETE CASCADE,kind TEXT,PRIMARY KEY(uid,job,kind));
    CREATE TABLE shortlist(sender TEXT REFERENCES users(id) ON DELETE CASCADE,target TEXT REFERENCES users(id) ON DELETE CASCADE,created INTEGER,PRIMARY KEY(sender,target));
  `);
  initHiringPipelineSchema(db);
  const now = Date.parse("2027-01-10T10:00:00Z");
  db.prepare("INSERT INTO users VALUES('rec','rec@acme.lk','Jordan',0)").run();
  db.prepare("INSERT INTO users VALUES('other','other@acme.lk','Sam',0)").run();
  db.prepare("INSERT INTO users VALUES('cand','cand@example.com','Alex',0)").run();
  db.prepare("INSERT INTO recruiters(id,name,company,title,location) VALUES('rec','Jordan','Acme Studio','CTO','Colombo')").run();
  db.prepare("INSERT INTO jobs VALUES(20,'rec','Staff Engineer','Acme Studio',1,?)").run(now - 10000);
  db.prepare("INSERT INTO actions VALUES('cand',20,'apply')").run();
  recordApplicationCreated(db, "cand", 20);

  // Validation guards
  assert.throws(
    () =>
      extendApplicationOffer(db, {
        recruiterId: "other",
        jobId: 20,
        candidateUid: "cand",
        salaryAmount: 500000,
        currency: "LKR",
        now,
      }),
    (e) => e.http === 404,
  );
  assert.throws(
    () =>
      extendApplicationOffer(db, {
        recruiterId: "rec",
        jobId: 20,
        candidateUid: "cand",
        salaryAmount: 0,
        currency: "LKR",
        now,
      }),
    (e) => e.http === 400,
  );
  assert.throws(
    () =>
      extendApplicationOffer(db, {
        recruiterId: "rec",
        jobId: 20,
        candidateUid: "cand",
        salaryAmount: 500000,
        currency: "ZZZ",
        now,
      }),
    (e) => e.http === 400,
  );
  assert.throws(
    () =>
      extendApplicationOffer(db, {
        recruiterId: "rec",
        jobId: 20,
        candidateUid: "cand",
        salaryAmount: 500000,
        currency: "LKR",
        expiresAt: now - 1000,
        now,
      }),
    (e) => e.http === 400,
  );

  // 1. Extend offer -> pending, auto-advances application to 'offer', notifies candidate
  const extended = extendApplicationOffer(db, {
    recruiterId: "rec",
    jobId: 20,
    candidateUid: "cand",
    salaryAmount: 650000,
    currency: "LKR",
    payPeriod: "monthly",
    startDate: "2027-02-01",
    expiresAt: now + 7 * 86400000,
    terms: "Hybrid 2 days/week, health cover included.",
    now,
  });
  assert.equal(extended.offer.status, "pending");
  assert.equal(extended.applicationStatus, "offer");
  assert.equal(
    db.prepare("SELECT status FROM application_tracking WHERE uid='cand' AND job=20").get().status,
    "offer",
  );
  assert.equal(
    db.prepare("SELECT count(*) n FROM notifications WHERE uid='cand' AND kind='offer_extended'").get().n,
    1,
  );

  // 2. Withdraw offer -> status withdrawn, application moved to reviewing, double-withdraw blocked (409)
  const withdrawn = withdrawApplicationOffer(db, {
    recruiterId: "rec",
    jobId: 20,
    candidateUid: "cand",
    reason: "Updating compensation band",
    nextStatus: "reviewing",
    now: now + 1000,
  });
  assert.equal(withdrawn.offer.status, "withdrawn");
  assert.equal(withdrawn.applicationStatus, "reviewing");
  assert.throws(
    () =>
      withdrawApplicationOffer(db, {
        recruiterId: "rec",
        jobId: 20,
        candidateUid: "cand",
        now: now + 2000,
      }),
    (e) => e.http === 409,
  );

  // 3. Re-extend with short expiry -> expired check enforces 409 on late response
  extendApplicationOffer(db, {
    recruiterId: "rec",
    jobId: 20,
    candidateUid: "cand",
    salaryAmount: 680000,
    currency: "LKR",
    expiresAt: now + 60_000,
    now: now + 3000,
  });
  assert.equal(effectiveOfferStatus("pending", now + 60_000, now + 120_000), "expired");
  assert.throws(
    () =>
      respondToApplicationOffer(db, {
        candidateUid: "cand",
        jobId: 20,
        decision: "accepted",
        now: now + 120_000,
      }),
    (e) => e.http === 409,
  );
  assert.equal(
    db.prepare("SELECT status FROM application_offers WHERE uid='cand' AND job=20").get().status,
    "expired",
  );

  // 4. Re-extend -> candidate declines -> recruiter notified, double-response blocked (409)
  extendApplicationOffer(db, {
    recruiterId: "rec",
    jobId: 20,
    candidateUid: "cand",
    salaryAmount: 700000,
    currency: "LKR",
    expiresAt: now + 10 * 86400000,
    now: now + 200_000,
  });
  const declined = respondToApplicationOffer(db, {
    candidateUid: "cand",
    jobId: 20,
    decision: "declined",
    note: "Looking for 750k monthly",
    now: now + 210_000,
  });
  assert.equal(declined.offer.status, "declined");
  assert.equal(declined.offer.candidateNote, "Looking for 750k monthly");
  assert.equal(
    db.prepare("SELECT count(*) n FROM notifications WHERE uid='rec' AND kind='offer_declined'").get().n,
    1,
  );
  assert.throws(
    () =>
      respondToApplicationOffer(db, {
        candidateUid: "cand",
        jobId: 20,
        decision: "accepted",
        now: now + 220_000,
      }),
    (e) => e.http === 409,
  );

  // 5. Recruiter revises offer to 750k -> candidate accepts -> auto-hired & locked against mutation
  extendApplicationOffer(db, {
    recruiterId: "rec",
    jobId: 20,
    candidateUid: "cand",
    salaryAmount: 750000,
    currency: "LKR",
    startDate: "2027-02-15",
    expiresAt: now + 14 * 86400000,
    now: now + 300_000,
  });
  const accepted = respondToApplicationOffer(db, {
    candidateUid: "cand",
    jobId: 20,
    decision: "accepted",
    note: "Thrilled to join Acme Studio!",
    now: now + 310_000,
  });
  assert.equal(accepted.offer.status, "accepted");
  assert.equal(accepted.applicationStatus, "hired");
  assert.equal(
    db.prepare("SELECT status FROM application_tracking WHERE uid='cand' AND job=20").get().status,
    "hired",
  );
  assert.equal(
    db.prepare("SELECT count(*) n FROM notifications WHERE uid='rec' AND kind='offer_accepted'").get().n,
    1,
  );
  assert.throws(
    () =>
      extendApplicationOffer(db, {
        recruiterId: "rec",
        jobId: 20,
        candidateUid: "cand",
        salaryAmount: 500000,
        currency: "LKR",
        now: now + 320_000,
      }),
    (e) => e.http === 409,
  );
  assert.throws(
    () =>
      withdrawApplicationOffer(db, {
        recruiterId: "rec",
        jobId: 20,
        candidateUid: "cand",
        now: now + 320_000,
      }),
    (e) => e.http === 409,
  );
});

test("Notification history supports category counts, read/unread filters, search, and server pagination", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,name TEXT,suspended INTEGER DEFAULT 0);
  `);
  initHiringPipelineSchema(db);
  db.prepare("INSERT INTO users VALUES('u1','u1@example.com','Alex',0)").run();

  const kinds = [
    ["offer_extended", "Offer from Acme"],
    ["interview_scheduled", "Interview with Beta"],
    ["application_status", "Shortlisted at Gamma"],
    ["application_feedback", "Feedback from Delta"],
    ["verification_approved", "Account verified"],
  ];
  for (let i = 0; i < 25; i++) {
    const [kind, prefix] = kinds[i % kinds.length];
    const id = notifyUser(db, {
      uid: "u1",
      kind,
      title: `${prefix} #${i + 1}`,
      body: `Detailed history event ${i + 1} for ${kind}`,
    });
    if (i % 2 === 0) {
      db.prepare("UPDATE notifications SET read=1 WHERE id=?").run(id);
    }
  }

  const page1 = getUserNotificationsPayload(db, "u1", { limit: 10, offset: 0 });
  const page2 = getUserNotificationsPayload(db, "u1", { limit: 10, offset: 10 });
  const page3 = getUserNotificationsPayload(db, "u1", { limit: 10, offset: 20 });
  assert.equal(page1.totalAll, 25);
  assert.equal(page1.total, 25);
  assert.equal(page1.unread, 12);
  assert.equal(page1.items.length, 10);
  assert.equal(page2.items.length, 10);
  assert.equal(page3.items.length, 5);
  assert.equal(page1.counts.offers, 5);
  assert.equal(page1.counts.interviews, 5);
  assert.equal(page1.counts.status, 5);
  assert.equal(page1.counts.feedback, 5);
  assert.equal(page1.counts.account, 5);
  const allIds = new Set([
    ...page1.items.map((x) => x.id),
    ...page2.items.map((x) => x.id),
    ...page3.items.map((x) => x.id),
  ]);
  assert.equal(allIds.size, 25);

  const offersOnly = getUserNotificationsPayload(db, "u1", {
    category: "offers",
    limit: 10,
  });
  assert.equal(offersOnly.total, 5);
  assert.ok(offersOnly.items.every((x) => x.kind === "offer_extended"));

  const unreadOnly = getUserNotificationsPayload(db, "u1", {
    status: "unread",
    limit: 50,
  });
  assert.equal(unreadOnly.total, 12);
  assert.ok(unreadOnly.items.every((x) => !x.read));

  const searched = getUserNotificationsPayload(db, "u1", {
    q: "Gamma",
    limit: 10,
  });
  assert.equal(searched.total, 5);
  assert.ok(searched.items.every((x) => x.title.includes("Gamma")));
});

test("End-to-end hiring pipeline across Admin, Recruiter, and Candidate (API + Playwright browser)", async (t) => {
  const port = 4197;
  const base = "http://127.0.0.1:" + port;
  const child = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: String(port),
      BASE_URL: base,
      DEMO: "true",
      ADMIN_EMAILS: "jordan@example.com",
      OPENAI_API_KEY: "",
      IMPORT_JOBS: "false",
      AUTO_BACKUP: "false",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => child.kill());

  let ready = false;
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(base + "/healthz");
      if (r.ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  assert.ok(ready, "Test server failed to start");

  const executablePath = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find(existsSync);
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
  });
  t.after(() => browser.close());

  const shotDir = process.env.SHOTS || "";
  if (shotDir) mkdirSync(shotDir, { recursive: true });
  const shot = async (page, name) => {
    if (!shotDir) return;
    await page.screenshot({ path: `${shotDir}/${name}.png`, fullPage: true });
  };

  const errors = [];
  const watch = (page, label) => {
    page.on("pageerror", (e) => errors.push(`${label} pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(`${label} console: ${m.text()}`);
    });
  };

  // Context 1: Admin + Recruiter (Jordan Lee — demo recruiter & admin owner)
  const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const adminPage = await adminCtx.newPage();
  watch(adminPage, "admin");

  // Context 2: Candidate (Alex Morgan — demo job seeker)
  const seekerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const seekerPage = await seekerCtx.newPage();
  watch(seekerPage, "seeker");

  // -------------------------------------------------------------------------
  // 1. ADMIN UPDATES SUBSCRIPTION PLANS FOR BOTH PLATFORMS
  // -------------------------------------------------------------------------
  await adminPage.goto(base + "/admin/", { waitUntil: "networkidle" });
  await adminPage.getByRole("button", { name: /Local demo admin sign-in/i }).click();
  await adminPage.getByRole("heading", { name: "Overview" }).waitFor({ timeout: 10000 });

  await adminPage.getByRole("button", { name: "Pricing", exact: true }).first().click();
  await adminPage.getByRole("heading", { name: /Recruiter plans/i }).waitFor();

  // Update Talent Starter price to $115
  const starterGroup = adminPage.getByRole("group", { name: "Starter" });
  await starterGroup.getByLabel("Price per month (USD)").fill("115");
  await adminPage.getByRole("button", { name: "Save prices" }).click();
  await adminPage.getByText("Prices updated.").waitFor();

  // Update Candidate Resume Pack price to $4 and enable Job Seeker Pro
  const resumeInput = adminPage.locator("#seeker-resume_pack-price");
  await resumeInput.fill("4");
  await adminPage.getByLabel(/Enable Job Seeker Pro subscription/i).check();
  await adminPage.getByRole("button", { name: /Save candidate plans/i }).click();
  await adminPage.getByText("Job Seeker plans updated live").waitFor();
  await shot(adminPage, "admin-pricing-dual");

  // Verify /api/me reflects both platform plan updates immediately
  const mePlans = await (await adminPage.request.get(base + "/api/me")).json();
  assert.equal(mePlans.plans[0].monthlyUSD, 115);
  assert.equal(mePlans.pdfPriceUSD, 4);
  assert.equal(mePlans.seekerPlans.find((p) => p.id === "career_plus").active, true);

  // -------------------------------------------------------------------------
  // 2. RECRUITER SETS UP COMPANY, SUBMITS VERIFICATION & POSTS 2 JOBS
  // -------------------------------------------------------------------------
  await adminPage.request.post(base + "/api/recruiter", {
    data: {
      name: "Jordan Lee",
      company: "Acme Studio",
      title: "VP Engineering",
      location: "Colombo, Sri Lanka",
    },
  });
  await adminPage.request.post(base + "/api/trial", { data: {} });

  const talentPage = await adminCtx.newPage();
  watch(talentPage, "talent");
  await talentPage.goto(base + "/talent/#company", { waitUntil: "networkidle" });
  await talentPage.getByRole("button", { name: /Request verification/i }).click();
  await talentPage.getByLabel(/Company website domain/i).fill("acmestudio.lk");
  await talentPage.getByLabel(/Business registration number/i).fill("PV 00881234");
  await talentPage
    .getByLabel(/Verification notes/i)
    .fill("Registered Sri Lanka technology company.");
  await talentPage.getByRole("button", { name: /Submit for verification/i }).click();
  await talentPage.getByText("Verification under review").waitFor();

  // Create two direct jobs: one legitimate (to apply), one suspicious (to report)
  const legitRes = await adminPage.request.post(base + "/api/jobs", {
    data: {
      title: "Senior Platform Engineer",
      company: "Acme Studio",
      location: "Colombo, Sri Lanka",
      mode: "Hybrid",
      type: "Full-time",
      salary: "LKR 650,000 / mo",
      skills: "Node.js, TypeScript, SQLite, Distributed Systems",
      description: "Build core recruitment infrastructure and high-reliability APIs.",
    },
  });
  assert.equal(legitRes.status(), 200);
  const legitJob = await legitRes.json();

  const abuseRes = await adminPage.request.post(base + "/api/jobs", {
    data: {
      title: "Suspicious Quick Cash Role",
      company: "Acme Studio",
      location: "Colombo, Sri Lanka",
      mode: "Remote",
      type: "Full-time",
      salary: "LKR 9,000,000 / wk",
      skills: "Typing",
      description: "Pay upfront training fee to join immediately.",
    },
  });
  assert.equal(abuseRes.status(), 200);
  const abuseJob = await abuseRes.json();

  // -------------------------------------------------------------------------
  // 3. ADMIN VERIFIES RECRUITER VIA VERIFICATION QUEUE
  // -------------------------------------------------------------------------
  await adminPage.getByRole("button", { name: "Users & Access" }).first().click();
  await adminPage.getByRole("button", { name: /Employer Verifications/i }).click();
  await adminPage.getByText("acmestudio.lk").waitFor();
  await shot(adminPage, "admin-verifications");
  await adminPage.getByRole("button", { name: "Approve" }).first().click();
  await adminPage.getByText("Verified employer Acme Studio").waitFor();

  // Verify badge appears on Talent workspace
  await talentPage.reload({ waitUntil: "networkidle" });
  await talentPage.getByText(/Verified Employer · Acme Studio/i).waitFor();

  // -------------------------------------------------------------------------
  // 4. CANDIDATE BROWSES, SEES VERIFIED BADGE, SAVES, APPLIES & REPORTS ABUSE
  // -------------------------------------------------------------------------
  await seekerPage.request.post(base + "/api/demo", { data: { recruiter: false } });
  await seekerPage.request.post(base + "/api/profile", {
    data: {
      name: "Alex Morgan",
      role: "Senior Platform Engineer",
      location: "Colombo, Sri Lanka",
      skills: "Node.js, TypeScript, SQLite, Distributed Systems",
      years: 6,
      visible: true,
      emailAlerts: true,
    },
  });

  // Open the verified direct job via share link
  await seekerPage.goto(base + "/#job?ref=" + legitJob.shareKey, {
    waitUntil: "networkidle",
  });
  await seekerPage.getByText("Senior Platform Engineer").waitFor();
  await seekerPage.getByTitle("Verified Employer").first().waitFor();
  await seekerPage.getByRole("button", { name: "Save job" }).click();
  await seekerPage.getByText("Job saved in your account.").waitFor();
  await seekerPage.getByRole("button", { name: "Submit application" }).click();
  await seekerPage.getByText("Application submitted.").waitFor();

  // Candidate opens the suspicious job & submits an abuse report via UI
  await seekerPage.goto(base + "/#job?ref=" + abuseJob.shareKey, {
    waitUntil: "networkidle",
  });
  await seekerPage.getByRole("button", { name: /Report this job/i }).click();
  await seekerPage.getByLabel("Report reason").selectOption("scam");
  await seekerPage
    .getByPlaceholder(/Share what looks wrong/i)
    .fill("Requests an upfront training fee before interviews.");
  await seekerPage.getByRole("button", { name: "Submit report" }).click();
  await seekerPage.getByText("Reported for moderation review.").waitFor();

  // Duplicate report blocked (409)
  const dupReport = await seekerPage.request.post(
    base + `/api/jobs/${abuseJob.id}/report`,
    { data: { reason: "scam", details: "Duplicate" } },
  );
  assert.equal(dupReport.status(), 409);

  // -------------------------------------------------------------------------
  // 5. ADMIN RESOLVES JOB ABUSE REPORT IN MODERATION CONSOLE
  // -------------------------------------------------------------------------
  await adminPage.getByRole("button", { name: "Moderation" }).first().click();
  await adminPage.getByText("Suspicious Quick Cash Role").waitFor();
  await shot(adminPage, "admin-job-reports");
  await adminPage.getByRole("button", { name: "Take action" }).first().click();
  await adminPage
    .getByLabel("Resolution note")
    .fill("Closed due to upfront fee scam policy violation.");
  await adminPage.getByRole("button", { name: "Apply action" }).click();
  await adminPage.getByText(/Resolved report #/i).waitFor();

  // Verify reported job is now closed
  const closedJob = await (
    await seekerPage.request.get(base + "/api/job/" + abuseJob.id)
  ).json();
  assert.equal(closedJob.active, 0);

  // -------------------------------------------------------------------------
  // 6. RECRUITER FILTERS, TABLE VIEW, FEEDBACK, OFFER STAGE & INTERVIEW
  // -------------------------------------------------------------------------
  await talentPage.goto(base + "/talent/#company", { waitUntil: "networkidle" });
  await talentPage.reload({ waitUntil: "networkidle" });
  // Test JobTable workplace mode & activity filters
  await talentPage.getByLabel("Filter workplace mode").selectOption("Hybrid");
  await talentPage.getByText("Senior Platform Engineer").first().waitFor();
  await talentPage.getByLabel("Filter applicant activity").selectOption("has_applicants");
  await talentPage.getByText("Senior Platform Engineer").first().waitFor();
  await talentPage.getByRole("button", { name: "Reset", exact: true }).click();
  await shot(talentPage, "talent-overview-desktop");

  await talentPage.goto(base + "/talent/#company?tab=applicants", {
    waitUntil: "networkidle",
  });
  await talentPage.reload({ waitUntil: "networkidle" });
  await talentPage.getByText("Alex Morgan").first().waitFor();

  // Switch Applicants to Table view & inspect row
  await talentPage.getByRole("button", { name: "Table" }).click();
  await talentPage.getByRole("region", { name: "Candidates table" }).waitFor();
  await shot(talentPage, "talent-applicants-table-desktop");

  await talentPage.getByRole("button", { name: "View profile" }).first().click();
  await talentPage.getByRole("heading", { name: "Application pipeline" }).waitFor();

  // Update status to Shortlisted with a note
  await talentPage.getByLabel("Application stage").selectOption("shortlisted");
  await talentPage
    .getByPlaceholder(/Great backend experience/i)
    .fill("Strong Node.js and distributed systems background.");
  await talentPage
    .getByRole("button", { name: /Update status & notify applicant/i })
    .click();
  await talentPage.getByText(/Status updated to Shortlisted/i).waitFor();

  // Save private feedback first -> ensure candidate does NOT see it
  await talentPage.getByLabel("Candidate rating").selectOption("5");
  await talentPage
    .getByPlaceholder(/Strong system design/i)
    .fill("Deep systems design and crisp API architecture.");
  await talentPage
    .getByPlaceholder(/Could deepen testing/i)
    .fill("Share more metrics on production latency budgets.");
  await talentPage
    .getByPlaceholder(/Overall assessment/i)
    .fill("Top candidate for the Senior Platform Engineer team.");
  await talentPage.getByLabel(/Share feedback with candidate/i).uncheck();
  await talentPage.getByRole("button", { name: /Save private feedback/i }).click();
  await talentPage.getByText("Private recruiter feedback saved.").waitFor();

  const appsPrivate = await (
    await seekerPage.request.get(base + "/api/applications")
  ).json();
  assert.equal(appsPrivate.items[0].status, "shortlisted");
  assert.equal(appsPrivate.items[0].feedback, null);

  // Now share feedback with candidate
  await talentPage.getByLabel(/Share feedback with candidate/i).check();
  await talentPage.getByRole("button", { name: /Save & share feedback/i }).click();
  await talentPage
    .getByText("Feedback saved and shared with the candidate.")
    .waitFor();

  // Extend formal job offer to Alex Morgan
  await talentPage.getByRole("button", { name: "Extend offer" }).click();
  await talentPage.getByLabel("Offer compensation amount").fill("700000");
  await talentPage.getByLabel("Offer currency").selectOption("LKR");
  await talentPage.getByLabel("Offer pay period").selectOption("monthly");
  await talentPage.getByLabel("Offer start date").fill("2027-03-01");
  await talentPage.getByLabel("Offer response deadline").fill("2027-02-15");
  await talentPage
    .getByLabel("Offer terms")
    .fill("Hybrid 2 days in Colombo, medical cover, and annual performance bonus.");
  await talentPage
    .getByRole("button", { name: /Send offer & notify candidate/i })
    .click();
  await talentPage.getByText("Offer extended and candidate notified.").waitFor();
  await talentPage
    .locator(".hp-offer-panel .hp-stage-pill", { hasText: "Offer pending" })
    .waitFor();
  await shot(talentPage, "talent-applicant-pipeline");

  // Schedule interview directly from applicant modal
  await talentPage.getByRole("button", { name: "Schedule interview" }).click();
  await talentPage.getByRole("heading", { name: /Schedule an interview/i }).waitFor();
  await talentPage
    .getByPlaceholder(/Please bring a project/i)
    .fill("Let's walk through a distributed architecture you designed.");
  await talentPage
    .getByRole("button", { name: /Schedule demo interview/i })
    .click();
  await talentPage.getByText(/Demo interview scheduled/i).waitFor();
  await shot(talentPage, "talent-scheduler");

  // Verify recruiter Applicants offer filter finds the pending offer
  await talentPage.goto(base + "/talent/#company?tab=applicants", {
    waitUntil: "networkidle",
  });
  await talentPage.getByLabel("Filter by offer status").selectOption("pending");
  await talentPage.getByText("Alex Morgan").first().waitFor();
  await talentPage
    .locator(".hp-card-stage-row .hp-stage-pill", { hasText: "Offer pending" })
    .first()
    .waitFor();

  // Verify JobTable real multi-page pagination (create 5 extra jobs -> 7 total, overview shows 5/page)
  for (let i = 1; i <= 5; i++) {
    const extra = await adminPage.request.post(base + "/api/jobs", {
      data: {
        title: `Paged Backend Role ${i}`,
        company: "Acme Studio",
        location: "Colombo, Sri Lanka",
        mode: i % 2 === 0 ? "Remote" : "On-site",
        type: "Full-time",
        salary: "LKR 400,000 / mo",
        skills: "Node.js, SQL",
        description: "Extra listing to verify live table pagination controls.",
      },
    });
    assert.equal(extra.status(), 200);
  }
  await talentPage.goto(base + "/talent/#company", { waitUntil: "networkidle" });
  await talentPage.reload({ waitUntil: "networkidle" });
  await talentPage.getByText(/Showing 1–5 of 7 jobs/i).waitFor();
  await talentPage.getByRole("button", { name: "Page 2" }).click();
  await talentPage.getByText(/Showing 6–7 of 7 jobs/i).waitFor();
  await talentPage.getByLabel("Rows per page for jobs").selectOption("10");
  await talentPage.getByText(/Showing 1–7 of 7 jobs/i).waitFor();
  await shot(talentPage, "talent-overview-desktop");

  // -------------------------------------------------------------------------
  // 7. CANDIDATE VERIFIES OFFER RESPONSE, NOTIFICATION HISTORY, INTERVIEW, FEEDBACK & ALERTS
  // -------------------------------------------------------------------------
  await seekerPage.goto(base + "/#account", { waitUntil: "networkidle" });
  await seekerPage.reload({ waitUntil: "networkidle" });
  await seekerPage.getByText(/Updates & notifications/i).waitFor();
  await seekerPage.getByText(/Active offers awaiting response/i).waitFor();
  await seekerPage.getByText("LKR 700,000").first().waitFor();
  await seekerPage.getByText(/Upcoming interviews/i).waitFor();
  await seekerPage
    .locator(".hp-status-pill", { hasText: "Offer extended" })
    .first()
    .waitFor();
  await seekerPage.getByText("Recruiter feedback").waitFor();
  await seekerPage.getByText("5 / 5").waitFor();
  await seekerPage
    .getByRole("region", { name: "Notifications" })
    .getByText("Top candidate for the Senior Platform Engineer team.")
    .waitFor();
  await seekerPage
    .getByRole("region", { name: "Applications and interviews" })
    .getByText("Top candidate for the Senior Platform Engineer team.")
    .waitFor();
  await seekerPage.getByText(/Saved jobs \(1\)/i).waitFor();
  await shot(seekerPage, "seeker-account-desktop");

  // Candidate accepts the offer via UI inline confirmation
  await seekerPage.getByRole("button", { name: "Accept offer" }).click();
  await seekerPage
    .getByPlaceholder(/Excited to join/i)
    .fill("Excited to start on March 1!");
  await seekerPage.getByRole("button", { name: "Confirm accept offer" }).click();
  await seekerPage.getByText(/Offer accepted for Senior Platform Engineer/i).waitFor();
  await seekerPage
    .locator(".hp-status-pill", { hasText: "Offer accepted" })
    .first()
    .waitFor();
  await seekerPage
    .locator(".hp-status-pill", { hasText: "Hired" })
    .first()
    .waitFor();

  // Verify double-accept returns 409 and recruiter mutation of accepted offer returns 409
  const dupAccept = await seekerPage.request.post(
    base + `/api/applications/${legitJob.id}/offer/respond`,
    { data: { decision: "accepted" } },
  );
  assert.equal(dupAccept.status(), 409);

  const meSeeker = await (await seekerPage.request.get(base + "/api/me")).json();
  const mutateAccepted = await adminPage.request.post(
    base + `/api/applications/${legitJob.id}/${encodeURIComponent(meSeeker.user.id)}/offer`,
    { data: { salaryAmount: 500000, currency: "LKR", payPeriod: "monthly" } },
  );
  assert.equal(mutateAccepted.status(), 409);

  // Test Notification History category filter, search & unread toggle
  await seekerPage.getByRole("tab", { name: /Offers/i }).click();
  await seekerPage
    .getByRole("region", { name: "Notifications" })
    .getByText(/Job offer: Senior Platform Engineer/i)
    .waitFor();
  await seekerPage.getByRole("tab", { name: /^All/i }).click();
  await seekerPage.getByLabel("Search notifications").fill("feedback");
  await seekerPage
    .getByRole("region", { name: "Notifications" })
    .getByText(/shared feedback/i)
    .waitFor();
  await seekerPage.getByLabel("Search notifications").fill("");

  // Customize granular job alert preferences
  await seekerPage.getByRole("button", { name: "Alert preferences" }).click();
  await seekerPage.getByLabel("Alert frequency").selectOption("weekly");
  await seekerPage
    .getByPlaceholder(/React, TypeScript/i)
    .fill("Node.js, Distributed Systems");
  await seekerPage.getByPlaceholder(/Colombo, Dubai/i).fill("Colombo, Remote");
  await seekerPage.getByLabel("Remote", { exact: true }).check();
  await seekerPage.getByRole("button", { name: "Save alert preferences" }).click();
  await seekerPage.getByText("Job alert preferences updated.").waitFor();

  const alertPrefs = await (
    await seekerPage.request.get(base + "/api/alerts/preferences")
  ).json();
  assert.equal(alertPrefs.frequency, "weekly");
  assert.equal(alertPrefs.keywords, "Node.js, Distributed Systems");
  assert.deepEqual(alertPrefs.modes, ["Remote"]);

  // Mark all notifications read, then mark one unread via history button
  await seekerPage.getByRole("button", { name: /Mark all read/i }).click();
  await seekerPage.waitForTimeout(250);
  const notifsAfter = await (
    await seekerPage.request.get(base + "/api/notifications?status=unread")
  ).json();
  assert.equal(notifsAfter.unread, 0);
  assert.equal(notifsAfter.total, 0);

  await seekerPage.getByRole("button", { name: /Mark unread/i }).first().click();
  await seekerPage.waitForTimeout(250);
  const notifsReopened = await (
    await seekerPage.request.get(base + "/api/notifications?status=unread")
  ).json();
  assert.equal(notifsReopened.unread, 1);

  // Verify recruiter sees Offer accepted & Hired in Table view
  await talentPage.goto(base + "/talent/#company?tab=applicants", {
    waitUntil: "networkidle",
  });
  await talentPage.reload({ waitUntil: "networkidle" });
  await talentPage.getByRole("button", { name: "Table" }).click();
  await talentPage
    .locator(".hp-candidates-table .hp-stage-pill", { hasText: "Offer accepted" })
    .first()
    .waitFor();
  await talentPage
    .locator(".hp-candidates-table .hp-stage-pill", { hasText: "Hired" })
    .first()
    .waitFor();
  await shot(talentPage, "talent-applicants-table-desktop");

  // Verify Admin Dashboard search & pagination controls on Audit & Jobs
  await adminPage.getByRole("button", { name: "Audit Log" }).first().click();
  await adminPage
    .locator("table.data code", { hasText: "recruiter.verify" })
    .first()
    .waitFor();
  await shot(adminPage, "admin-audit-desktop");

  await adminPage.getByRole("button", { name: "Jobs" }).first().click();
  await adminPage.getByText(/Senior Platform Engineer/i).first().waitFor();
  await shot(adminPage, "admin-jobs-desktop");

  // Mobile responsive render verification across all 3 surfaces (390x844)
  await seekerPage.setViewportSize({ width: 390, height: 844 });
  await shot(seekerPage, "seeker-account-mobile");
  await talentPage.setViewportSize({ width: 390, height: 844 });
  await talentPage.goto(base + "/talent/#company?tab=applicants", {
    waitUntil: "networkidle",
  });
  await shot(talentPage, "talent-applicants-mobile");
  await adminPage.setViewportSize({ width: 390, height: 844 });
  await adminPage.getByRole("button", { name: /Open navigation/i }).waitFor();
  await shot(adminPage, "admin-mobile");

  // Verify candidate dynamic $4 resume checkout enforces updated admin pricing
  const stalePdf = await seekerPage.request.post(base + "/api/checkout", {
    data: {
      plan: "pdf",
      priceUSD: 2,
      draft: {
        template: 0,
        name: "Alex Morgan",
        role: "Engineer",
        email: "alex@example.com",
      },
    },
  });
  assert.equal(stalePdf.status(), 409);
  const freshPdf = await seekerPage.request.post(base + "/api/checkout", {
    data: {
      plan: "pdf",
      priceUSD: 4,
      draft: {
        template: 0,
        name: "Alex Morgan",
        role: "Engineer",
        email: "alex@example.com",
      },
    },
  });
  assert.equal(freshPdf.status(), 200);
  assert.equal((await freshPdf.json()).amountUSD, 4);

  assert.deepEqual(errors, []);
});
