import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  setupAlerts,
  digestJobs,
  sendDailyAlerts,
  mailService,
  setAlert,
  unsubscribe,
  alertPreference,
} from "./job-alerts.js";
import { setupOffers, chooseOffers, offerChoice } from "./job-offers.js";

const evening = Date.parse("2026-12-21T14:30:00Z");
const user = {
  id: "seeker",
  role: "Product Designer",
  skills: "Figma, Prototyping",
  location: "Colombo, Sri Lanka",
};
const fast = async () => {};
function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
 CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,role TEXT,skills TEXT,location TEXT);
 CREATE TABLE jobs(id INTEGER PRIMARY KEY,title TEXT,company TEXT,location TEXT,mode TEXT,owner TEXT,country TEXT,skills TEXT,created INTEGER,shareKey TEXT,active INTEGER);
 CREATE TABLE actions(uid TEXT,job INTEGER,kind TEXT);
 CREATE VIRTUAL TABLE openings USING fts5(title,company,mode,location,skills,type);
 CREATE TRIGGER add_job AFTER INSERT ON jobs BEGIN INSERT INTO openings(rowid,title,company,mode,location,skills) VALUES(new.id,new.title,new.company,new.mode,new.location,new.skills); END;
 `);
  db.prepare("INSERT INTO users VALUES(?,?,?,?,?)").run(
    user.id,
    "test@example.com",
    user.role,
    user.skills,
    user.location,
  );
  setupOffers(db);
  setupAlerts(db);
  const add = (id, title, country = "lk", skills = "", days = 0) =>
    db
      .prepare(
        "INSERT INTO jobs VALUES(?,?,?,'City','Hybrid','company',?,?,?,?,1)",
      )
      .run(
        id,
        title,
        "Finch & Co",
        country,
        skills,
        evening - days * 86400000,
        String(id).padStart(24, "0"),
      );
  add(9, "Product Manager");
  add(1, "Product Designer", "in");
  add(2, "Product Designer <demo>");
  add(3, "UX Researcher", "lk", "Figma");
  add(4, "Product Designer", "lk", "", 8);
  add(5, "Product Designer");
  add(6, "Product Designer");
  add(7, "Product Designer");
  db.exec(
    "INSERT INTO actions VALUES('seeker',5,'apply'); UPDATE jobs SET owner='seeker' WHERE id=6; UPDATE jobs SET active=0 WHERE id=7;",
  );
  return { db, add };
}
test("Email consent is separate. Alerts skip applied, owned, closed, old and previously sent jobs", async (t) => {
  const { db, add } = fixture(t);
  const messages = [],
    send = async (message) => messages.push(message);
  chooseOffers(db, user.id, true, "account");
  await sendDailyAlerts(db, send, evening, fast);
  assert.equal(messages.length, 0);
  chooseOffers(db, user.id, false, "account");
  setAlert(db, user.id, true);
  assert.equal(offerChoice(db, user.id).enabled, false);
  assert.deepEqual(
    digestJobs(db, user, evening).map((j) => j.id),
    [2, 3, 1],
  );
  await sendDailyAlerts(db, send, evening - 1, fast);
  await sendDailyAlerts(db, null, evening, fast);
  assert.equal(messages.length, 0);
  await Promise.all([
    sendDailyAlerts(db, send, evening, fast),
    sendDailyAlerts(db, send, evening, fast),
  ]);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].email, "test@example.com");
  const token = messages[0].token;
  add(8, "Product Designer");
  await sendDailyAlerts(db, send, evening + 2000, fast);
  assert.equal(messages.length, 1);
  await sendDailyAlerts(db, send, evening + 86400000, fast);
  assert.deepEqual(
    messages[1].jobs.map((j) => j.id),
    [8],
  );
  await sendDailyAlerts(db, send, evening + 2 * 86400000, fast);
  assert.equal(messages.length, 2);
  assert.equal(unsubscribe(db, token), true);
  assert.equal(alertPreference(db, user.id), false);
  setAlert(db, user.id, true);
  unsubscribe(db, token);
  assert.equal(alertPreference(db, user.id), true);
  db.exec("DELETE FROM users");
  for (const tab of ["alert_jobs", "alert_days", "job_alerts"])
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM " + tab).get().n, 0);
});
test("Disabled delivery stays offline. Provider receives escaped job links and unsubscribe details", async (t) => {
  const { db } = fixture(t);
  const sent = [],
    options = {
      env: { RESEND_API_KEY: "test", JOB_ALERT_FROM: "jobs@example.org" },
      base: "https://jobs.example.org",
      request: async (url, opts) => {
        sent.push([url, opts]);
        return { ok: true, json: async () => ({ id: "fake-id" }) };
      },
    };
  assert.equal(mailService({ ...options, demo: true }), null);
  assert.equal(mailService({ ...options, env: {} }), null);
  assert.equal(
    mailService({ ...options, base: "http://localhost:4080" }),
    null,
  );
  setAlert(db, user.id, true);
  await sendDailyAlerts(db, mailService(options), evening, fast);
  assert.equal(sent.length, 1);
  const [url, opts] = sent[0],
    msg = JSON.parse(opts.body);
  assert.equal(url, "https://api.resend.com/emails");
  assert.match(opts.headers["Idempotency-Key"], /^handpick-2026-12-21-/);
  assert.deepEqual(msg.to, ["test@example.com"]);
  assert.match(msg.html, /&lt;demo&gt;/);
  assert.match(msg.text, /#job\?ref=0+2/);
  assert.match(msg.html, /#unsubscribe\?key=[0-9a-f]{64}/);
  assert.match(
    msg.headers["List-Unsubscribe"],
    /\/alerts\/leave\/[0-9a-f]{64}/,
  );
  assert.doesNotMatch(msg.text, /Figma|Prototyping/);
});
