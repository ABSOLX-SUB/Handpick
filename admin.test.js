import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookies from "cookie-parser";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { chromium } from "playwright";
import {
  initAdminSchema,
  installAdmin,
  isAdminUser,
  parseAdminEmails,
  getPlatformSettings,
} from "./admin.js";
import { limits, passwordProblem } from "./admin-session.js";

const hash = (value) => createHash("sha256").update(value).digest("hex");
// What an admin holds after signing in.
const cookie = "hp=main; __Host-hpa=door";
function openDoor(run, uid, now = Date.now(), method = "password") {
  run("INSERT INTO sessions VALUES(?,?,?)", hash("main"), uid, now + 86400000);
  run(
    "INSERT INTO admin_logins VALUES(?,?,?,?,?,?)",
    hash("door"),
    hash("main"),
    uid,
    now,
    now,
    method,
  );
}

function createAdminHarness(t, base = "https://youhandpick.com") {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,name TEXT,role TEXT,location TEXT,skills TEXT,visible INTEGER DEFAULT 0,sub TEXT,customer TEXT,until INTEGER DEFAULT 0,linkedin TEXT,experience TEXT,years INTEGER,expected INTEGER,currency TEXT,trialed INTEGER,checkout TEXT,aiConsent INTEGER,tier TEXT,jobLimit INTEGER,planUSD INTEGER);
    CREATE TABLE recruiters(id TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,name TEXT NOT NULL,company TEXT NOT NULL,title TEXT NOT NULL,location TEXT NOT NULL);
    CREATE TABLE files(id TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,pdf BLOB);
    CREATE TABLE sessions(hash TEXT PRIMARY KEY,uid TEXT REFERENCES users ON DELETE CASCADE,expires INTEGER);
    CREATE TABLE jobs(id INTEGER PRIMARY KEY,owner TEXT REFERENCES users ON DELETE CASCADE,title TEXT,company TEXT,location TEXT,mode TEXT,salary TEXT,description TEXT,skills TEXT,type TEXT,created INTEGER,active INTEGER DEFAULT 1,sourceKey TEXT,feed TEXT,country TEXT,applyUrl TEXT,checkedAt INTEGER,minYears INTEGER,budget INTEGER,currency TEXT,radius INTEGER,shareKey TEXT);
    CREATE TABLE linkedin_drafts(job INTEGER PRIMARY KEY REFERENCES jobs ON DELETE CASCADE,body TEXT NOT NULL);
    CREATE TABLE linkedin_posts(id TEXT PRIMARY KEY,uid TEXT NOT NULL REFERENCES users ON DELETE CASCADE,job INTEGER UNIQUE NOT NULL REFERENCES jobs ON DELETE CASCADE,ref TEXT NOT NULL,member TEXT NOT NULL,author TEXT NOT NULL,authorName TEXT NOT NULL,body TEXT NOT NULL,link TEXT NOT NULL,due INTEGER NOT NULL,zone TEXT NOT NULL,state TEXT NOT NULL,changed INTEGER NOT NULL,detail TEXT,remote TEXT);
    CREATE TABLE actions(uid TEXT REFERENCES users ON DELETE CASCADE,job INTEGER REFERENCES jobs ON DELETE CASCADE,kind TEXT,PRIMARY KEY(uid,job,kind));
    CREATE TABLE shortlist(sender TEXT REFERENCES users ON DELETE CASCADE,target TEXT REFERENCES users ON DELETE CASCADE,created INTEGER,PRIMARY KEY(sender,target));
    CREATE TABLE invites(sender TEXT REFERENCES users ON DELETE CASCADE,target TEXT REFERENCES users ON DELETE CASCADE,message TEXT,created INTEGER,PRIMARY KEY(sender,target));
    CREATE TABLE downloads(id TEXT PRIMARY KEY,uid TEXT REFERENCES users ON DELETE CASCADE,draft TEXT,paid INTEGER DEFAULT 0,created INTEGER);
    CREATE TABLE trials(id TEXT PRIMARY KEY, until INTEGER NOT NULL);
    CREATE TABLE payment_orders(id TEXT PRIMARY KEY,uid TEXT NOT NULL REFERENCES users ON DELETE CASCADE,provider TEXT NOT NULL,plan TEXT NOT NULL CHECK(plan IN ('pro','pdf')),download_id TEXT,amount_usd INTEGER NOT NULL,amount TEXT NOT NULL,currency TEXT NOT NULL,gateway_tx_id TEXT UNIQUE,status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','failed','expired')),created INTEGER NOT NULL,settled INTEGER,tier TEXT,jobs INTEGER);
    CREATE TABLE reviews(id INTEGER PRIMARY KEY,company TEXT COLLATE NOCASE,uid TEXT REFERENCES users ON DELETE CASCADE,rating INTEGER,title TEXT,employment TEXT,role TEXT,pros TEXT,cons TEXT,advice TEXT,recommend INTEGER,updated INTEGER);
    CREATE TABLE review_flags(review INTEGER REFERENCES reviews ON DELETE CASCADE,uid TEXT REFERENCES users ON DELETE CASCADE,reason TEXT,PRIMARY KEY(review,uid));
    CREATE TABLE voice_interviews(id TEXT PRIMARY KEY,owner TEXT REFERENCES users(id) ON DELETE CASCADE,preview TEXT,company TEXT NOT NULL,name TEXT NOT NULL,description TEXT NOT NULL,interviewer TEXT NOT NULL,questions TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,created INTEGER NOT NULL,expires INTEGER NOT NULL);
    CREATE TABLE voice_responses(id TEXT PRIMARY KEY,interview TEXT NOT NULL REFERENCES voice_interviews(id) ON DELETE CASCADE,name TEXT NOT NULL,email TEXT NOT NULL,report TEXT NOT NULL,covered INTEGER NOT NULL,created INTEGER NOT NULL,reviewed INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE interview_bookings(id TEXT PRIMARY KEY,owner TEXT REFERENCES users(id) ON DELETE CASCADE,preview TEXT,company TEXT NOT NULL,role TEXT NOT NULL,name TEXT NOT NULL,email TEXT NOT NULL,provider TEXT NOT NULL,starts INTEGER NOT NULL,ends INTEGER NOT NULL,zone TEXT NOT NULL,note TEXT NOT NULL,organizer TEXT,zoom_host TEXT,zoom_id TEXT,link TEXT,state TEXT NOT NULL,created INTEGER NOT NULL,teams_event TEXT);
    CREATE TABLE mailboxes(uid TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,provider TEXT,email TEXT,secret TEXT);
    CREATE TABLE calendar_accounts(uid TEXT REFERENCES users(id) ON DELETE CASCADE,provider TEXT,email TEXT NOT NULL,secret TEXT NOT NULL,PRIMARY KEY(uid,provider));
    CREATE TABLE mail_log(id TEXT PRIMARY KEY,uid TEXT REFERENCES users ON DELETE CASCADE,target TEXT REFERENCES users ON DELETE CASCADE,job INTEGER REFERENCES jobs ON DELETE CASCADE,provider TEXT,kind TEXT,status TEXT,created INTEGER);
    CREATE TABLE oauth_states(state_hash TEXT PRIMARY KEY,verifier TEXT NOT NULL,nonce TEXT NOT NULL,return_to TEXT NOT NULL,expires INTEGER NOT NULL);
    CREATE TABLE import_runs(id INTEGER PRIMARY KEY AUTOINCREMENT,mode TEXT NOT NULL,started INTEGER NOT NULL,heartbeat INTEGER NOT NULL,finished INTEGER,status TEXT NOT NULL,succeeded INTEGER DEFAULT 0,failed INTEGER DEFAULT 0,listings INTEGER DEFAULT 0);
    CREATE TABLE feeds(id TEXT PRIMARY KEY,checkedAt INTEGER);
    CREATE VIRTUAL TABLE openings USING fts5(title,company,mode,location,skills,type);
    CREATE TRIGGER newjob AFTER INSERT ON jobs BEGIN INSERT INTO openings(rowid,title,company,mode,location,skills,type) VALUES(new.id,new.title,new.company,new.mode,new.location,new.skills,new.type); END;
    CREATE TRIGGER deljob AFTER DELETE ON jobs BEGIN DELETE FROM openings WHERE rowid=old.id; END;
  `);

  initAdminSchema(db);
  const one = (sql, ...a) => db.prepare(sql).get(...a);
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  const run = (sql, ...a) => db.prepare(sql).run(...a);
  const check = (cond, msg, http = 400) => {
    if (!cond) throw Object.assign(Error(msg), { http });
  };
  const clean = (s, max = 120) => String(s || "").trim().slice(0, max);

  const env = {
    NODE_ENV: "test",
    DEMO: "false",
    ADMIN_EMAILS: "admin@youhandpick.com",
    GOOGLE_CLIENT_ID: "id",
    GOOGLE_CLIENT_SECRET: "secret",
  };

  let nextJobId = 100;
  const insertJob = (owner, fields) =>
    run(
      "INSERT INTO jobs(id,owner,title,company,location,mode,salary,description,skills,type,created,shareKey) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
      ++nextJobId,
      owner,
      ...fields,
      Date.now(),
      String(nextJobId).padStart(24, "a"),
    );

  const app = express();
  app.use(cookies());
  app.use(express.json());
  app.use((req, res, next) => {
    const uid = req.headers["x-test-uid"];
    if (uid)
      req.user = one(
        "SELECT * FROM users WHERE id=? AND coalesce(suspended,0)=0",
        uid,
      );
    next();
  });
  const auth = (req, res, next) => {
    check(req.user, "Sign in to continue.", 401);
    next();
  };

  installAdmin({
    app,
    db,
    auth,
    one,
    all,
    run,
    check,
    clean,
    rateLimit: () => (req, res, next) => next(),
    demo: env.DEMO !== "false",
    env,
    base,
    talent: "",
    onepay: { configured: false },
    stripe: null,
    deliverAlert: null,
    speechAvailable: true,
    insertJob,
    syncJobs: async () => 0,
    expireJobs: () => 0,
    createBackup: async () => {
      throw Error("disk backup disabled in memory test");
    },
    aiReviewActive: () => false,
  });

  app.use((err, req, res, next) => {
    res.status(err.http || 500).json({ error: err.message });
  });

  return { db, app, run, one, all, env };
}

async function listen(t, app) {
  const srv = await new Promise((ok) => {
    const s = app.listen(0, "127.0.0.1", () => ok(s));
  });
  t.after(() => new Promise((ok) => srv.close(ok)));
  return "http://127.0.0.1:" + srv.address().port;
}

test("Admin RBAC is fail-closed in production and blocks non-admins & self-destructive actions", async (t) => {
  assert.deepEqual(
    parseAdminEmails({ ADMIN_EMAILS: " Admin@One.com, bad-email ; two@example.org " }),
    ["admin@one.com", "two@example.org"],
  );
  // Fail-closed when ADMIN_EMAILS is unset in production
  assert.equal(
    isAdminUser({ id: "u1", email: "any@example.com", suspended: 0 }, { DEMO: "false" }, false),
    false,
  );
  // Allowlisted email passes unless suspended
  assert.equal(
    isAdminUser(
      { id: "u1", email: "ADMIN@YouHandpick.com", suspended: 0 },
      { DEMO: "false", ADMIN_EMAILS: "admin@youhandpick.com" },
      false,
    ),
    true,
  );
  assert.equal(
    isAdminUser(
      { id: "u1", email: "admin@youhandpick.com", suspended: 1 },
      { DEMO: "false", ADMIN_EMAILS: "admin@youhandpick.com" },
      false,
    ),
    false,
  );

  const { app, run } = createAdminHarness(t);
  run("INSERT INTO users(id,email,name) VALUES('adm','admin@youhandpick.com','Platform Owner')");
  run("INSERT INTO users(id,email,name) VALUES('usr','user@example.com','Regular User')");
  const url = await listen(t, app);

  openDoor(run, "adm");

  // To everyone else the dashboard does not exist
  const outside = await fetch(url + "/api/admin/overview");
  assert.equal(outside.status, 404);
  assert.deepEqual(await outside.json(), { error: "Page not found." });
  assert.equal(
    (
      await fetch(url + "/api/admin/overview", {
        headers: { "x-test-uid": "usr", cookie },
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await fetch(url + "/api/admin/settings", {
        method: "PUT",
        headers: { "x-test-uid": "usr", "Content-Type": "application/json" },
        body: JSON.stringify({ maintenance_mode: "true" }),
      })
    ).status,
    404,
  );
  // An admin's Google sign-in alone opens nothing, not even with a stolen half
  for (const half of ["hp=main", "hp=other; __Host-hpa=door"])
    for (const path of ["overview", "users", "export/users", "settings"]) {
      const r = await fetch(url + "/api/admin/" + path, {
        headers: { "x-test-uid": "adm", cookie: half },
      });
      assert.equal(r.status, 403);
      assert.equal((await r.json()).code, "signin");
    }
  // Admin succeeds
  const ov = await fetch(url + "/api/admin/overview", {
    headers: { "x-test-uid": "adm", cookie },
  });
  assert.equal(ov.status, 200);
  assert.equal((await ov.json()).kpis.totalUsers, 2);

  // Admin cannot self-suspend or self-delete
  assert.equal(
    (
      await fetch(url + "/api/admin/users/adm/suspend", {
        method: "POST",
        headers: {
          "x-test-uid": "adm",
          cookie,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ suspended: true }),
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await fetch(url + "/api/admin/users/adm", {
        method: "DELETE",
        headers: { "x-test-uid": "adm", cookie },
      })
    ).status,
    400,
  );
});

test("Admin full control plane: users, jobs, billing override, moderation, settings, CSV escaping & audit log", async (t) => {
  const { app, db, run, one } = createAdminHarness(t);
  const now = Date.now();
  run("INSERT INTO users(id,email,name) VALUES('adm','admin@youhandpick.com','Owner')");
  run("INSERT INTO users(id,email,name,role,location) VALUES('u1','recruiter@acme.lk','=CMD|Evil','Engineer','Colombo')");
  run("INSERT INTO users(id,email,name) VALUES('u2','spammer@test.lk','Spammer')");
  run("INSERT INTO sessions(hash,uid,expires) VALUES('s1','u2',?)", now + 60000);
  run("INSERT INTO sessions(hash,uid,expires) VALUES('s_expired','u2',?)", now - 60000);
  run("INSERT INTO oauth_states(state_hash,verifier,nonce,return_to,expires) VALUES('o_exp','v','n','/',?)", now - 1000);
  run("INSERT INTO downloads(id,uid,draft,paid,created) VALUES('dl1','u1','{}',0,?)", now);
  run("INSERT INTO payment_orders(id,uid,provider,plan,download_id,amount_usd,amount,currency,status,created) VALUES('ord_pro','u1','onepay','pro',NULL,20,'6000.00','LKR','pending',?)", now);
  run("INSERT INTO payment_orders(id,uid,provider,plan,download_id,amount_usd,amount,currency,status,created) VALUES('ord_pdf','u1','onepay','pdf','dl1',2,'600.00','LKR','pending',?)", now);
  run("INSERT INTO reviews(id,company,uid,rating,title,employment,role,pros,cons,advice,recommend,updated) VALUES(5,'Acme','u2',1,'Bad','Former employee','Dev','None','Spam','None',0,?)", now);
  run("INSERT INTO review_flags(review,uid,reason) VALUES(5,'u1','Spam')");
  run("INSERT INTO voice_interviews(id,owner,company,name,description,interviewer,questions,active,created,expires) VALUES('vi1','u1','Acme','Backend Screen','Desc','ava','[]',1,?,?)", now, now + 86400000);

  openDoor(run, "adm", now);
  const url = await listen(t, app);
  const call = (path, opts = {}) =>
    fetch(url + "/api/admin/" + path, {
      method: opts.method || (opts.body !== undefined ? "POST" : "GET"),
      headers: {
        "x-test-uid": "adm",
        cookie,
        ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
    });

  // 1. Grant recruiter company + 30d Pro access
  const grant = await call("users/u1/access", {
    body: {
      action: "grant_days",
      days: 30,
      reason: "VIP onboarding",
      recruiter: { company: "Acme LK", title: "CTO", location: "Colombo, Sri Lanka" },
    },
  });
  assert.equal(grant.status, 200);
  assert.ok(one("SELECT until FROM users WHERE id='u1'").until > now + 29 * 86400000);
  assert.equal(one("SELECT company FROM recruiters WHERE id='u1'").company, "Acme LK");

  // 2. Suspend u2 -> kills active sessions immediately
  const susp = await call("users/u2/suspend", {
    body: { suspended: true, reason: "Abuse" },
  });
  assert.equal(susp.status, 200);
  assert.equal(one("SELECT suspended FROM users WHERE id='u2'").suspended, 1);
  assert.equal(one("SELECT count(*) n FROM sessions WHERE uid='u2'").n, 0);

  // Admins can withdraw consent and visibility, but only the user can give them
  for (const body of [{ visible: true }, { aiConsent: true }, { visible: false, aiConsent: true }])
    assert.equal((await call("users/u1/profile", { body })).status, 403);
  run("UPDATE users SET visible=1, aiConsent=? WHERE id='u1'", now);
  assert.equal(
    (await call("users/u1/profile", { body: { visible: false, aiConsent: false } })).status,
    200,
  );
  assert.deepEqual(
    { ...one("SELECT visible, aiConsent FROM users WHERE id='u1'") },
    { visible: 0, aiConsent: null },
  );

  // 3. Create, edit (FTS synced), and delete direct job
  const createdJob = await call("jobs", {
    body: {
      ownerId: "u1",
      title: "Staff Rust Engineer",
      company: "Acme LK",
      location: "Colombo, Sri Lanka",
      mode: "Hybrid",
      skills: "Rust, PostgreSQL",
      description: "Build core services.",
    },
  });
  assert.equal(createdJob.status, 201);
  const jid = (await createdJob.json()).job.id;
  assert.equal(one("SELECT count(*) n FROM openings WHERE openings MATCH 'Rust'").n, 1);

  const edited = await call(`jobs/${jid}`, {
    method: "PATCH",
    body: { title: "Principal Go Engineer", skills: "Go, Kubernetes", active: false },
  });
  assert.equal(edited.status, 200);
  assert.equal(one("SELECT active FROM jobs WHERE id=?", jid).active, 0);
  assert.equal(one("SELECT count(*) n FROM openings WHERE openings MATCH 'Kubernetes'").n, 1);

  assert.equal((await call(`jobs/${jid}`, { method: "DELETE" })).status, 200);
  assert.equal(one("SELECT count(*) n FROM openings WHERE rowid=?", jid).n, 0);

  // 4. Billing manual override fulfills pro & pdf idempotently
  const settlePdf = await call("orders/ord_pdf/status", {
    body: { status: "paid", reason: "Verified bank slip #44" },
  });
  assert.equal(settlePdf.status, 200);
  assert.equal(one("SELECT paid FROM downloads WHERE id='dl1'").paid, 1);
  // Double settle blocked -> 409
  assert.equal(
    (
      await call("orders/ord_pdf/status", {
        body: { status: "paid", reason: "Duplicate attempt" },
      })
    ).status,
    409,
  );

  // 5. Moderation: dismiss flags then delete review; pause voice interview
  assert.equal((await call("reviews/5/dismiss-flags", { body: {} })).status, 200);
  assert.equal(one("SELECT count(*) n FROM review_flags WHERE review=5").n, 0);
  assert.equal((await call("reviews/5", { method: "DELETE" })).status, 200);
  assert.equal(one("SELECT count(*) n FROM reviews WHERE id=5").n, 0);
  assert.equal((await call("interviews/vi1/status", { body: { active: false } })).status, 200);
  assert.equal(one("SELECT active FROM voice_interviews WHERE id='vi1'").active, 0);

  // 6. Live platform controls
  const setRes = await call("settings", {
    method: "PUT",
    body: {
      announcement_banner: "Scheduled maintenance Sunday 02:00 UTC",
      maintenance_mode: "true",
      free_trial_days: "7",
      ai_cv_review_override: "disabled",
    },
  });
  assert.equal(setRes.status, 200);
  const live = getPlatformSettings(db, { DEMO: "false" });
  assert.equal(live.maintenanceMode, true);
  assert.equal(live.effectiveTrialDays, 7);
  assert.equal(live.ai_cv_review_override, "disabled");

  // 7. Data hygiene cleanup & CSV formula-injection neutralization
  const cleanRes = await (await call("operations/cleanup", { body: {} })).json();
  assert.equal(cleanRes.expiredOauth, 1);

  const csvRes = await call("export/users");
  assert.equal(csvRes.status, 200);
  const csvText = await csvRes.text();
  assert.ok(csvText.includes("'=CMD|Evil"), "CSV export must neutralize formula injection");

  // 8. Immutable audit log recorded all mutations
  const auditRes = await (await call("audit")).json();
  assert.ok(auditRes.total >= 10);
  assert.ok(auditRes.items.some((i) => i.action === "user.grant_pro"));
  assert.ok(auditRes.items.some((i) => i.action === "order.override_status"));
  assert.ok(auditRes.items.some((i) => i.action === "settings.update"));
});

test("Admin Dashboard UI renders cleanly in browser and enforces maintenance mode live", async (t) => {
  const port = 4196;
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

  // Verify /admin/ sets noindex header and API fails closed before login
  const pageRes = await fetch(base + "/admin/");
  assert.equal(pageRes.status, 200);
  assert.match(pageRes.headers.get("x-robots-tag") || "", /noindex/i);
  assert.equal((await fetch(base + "/api/admin/overview")).status, 404);

  const executablePath = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find(existsSync);
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
  });
  t.after(() => browser.close());

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await page.goto(base + "/admin/", { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Administrator sign-in" }).waitFor();
  await page.getByRole("button", { name: /Local demo admin sign-in/i }).click();
  await page.getByRole("heading", { name: "Overview" }).waitFor({ timeout: 10000 });
  await page.getByText("Total Accounts").waitFor();

  // Navigate across core tabs cleanly
  for (const label of [
    "Users & Access",
    "Jobs",
    "Billing & Orders",
    "Pricing",
    "Moderation",
    "Operations",
    "Platform Controls",
    "Team",
    "Audit Log",
  ]) {
    await page.getByRole("button", { name: label }).first().click();
    await page.getByRole("heading", { name: label }).first().waitFor({ timeout: 5000 });
  }

  // Test live announcement banner & maintenance mode from Platform Controls
  await page.getByRole("button", { name: "Platform Controls" }).first().click();
  await page.getByPlaceholder("Leave empty to hide banner").fill("Live Launch Maintenance Notice");
  await page.getByRole("button", { name: /Save live changes/i }).click();
  await page.getByText("Platform controls updated live").waitFor();

  const meAfter = await (await fetch(base + "/api/me")).json();
  assert.equal(meAfter.announcement, "Live Launch Maintenance Notice");

  // Prices set here are the ones recruiters see, pay and are held to.
  const shot = (p, name) =>
    process.env.SHOTS &&
    p.screenshot({ path: process.env.SHOTS + "/" + name + ".png", fullPage: true });
  await page.getByRole("button", { name: "Team", exact: true }).first().click();
  await page.getByLabel("Google account email").fill("Helper@example.com");
  await page.getByLabel("Role", { exact: true }).selectOption("moderator");
  await page.getByRole("button", { name: "Add team member" }).click();
  await page.getByLabel("Role of helper@example.com").selectOption("support");
  await page.getByText("helper@example.com is now Support").waitFor();
  await shot(page, "team");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, "team-phone");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await page.getByText("helper@example.com was removed").waitFor();
  await page.getByRole("button", { name: "Pricing", exact: true }).first().click();
  const starter = page.getByRole("group", { name: "Starter" });
  await starter.getByLabel("Price per month (USD)").fill("300");
  await page.getByRole("button", { name: "Save prices" }).click();
  await page.getByRole("alert").getByText("Each bigger plan must cost more").waitFor();
  await shot(page, "pricing-error");
  // The browser logs the refused save as an error.
  assert.match(errors.pop(), /400/);
  await starter.getByLabel("Price per month (USD)").fill("120");
  await starter.getByLabel("Active jobs allowed").fill("1");
  await page.getByRole("button", { name: "Save prices" }).click();
  await page.getByText("Prices updated.").waitFor();
  assert.equal(await page.getByRole("alert").count(), 0);
  await shot(page, "pricing-admin");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, "pricing-admin-phone");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() =>
    fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ free_trial_days: "0", announcement_banner: "" }),
    }),
  );

  const buyer = await (await browser.newContext()).newPage();
  buyer.on("pageerror", (e) => errors.push(e.message));
  const send = async (path, data) =>
    (await buyer.request.post(base + "/api/" + path, { data })).status();
  const me = async () => (await buyer.request.get(base + "/api/me")).json();
  await send("demo", { recruiter: true });
  await send("recruiter", { name: "Buyer", company: "Lab", title: "HR", location: "Dubai, UAE" });
  await buyer.goto(base + "/#talent");
  await buyer.getByRole("button", { name: "Choose the Starter plan" }).waitFor();
  assert.deepEqual(await buyer.locator(".plan h2").allInnerTexts(), ["$120", "$250", "$500"]);
  await shot(buyer, "plans");
  await buyer.setViewportSize({ width: 390, height: 844 });
  await shot(buyer, "plans-phone");
  await buyer.setViewportSize({ width: 1280, height: 800 });
  const old = { plan: "pro", tier: "starter", monthlyUSD: 100 };
  assert.equal(await send("checkout", old), 409);
  assert.equal(await send("checkout", { ...old, tier: "free" }), 400);
  await buyer.getByRole("button", { name: "Choose the Starter plan" }).click();
  await buyer.locator("dialog").getByText("$120 / month").waitFor();
  await buyer.getByRole("button", { name: "Simulate payment" }).click();
  await buyer.waitForURL(/talent\/#company/);
  const job = {
    title: "Engineer", company: "Lab", location: "Dubai, UAE", mode: "Remote",
    type: "Full-time", salary: "Open", description: "Build", skills: "SQL",
  };
  assert.equal(await send("jobs", job), 200);
  assert.equal(await send("jobs", job), 403);
  await buyer.goto(base + "/talent/#post");
  await buyer.getByText("1 of 1 active jobs used.").waitFor();
  await shot(buyer, "post-full");
  await buyer.getByRole("link", { name: "choose a bigger plan" }).click();
  await buyer.getByText("Your current plan").waitFor();
  await shot(buyer, "plans-upgrade");
  assert.equal(await buyer.getByRole("button", { name: "Choose the Starter plan" }).count(), 0);
  await buyer.getByRole("button", { name: "Choose the Business plan" }).click();
  await buyer.getByText("converted by price").waitFor();
  await buyer.getByRole("button", { name: "Simulate payment" }).click();
  await buyer.waitForURL(/talent\/#company/);
  assert.equal(await send("jobs", job), 200);
  // Closing a job frees its place.
  assert.equal(await send("jobs/" + (await me()).posted[0].id + "/close", {}), 200);
  assert.equal((await me()).user.activeJobs, 1);

  // Maintenance blocks new activity but never payment confirmations
  const on = await page.evaluate(() =>
    fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ maintenance_mode: "true" }),
    }).then((r) => r.status),
  );
  assert.equal(on, 200);
  const post = async (path) =>
    (
      await fetch(base + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      })
    ).status;
  assert.equal(await post("/api/trial"), 503);
  assert.equal(await post("/api/confirm"), 401);
  assert.equal(await post("/stripe-events"), 400);

  assert.deepEqual(errors, []);
});

test("The dashboard session is short and risky actions need a recent sign-in", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const { app, run, one } = createAdminHarness(t);
  run("INSERT INTO users(id,email,name) VALUES('adm','admin@youhandpick.com','Owner')");
  run("INSERT INTO users(id,email,name) VALUES('u1','one@example.com','One')");
  const signIn = () => {
    run("DELETE FROM sessions");
    openDoor(run, "adm");
  };
  const url = await listen(t, app);
  const call = async (path, method = "GET", body) => {
    const r = await fetch(url + "/api/admin/" + path, {
      method,
      headers: {
        "x-test-uid": "adm",
        cookie,
        "Content-Type": "application/json",
      },
      body: body && JSON.stringify(body),
    });
    return r.ok ? r.status : (await r.json()).code;
  };
  const risky = [
    ["users/u1", "DELETE"],
    ["users/u1/access", "POST", { action: "revoke" }],
    ["users/u1/suspend", "POST", { suspended: true }],
    ["operations/revoke-all-sessions", "POST", {}],
    ["operations/backups/x", "GET"],
    ["settings", "PUT", { maintenance_mode: "true" }],
    ["export/users", "GET"],
    ["session/fresh", "POST", {}],
  ];

  signIn();
  t.mock.timers.tick(limits.fresh - 1);
  assert.equal(await call("users"), 200);
  assert.equal(await call("session/fresh", "POST", {}), 200);
  t.mock.timers.tick(1);
  assert.equal(await call("users"), 200);
  for (const action of risky) assert.equal(await call(...action), "signin");
  assert.equal(one("SELECT count(*) n FROM users").n, 2);
  assert.equal(one("SELECT count(*) n FROM platform_settings").n, 0);

  t.mock.timers.tick(limits.idle);
  assert.equal(await call("users"), "signin");

  // Activity cannot stretch a session past its total limit.
  signIn();
  for (let spent = 0; spent < limits.life; spent += limits.idle - 1) {
    assert.equal(await call("users"), 200);
    t.mock.timers.tick(limits.idle - 1);
  }
  assert.equal(await call("users"), "signin");

  signIn();
  assert.equal(await call("users/u1", "DELETE"), 200);
  run("DELETE FROM sessions");
  assert.equal(one("SELECT count(*) n FROM admin_logins").n, 0);
});

test("Weak admin passwords are refused and Google alone opens no data", async (t) => {
  for (const bad of [
    undefined,
    "short",
    "x".repeat(20),
    "my-Password-is-long-enough",
    "owner likes green tea",
    "a1b2c3d4".repeat(17),
  ])
    assert.ok(passwordProblem(bad, "Owner@example.com"), String(bad));
  assert.equal(passwordProblem("river candle orbit fern", "owner@example.com"), "");

  const { app, run, one } = createAdminHarness(t);
  run("INSERT INTO users(id,email,name) VALUES('adm','admin@youhandpick.com','Owner')");
  openDoor(run, "adm", Date.now(), "google");
  const url = await listen(t, app);
  const r = await fetch(url + "/api/admin/users", {
    headers: { "x-test-uid": "adm", cookie },
  });
  assert.equal(r.status, 403);

  // Someone else's Google account can never set a password, theirs or an admin's.
  run("DELETE FROM sessions");
  run("INSERT INTO users(id,email,name) VALUES('usr','stranger@example.com','Stranger')");
  openDoor(run, "usr", Date.now(), "google");
  const setPassword = (uid) =>
    fetch(url + "/api/admin/password", {
      method: "POST",
      headers: {
        ...(uid && { "x-test-uid": uid }),
        cookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "admin@youhandpick.com",
        password: "river candle orbit fern",
      }),
    }).then((res) => res.status);
  assert.equal(await setPassword("usr"), 404);
  assert.equal(await setPassword(), 404);
  assert.equal(one("SELECT count(*) n FROM admin_passwords").n, 0);
});

test("Each role reaches only its own part of the dashboard", async (t) => {
  const { app, run, one } = createAdminHarness(t);
  for (const [id, email] of [
    ["adm", "admin@youhandpick.com"],
    ["sup", "Support@example.com"],
    ["mod", "mod@example.com"],
    ["usr", "user@example.com"],
  ])
    run("INSERT INTO users(id,email,name) VALUES(?,?,?)", id, email, id);
  const url = await listen(t, app);
  let who = "adm";
  const as = (id) => {
    who = id;
    run("DELETE FROM sessions");
    openDoor(run, id);
  };
  const call = async (path, method = "GET", body) =>
    (
      await fetch(url + "/api/admin/" + path, {
        method,
        headers: {
          "x-test-uid": who,
          cookie,
          "Content-Type": "application/json",
        },
        body: body && JSON.stringify(body),
      })
    ).status;

  as("adm");
  const add = (email, role) => call("team", "PUT", { email, role });
  assert.equal(await add("support@example.com", "support"), 200);
  assert.equal(await add("mod@example.com", "moderator"), 200);
  assert.equal(await add("user@example.com", "owner"), 400);
  assert.equal(await add("user@example.com", "constructor"), 400);
  assert.equal(await add("not an email", "support"), 400);
  assert.equal(await add("admin@youhandpick.com", "support"), 409);

  const ownerOnly = [
    ["overview"],
    ["orders"],
    ["operations"],
    ["settings"],
    ["settings", "PUT", { maintenance_mode: "true" }],
    ["team"],
    ["team", "PUT", { email: "user@example.com", role: "support" }],
    ["team/mod%40example.com", "DELETE"],
    ["audit"],
    ["export/users"],
    ["operations/backup", "POST", {}],
    ["operations/revoke-all-sessions", "POST", {}],
    ["orders/x/status", "POST", {}],
    ["downloads/x/unlock", "POST", {}],
    ["users/usr/access", "POST", { action: "revoke" }],
    ["users/usr", "DELETE"],
  ];
  for (const [id, mine, others] of [
    ["sup", "users", ["jobs", "moderation"]],
    ["mod", "jobs", ["users", "users/usr"]],
  ]) {
    as(id);
    assert.equal(await call(mine), 200);
    for (const path of others) assert.equal(await call(path), 403, id + path);
    for (const action of ownerOnly)
      assert.equal(await call(...action), 403, id + " " + action[0]);
  }
  assert.equal(await call("moderation"), 200);

  // Support can suspend a customer, but not an owner or a colleague.
  as("sup");
  assert.equal(await call("users/usr/suspend", "POST", { suspended: true }), 200);
  for (const id of ["adm", "mod"]) {
    assert.equal(await call(`users/${id}/suspend`, "POST", { suspended: true }), 403);
    assert.equal(await call(`users/${id}/sessions/revoke`, "POST", {}), 403);
    assert.equal(await call(`users/${id}/profile`, "POST", { name: "x" }), 403);
  }

  // Removed people lose the dashboard at once, even with it open.
  assert.equal(await call("users"), 200);
  run("DELETE FROM admin_staff WHERE email='support@example.com'");
  assert.equal(await call("users"), 404);
  assert.equal(one("SELECT count(*) n FROM admin_staff").n, 1);

  // A new route without a role check would be open to the whole team.
  const source = await readFile("admin.js", "utf8");
  const routes = source.match(/app\.(get|post|put|patch|delete)\("\/api\/admin.*/g);
  assert.ok(routes.length > 30 && routes.every((r) => /auth, can\("/.test(r)));
});
