import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import express from "express";
import { installLinkedIn } from "./linkedin.js";
import { linkedInDraft } from "./linkedin-text.js";
import { wallTime } from "./interview-time.js";
const ref = "a".repeat(24);
const author = "urn:li:person:recruiter";
const page = "urn:li:organization:42";
const sample = { ref, author, body: "Now hiring a designer", schedule: null };
const later = () => {
  const zone = "Asia/Colombo";
  const [date, time] = wallTime(Date.now() + 3600000, zone).split("T");
  return { ...sample, schedule: { date, time, zone } };
};
async function fixture(
  t,
  { pages = false, demo = false, issue, waitForExchange } = {},
) {
  const app = express();
  const db = new DatabaseSync(":memory:");
  const one = (q, ...p) => db.prepare(q).get(...p),
    all = (q, ...p) => db.prepare(q).all(...p),
    run = (q, ...p) => db.prepare(q).run(...p);
  db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY,paid INTEGER);
 CREATE TABLE sessions(uid TEXT,hash TEXT,expires INTEGER);
 CREATE TABLE jobs(id INTEGER PRIMARY KEY,owner TEXT,shareKey TEXT,active INTEGER,created INTEGER);
 INSERT INTO users VALUES ('a',1),('b',1);`);
  run("INSERT INTO jobs VALUES(1,'a',?,1,?)", ref, Date.now());
  for (const uid of ["a", "b"])
    run(
      "INSERT INTO sessions VALUES(?,?,?)",
      uid,
      createHash("sha256").update(uid).digest("hex"),
      Date.now() + 600000,
    );
  const isPro = (u) => u?.paid === 1;
  app.use(express.json(), (req, res, next) => {
    req.user = one("SELECT * FROM users WHERE id=?", req.headers.uid);
    req.cookies = { hp: req.headers.sid || req.headers.uid };
    next();
  });
  const pass = (req, res, next) => next();
  const sent = [];
  const request = async (url, init) => {
    const pathname = new URL(url).pathname;
    if (pathname === "/oauth/v2/accessToken") {
      if (waitForExchange) await waitForExchange();
      return Response.json({
        access_token: "private-access",
        expires_in: 86400,
      });
    }
    assert.equal(init.headers.Authorization, "Bearer private-access");
    if (pathname === "/v2/userinfo")
      return Response.json({ sub: "recruiter", name: "Alex" });
    if (pathname === "/rest/organizationAcls")
      return Response.json({
        elements: [
          { state: "APPROVED", role: "ADMINISTRATOR", organization: page },
          {
            state: "REQUESTED",
            role: "ADMINISTRATOR",
            organization: "urn:li:organization:56",
          },
        ],
      });
    if (pathname === "/rest/organizations/42")
      return Response.json({ localizedName: "Our agency" });
    sent.push({ pathname, body: JSON.parse(init.body), headers: init.headers });
    if (issue === "timeout") throw Error("timeout");
    return new Response(null, {
      status: issue || 201,
      headers: { "x-restli-id": "urn:li:share:123" },
    });
  };
  const tick = installLinkedIn({
    app,
    db,
    all,
    one,
    run,
    demo,
    isPro,
    request,
    base: "https://talent.example.com",
    env: {
      MAIL_ENCRYPTION_KEY: randomBytes(32).toString("base64"),
      LINKEDIN_CLIENT_ID: "app",
      LINKEDIN_CLIENT_SECRET: "secret",
      PUBLIC_JOBS_URL: "https://jobs.example.com",
      LINKEDIN_PAGES_VERSION: pages ? "202608" : "",
    },
    auth: pass,
    pro: (req, res, next) => (isPro(req.user) ? next() : res.sendStatus(403)),
    rateLimit: () => pass,
    check: (value, message, status = 400) => {
      if (!value) throw Object.assign(Error(message), { status });
    },
  });
  app.use((err, req, res, next) =>
    res.status(err.status || 500).json({ error: err.message }),
  );
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    db.close();
  });
  const call = (path = "", body, uid = "a", sid = uid) =>
    fetch(
      "http://127.0.0.1:" +
        server.address().port +
        (path.startsWith("/j/") ? "" : "/api/linkedin") +
        path,
      {
        method: body ? "POST" : "GET",
        redirect: "manual",
        headers: { uid, sid, "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      },
    );
  const connect = async () => {
    const { url } = await (await call("/connect", {})).json();
    const params = new URL(url).searchParams;
    assert.ok(params.get("scope").includes("w_member_social"));
    assert.equal(params.get("scope").includes("w_organization_social"), pages);
    const path = "/callback?code=abc&state=" + params.get("state");
    const result = await call(path);
    assert.match(result.headers.get("location"), /connection=connected$/);
    return path;
  };
  return { call, tick, one, run, connect, sent };
}
test("draft reflects job, not internal budgets, recruiter email or applicant data", () => {
  const output = linkedInDraft({
    title: "QA Engineer",
    company: "Example",
    mode: "Remote",
    type: "Full-time",
    skills: "Python, Selenium",
    location: "Colombo",
    description: "Test software.",
    budget: "private",
    email: "private",
    applicants: "private",
  });
  for (const s of [
    "QA Engineer",
    "Example",
    "Remote",
    "Python",
    "Colombo",
    "Test software.",
    "#Hiring",
  ])
    assert.ok(output.includes(s));
  assert.doesNotMatch(output, /private/);
});
test("demo cannot reach the LinkedIn API", async (t) => {
  const { call, tick } = await fixture(t, { demo: true });
  assert.equal(tick, null);
  assert.equal((await call("/connect", {})).status, 404);
  assert.equal((await call("/post", sample)).status, 404);
});
test("OAuth callback is bound to one session and state and returns no access token", async (t) => {
  const { call, connect, one } = await fixture(t);
  const { url } = await (await call("/connect", {})).json();
  const state = new URL(url).searchParams.get("state");
  const fail = await call(
    "/callback?code=test&state=" + state,
    undefined,
    "a",
    "other",
  );
  assert.match(fail.headers.get("location"), /connection=error/);
  const path = await connect();
  assert.match((await call(path)).headers.get("location"), /connection=error/);
  assert.notEqual(
    one("SELECT secret FROM linkedin_accounts").secret,
    "private-access",
  );
  assert.doesNotMatch(await (await call()).text(), /private-access|secret/);
});
test("only the job owner can publish to a connected account, with a stable public URL", async (t) => {
  const { call, connect, sent } = await fixture(t);
  assert.equal((await call("/post", sample)).status, 403);
  await connect();
  assert.equal((await call("/post", sample, "b")).status, 404);
  assert.equal((await call("/post", { ...sample, author: page })).status, 403);
  assert.equal(
    (await call("/post", { ...sample, body: "a".repeat(3000) })).status,
    400,
  );
  const results = await Promise.all([
    call("/post", sample),
    call("/post", sample),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(sent.length, 1);
  const [event] = sent;
  assert.equal(event.pathname, "/v2/ugcPosts");
  assert.equal(
    event.body.specificContent["com.linkedin.ugc.ShareContent"].shareCommentary
      .text,
    sample.body + "\n\nhttps://jobs.example.com/j/" + ref,
  );
  assert.equal(
    (await call("/j/" + ref)).headers.get("location"),
    "https://jobs.example.com/#job?ref=" + ref,
  );
  assert.equal((await (await call()).json()).posts[0].state, "published");
});
test("scheduled Page posts wait until due and are claimed once", async (t) => {
  const { call, connect, tick, sent, run } = await fixture(t, { pages: true });
  await connect();
  const payload = { ...later(), author: page };
  assert.equal(
    (await call("/post", { ...payload, author: "urn:li:organization:56" }))
      .status,
    403,
  );
  const { posts } = await (await call("/post", payload)).json();
  assert.equal(posts[0].zone, "Asia/Colombo");
  assert.ok(Math.abs(posts[0].due - Date.now() - 3600000) < 61000);
  await tick();
  assert.equal(sent.length, 0);
  run("UPDATE linkedin_posts SET due=0");
  await Promise.all([tick(), tick()]);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].pathname, "/rest/posts");
  assert.equal(sent[0].body.author, page);
  assert.equal(sent[0].headers["Linkedin-Version"], "202608");
  assert.match(sent[0].body.commentary, /jobs.example.com/);
});
test("stop queued posts on cancellation, job closure, deletion and disconnect", async (t) => {
  const { call, connect, tick, sent, run, one } = await fixture(t);
  await connect();
  const queue = async () => {
    const { posts } = await (await call("/post", later())).json();
    return { id: posts[0].id };
  };
  const item = await queue();
  assert.equal((await call("/cancel", item, "b")).status, 409);
  assert.equal((await call("/cancel", item)).status, 200);
  await queue();
  run("UPDATE jobs SET active=0");
  assert.equal(one("SELECT * FROM linkedin_posts"), undefined);
  run("UPDATE jobs SET active=1");
  await queue();
  await call("/disconnect", {});
  assert.equal(one("SELECT * FROM linkedin_posts"), undefined);
  await connect();
  await queue();
  run("DELETE FROM jobs");
  assert.equal(one("SELECT * FROM linkedin_posts"), undefined);
  await tick();
  assert.equal(sent.length, 0);
});
test("reject invalid schedules and check entitlement again at dispatch", async (t) => {
  const { call, connect, tick, sent, run, one } = await fixture(t);
  await connect();
  for (const schedule of [
    undefined,
    {},
    { date: "2001-01-01", time: "00:00", zone: "UTC" },
    { ...later().schedule, zone: "not-a-zone" },
  ]) {
    assert.equal((await call("/post", { ...sample, schedule })).status, 400);
  }
  run("UPDATE jobs SET created=?", Date.now() - 30 * 86400000 + 90000);
  assert.equal((await call("/post", later())).status, 400);
  run("UPDATE jobs SET created=?", Date.now());
  await call("/post", later());
  run("UPDATE users SET paid=0");
  run("UPDATE linkedin_posts SET due=0");
  await tick();
  assert.equal(one("SELECT state FROM linkedin_posts").state, "failed");
  assert.equal(sent.length, 0);
});
test("uncertain delivery cannot trigger an automatic or double-click retry", async (t) => {
  const { connect, call, tick, sent } = await fixture(t, { issue: "timeout" });
  await connect();
  const { posts } = await (await call("/post", sample)).json();
  assert.equal(posts[0].state, "unknown");
  await tick();
  assert.equal((await call("/post", sample)).status, 409);
  assert.equal(sent.length, 1);
});
test("disconnect invalidates an in-flight authorization and blocks replay", async (t) => {
  const start = Promise.withResolvers();
  const finish = Promise.withResolvers();
  const { call, one } = await fixture(t, {
    waitForExchange: () => {
      start.resolve();
      return finish.promise;
    },
  });
  const { url } = await (await call("/connect", {})).json();
  const callback =
    "/callback?code=abc&state=" + new URL(url).searchParams.get("state");
  const attempt = call(callback);
  await start.promise;
  try {
    assert.match(
      (await call(callback)).headers.get("location"),
      /connection=error/,
    );
    await call("/disconnect", {});
  } finally {
    finish.resolve();
  }
  assert.match((await attempt).headers.get("location"), /connection=error/);
  assert.equal(one("SELECT member FROM linkedin_accounts"), undefined);
});
test("renewing authorization cannot switch a recruiter's LinkedIn identity", async (t) => {
  const { call, connect, run, one } = await fixture(t);
  await connect();
  run("UPDATE linkedin_accounts SET member='urn:li:person:other'");
  const { url } = await (await call("/connect", {})).json();
  const state = new URL(url).searchParams.get("state");
  const response = await call("/callback?code=abc&state=" + state);
  assert.match(response.headers.get("location"), /connection=different/);
  assert.equal(
    one("SELECT member FROM linkedin_accounts").member,
    "urn:li:person:other",
  );
});
test("permission denial is visible and never retried in the background", async (t) => {
  const { call, connect, tick, sent } = await fixture(t, { issue: 403 });
  await connect();
  const { posts } = await (await call("/post", sample)).json();
  assert.equal(posts[0].state, "failed");
  assert.match(posts[0].detail, /Reconnect/);
  await tick();
  assert.equal(sent.length, 1);
});
test("expired credentials stop scheduled delivery", async (t) => {
  const { call, connect, run, tick, sent, one } = await fixture(t);
  await connect();
  await call("/post", later());
  run("UPDATE linkedin_accounts SET expires=0");
  run("UPDATE linkedin_posts SET due=0");
  await tick();
  assert.equal(sent.length, 0);
  assert.equal(one("SELECT state FROM linkedin_posts").state, "failed");
});
