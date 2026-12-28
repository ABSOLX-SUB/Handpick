import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { configProblems, trialLength } from "./config.js";

const base = "http://127.0.0.1:4207";
async function start(t, env) {
  const server = spawn(
    process.execPath,
    [
      "--import",
      pathToFileURL(resolve("test-support/fake-services.js")).href,
      "server.js",
    ],
    {
      env: {
        ...process.env,
        PORT: "4207",
        BASE_URL: "https://handpick.example",
        NODE_ENV: "test",
        DEMO: "false",
        TRUST_PROXY: "1",
        GOOGLE_CLIENT_ID: "x",
        GOOGLE_CLIENT_SECRET: "x",
        STRIPE_SECRET_KEY: "x",
        STRIPE_WEBHOOK_SECRET: "x",
        OPENAI_API_KEY: "x",
        AI_CV_REVIEW: "true",
        TRIAL_DAYS: "",
        ...env,
      },
      stdio: ["ignore", "pipe", "ignore", "ipc"],
    },
  );
  t.after(async () => {
    server.kill();
    await once(server, "exit");
  });
  const wait = async (ms) => {
    server.send(ms);
    await once(server, "message");
  };
  const log = [];
  server.stdout.setEncoding("utf8");
  await new Promise((ready) =>
    server.stdout.on("data", (s) => {
      log.push(s);
      ready();
    }),
  );
  const event = (data) =>
    fetch(base + "/stripe-events", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "stripe-signature": "valid",
      },
      body: JSON.stringify(data),
    });
  async function signIn(name) {
    const jar = {};
    const call = async (path, body) => {
      const r = await fetch(base + "/api/" + path, {
        method: body ? "POST" : "GET",
        redirect: "manual",
        headers: {
          "Content-Type": "application/json",
          cookie: Object.entries(jar)
            .map((c) => c.join("="))
            .join("; "),
        },
        body: body && JSON.stringify(body),
      });
      for (const c of r.headers.getSetCookie()) {
        const [k, v] = c.split(";")[0].split("=");
        jar[k] = v;
      }
      return r;
    };
    await call("google");
    await call("callback?code=" + name + "&state=" + jar.oauth);
    return async (path, body) => {
      const r = await call(path, body);
      return { status: r.status, ...(await r.json()) };
    };
  }
  return { log, event, signIn, wait };
}

test("Payments, consent and public data hold up in production mode", async (t) => {
  const { log, event, signIn } = await start(t);
  const said = (s) => log.join("").includes(s);
  const boss = await signIn("boss");
  await boss("recruiter", {
    name: "Boss",
    company: "Lab",
    title: "HR",
    location: "Colombo",
  });
  const plan = { plan: "pro", tier: "starter", monthlyUSD: 100 };
  const end = Math.floor(Date.now() / 1000) + 864000;

  // A second tab replaces the first checkout. Both can never be paid.
  assert.equal((await boss("checkout", plan)).url, "https://pay.example/1");
  assert.equal((await boss("checkout", plan)).url, "https://pay.example/2");
  assert.ok(said("expired cs_1"));
  // Paid, but the webhook is late: the next attempt settles it instead of charging again.
  await event({
    type: "ignored",
    complete: "cs_2",
    sub: { id: "sub_1", status: "active", end },
  });
  assert.equal((await boss("me")).user.pro, false);
  assert.equal((await boss("checkout", plan)).status, 409);
  assert.equal((await boss("me")).user.pro, true);

  const job = await boss("jobs", {
    title: "Platform Engineer",
    company: "Lab",
    location: "Colombo",
    mode: "Hybrid",
    salary: "Open",
    description: "Run services",
    skills: "Kubernetes",
    type: "Full-time",
  });
  // The webhook stored the plan that was paid for.
  assert.deepEqual((await boss("me")).user.plan, { id: "starter", jobs: 3 });
  const visitor = await signIn("visitor");
  assert.equal((await visitor("job/" + job.id)).owner, 1);
  assert.ok((await visitor("jobs")).jobs.every((j) => j.owner === 1));

  // Only the candidate who agreed is sent to the AI service.
  for (const [name, aiConsent] of [
    ["agreed", true],
    ["private", undefined],
  ]) {
    const person = await signIn(name);
    const saved = await person("profile", {
      name,
      role: "Engineer",
      location: "Colombo",
      skills: "Linux",
      experience: "Ran services on EKS " + name + "-marker",
      aiConsent,
    });
    assert.equal(saved.status, 200);
    assert.equal((await person("jobs/" + job.id + "/apply", {})).status, 200);
  }
  const review = {
    job: job.id,
    pool: "applicants",
    required: "Kubernetes",
    preferred: "",
  };
  for (const [route, body] of [
    ["match", { job: job.id, pool: "applicants" }],
    ["cv/review", review],
  ]) {
    const result = await boss(route, body);
    assert.deepEqual(result.ai, { read: 1, basic: 1 }, route);
    assert.deepEqual(result.rows[0].matches, ["Kubernetes"]);
    assert.match(result.rows[0].status, /AI read$/);
    assert.match(result.rows[1].status, /Basic match$/);
    assert.ok(!("aiConsent" in result.rows[0]) && !result.rows[0].blocks);
  }
  assert.ok(!said("private-marker"));

  // A failed renewal ends access. An outage at Stripe never blocks the account.
  await event({
    type: "customer.subscription.updated",
    sub: { id: "sub_1", status: "past_due", end },
    data: { object: { id: "sub_1" } },
  });
  await event({ type: "ignored", down: true });
  const me = await boss("me");
  assert.equal(me.status, 200);
  assert.equal(me.user.pro, false);
  assert.equal((await boss("delete", {})).status, 503);
  await event({ type: "ignored", down: false });
  assert.equal((await boss("delete", {})).status, 200);
  assert.ok(said("canceled sub_1"));

  const forged = await fetch(base + "/stripe-events", {
    method: "POST",
    headers: { "Content-Type": "application/json", "stripe-signature": "no" },
    body: "{}",
  });
  assert.equal(forged.status, 400);
  assert.equal((await visitor("report-review", { id: [] })).status, 400);
  assert.equal((await fetch(base + "/healthz")).status, 200);
  assert.equal((await fetch(base + "/missing")).status, 404);
  // Separate visitors behind one proxy have separate limits.
  const remaining = async (ip) =>
    (
      await fetch(base + "/api/jobs", { headers: { "X-Forwarded-For": ip } })
    ).headers.get("x-ratelimit-remaining");
  await remaining("203.0.113.1");
  assert.equal(await remaining("203.0.113.2"), "179");
  let blocked;
  for (let i = 0; i < 180 && blocked?.status !== 429; i++)
    blocked = await fetch(base + "/api/me", {
      headers: { "X-Forwarded-For": "203.0.113.1" },
    });
  assert.equal(blocked.status, 429);
  assert.match((await blocked.json()).error, /Too many requests/);
});

const company = {
  name: "Boss",
  company: "Lab",
  title: "HR",
  location: "Colombo",
};
const day = 86400000;

test("The free trial works with no payment gateway and is used once", async (t) => {
  const { signIn, wait } = await start(t, {
    STRIPE_SECRET_KEY: "",
    STRIPE_WEBHOOK_SECRET: "",
  });
  const guest = await fetch(base + "/api/trial", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(guest.status, 401);

  const boss = await signIn("boss");
  assert.equal((await boss("trial", {})).status, 403);
  await boss("recruiter", company);
  let me = await boss("me");
  assert.equal(me.billing, false);
  assert.equal(me.trialDays, 14);
  assert.equal(me.user.pro, false);
  assert.equal((await boss("talent")).status, 403);

  // Double clicks and extra tabs start one trial. The client cannot pick its length.
  const from = Date.now();
  const tries = await Promise.all(
    Array.from({ length: 5 }, () =>
      boss("trial", { until: from * 2, trialDays: 999 }),
    ),
  );
  assert.deepEqual(
    tries.map((r) => r.status).sort(),
    [200, 409, 409, 409, 409],
  );
  me = await boss("me");
  assert.equal(me.user.pro, true);
  assert.equal(me.trialDays, 0);
  assert.ok(Math.abs(me.user.trialEnds - from - 14 * day) < 60000);
  assert.equal((await boss("talent")).status, 200);

  // Access holds until the last hour, then stops without a charge or data loss.
  await wait(14 * day - 3600000);
  assert.equal((await boss("me")).user.pro, true);
  await wait(3600000 + 60000);
  const ended = await boss("me");
  assert.equal(ended.user.pro, false);
  assert.equal(ended.user.trialEnds, me.user.trialEnds);
  assert.equal(ended.user.recruiter.company, "Lab");
  assert.equal((await boss("talent")).status, 403);
  assert.match((await boss("trial", {})).error, /already used/);
  const buy = await boss("checkout", { plan: "pro", tier: "starter", monthlyUSD: 100 });
  assert.match(buy.error, /not configured/);

  // Deleting the account does not reset the trial, and others are unaffected.
  assert.equal((await boss("delete", {})).status, 200);
  const again = await signIn("boss");
  await again("recruiter", company);
  assert.equal((await again("me")).trialDays, 0);
  assert.equal((await again("me")).user.trialEnds, 0);
  assert.equal((await again("trial", {})).status, 409);
  const other = await signIn("other");
  await other("recruiter", company);
  assert.equal((await other("trial", {})).status, 200);
});

test("Resumes are free only until a payment gateway is connected", async (t) => {
  const noGateway = { STRIPE_SECRET_KEY: "", STRIPE_WEBHOOK_SECRET: "" };
  const draft = {
    name: "Nila",
    role: "Engineer",
    email: "nila@example.com",
    skills: "SQL",
    template: 0,
  };
  const order = (extra) => ({ plan: "pdf", free: true, draft, ...extra });
  const profile = {
    name: "Nila",
    role: "Engineer",
    location: "Colombo",
    skills: "SQL",
  };
  await t.test("free, private to its owner and limited", async (t) => {
    const { signIn } = await start(t, noGateway);
    const nila = await signIn("nila");
    assert.equal((await nila("me")).freeResumes, true);
    assert.equal((await nila("checkout", order())).status, 403);
    await nila("profile", profile);
    assert.equal(
      (await nila("checkout", order({ draft: { template: 999 } }))).status,
      400,
    );
    const first = await nila("checkout", order());
    assert.equal(first.status, 200);
    assert.equal(first.amountUSD, 0);
    // The same resume again is one saved version, not two.
    assert.equal((await nila("checkout", order())).download, first.download);
    assert.equal((await nila("me")).downloads.length, 1);

    const other = await signIn("other");
    assert.equal((await other("download/" + first.download)).status, 403);
    assert.equal((await nila("checkout", { plan: "pro" })).status, 403);

    for (let i = 1; i < 20; i++)
      assert.equal(
        (await nila("checkout", order({ draft: { ...draft, name: "N" + i } })))
          .status,
        200,
      );
    const extra = order({ draft: { ...draft, name: "One more" } });
    assert.equal((await nila("checkout", extra)).status, 429);
    // The limit never blocks a version that is already saved.
    assert.equal((await nila("checkout", order())).status, 200);
  });
  await t.test("paid once a gateway exists", async (t) => {
    const { signIn } = await start(t);
    const nila = await signIn("nila");
    await nila("profile", profile);
    assert.equal((await nila("me")).freeResumes, false);
    assert.equal((await nila("checkout", order())).status, 409);
    const paid = await nila("checkout", order({ free: undefined }));
    assert.match(paid.url, /^https:\/\/pay\.example/);
    assert.equal((await nila("me")).downloads.length, 0);
  });
});
test("A paid plan follows a trial and never earns a new one", async (t) => {
  const { event, signIn, wait } = await start(t, { TRIAL_DAYS: "7" });
  const plan = { plan: "pro", tier: "starter", monthlyUSD: 100 };
  const boss = await signIn("boss");
  await boss("recruiter", company);
  const { until } = await boss("trial", {});
  assert.ok(Math.abs(until - Date.now() - 7 * day) < 60000);
  assert.match((await boss("checkout", plan)).error, /already active/);
  await wait(7 * day + 60000);
  assert.equal((await boss("checkout", plan)).url, "https://pay.example/1");
  const end = Math.floor((Date.now() + 37 * day) / 1000);
  await event({
    type: "checkout.session.completed",
    complete: "cs_1",
    sub: { id: "sub_1", status: "active", end },
  });
  let me = await boss("me");
  assert.equal(me.user.pro, true);
  assert.equal(me.user.trialEnds, 0);
  await event({
    type: "customer.subscription.deleted",
    data: { object: { id: "sub_1" } },
  });
  me = await boss("me");
  assert.equal(me.user.pro, false);
  assert.equal(me.trialDays, 0);
  assert.equal((await boss("trial", {})).status, 409);

  // Someone who paid without a trial cannot take one afterwards.
  const payer = await signIn("payer");
  await payer("recruiter", company);
  await payer("checkout", plan);
  await event({
    type: "checkout.session.completed",
    complete: "cs_2",
    sub: { id: "sub_2", status: "active", end },
  });
  assert.equal((await payer("trial", {})).status, 409);
  await event({
    type: "customer.subscription.deleted",
    data: { object: { id: "sub_2" } },
  });
  assert.equal((await payer("trial", {})).status, 409);
});

test("The live site runs the real hiring flow with nothing simulated", async (t) => {
  const { wait } = await start(t, {
    BASE_URL: base,
    TRUST_PROXY: "",
    STRIPE_SECRET_KEY: "",
    STRIPE_WEBHOOK_SECRET: "",
    OPENAI_API_KEY: "",
  });
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const errors = [];
  // Only Google's own page is replaced. The callback and session are real.
  async function visitor(name) {
    const context = await browser.newContext();
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/api/google*", async (route) => {
      const r = await route.fetch({ maxRedirects: 0 });
      const state = new URL(r.headers().location).searchParams.get("state");
      await route.fulfill({
        status: 302,
        headers: {
          "set-cookie": r.headers()["set-cookie"],
          location: "/api/callback?code=" + name + "&state=" + state,
        },
      });
    });
    return page;
  }
  const text = (page) => page.locator("body").innerText();
  const click = (page, name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const fake = /fictional people|simulat|explore demo|sample data|local demo/i;

  const boss = await visitor("boss");
  await boss.goto(base + "/talent/");
  await boss.getByText("No card needed").first().waitFor();
  // Visitors can see the plans before signing in.
  await click(boss, "Pricing");
  assert.deepEqual(
    await boss.locator("#pricing .plan h2").allInnerTexts(),
    ["$100", "$250", "$500"],
  );
  for (const [name, width] of [["landing-phone", 390], ["landing", 1280], ["landing-tight", 1020]]) {
    await boss.setViewportSize({ width, height: 800 });
    assert.ok(
      await boss.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      "No sideways scroll at " + width,
    );
    if (process.env.SHOTS) {
      await boss.locator("#pricing").screenshot({ path: process.env.SHOTS + "/" + name + ".png" });
      await boss.locator(".ht-header").screenshot({ path: process.env.SHOTS + "/" + name + "-head.png" });
    }
  }
  if (process.env.SHOTS)
    await boss.screenshot({ path: process.env.SHOTS + "/landing-view.png" });
  await boss.setViewportSize({ width: 1280, height: 720 });
  await boss.getByText("How much does Handpick Talent cost?").click();
  await boss
    .getByText("Starter is $100 a month with up to 3 active jobs.")
    .waitFor();
  assert.doesNotMatch(await text(boss), fake);
  // The dashboard address asks a visitor to sign in. There is no sample one.
  await boss.goto(base + "/talent/#company?tab=ai");
  await boss.getByText("Company sign-in").waitFor();
  assert.equal(await boss.locator(".work-layout").count(), 0);
  await boss.getByText("Continue with Google").click();
  for (const [name, value] of Object.entries(company))
    await boss.locator("[name=" + name + "]").fill(value);
  await click(boss, "Save profile");
  await click(boss, "Start free trial");
  await click(boss, "Start free trial, no card");
  await boss.getByText("Free trial: 14 days left.").waitFor();
  assert.doesNotMatch(await text(boss), fake);
  for (const mode of ["call", "answer"]) {
    await boss.goto(base + "/talent/#company?tab=interviews&mode=" + mode);
    await boss.locator(".iv-desk").first().waitFor();
    for (const name of ["Example", "Sample answer"])
      assert.equal(
        await boss.getByRole("button", { name, exact: true }).count(),
        0,
      );
  }
  const send = (page, path, data) =>
    page.request.post(base + "/api/" + path, {
      data,
      headers: { origin: base },
    });
  const job = await (
    await send(boss, "jobs", {
      title: "Platform Engineer",
      company: "Lab",
      location: "Colombo",
      mode: "Hybrid",
      salary: "Open",
      description: "Run services",
      skills: "Kubernetes",
      type: "Full-time",
    })
  ).json();
  const { posted } = await (await boss.request.get(base + "/api/me")).json();

  // The LinkedIn draft is real. Publishing stays off until LinkedIn is set up.
  await boss.goto(base + "/talent/#company?tab=linkedin");
  await boss.reload();
  await boss.getByText(/Publishing needs LinkedIn app credentials/).waitFor();
  assert.match(
    await boss.getByLabel("Post text", { exact: true }).inputValue(),
    /Platform Engineer at Lab/,
  );
  assert.ok(
    await boss.getByRole("button", { name: "Connect LinkedIn" }).isDisabled(),
  );
  assert.equal(
    (await send(boss, "linkedin/post", { ref: posted[0].shareKey })).status(),
    503,
  );
  assert.doesNotMatch(await text(boss), fake);
  if (process.env.SHOTS)
    await boss.screenshot({ path: process.env.SHOTS + "/linkedin.png" });

  const seeker = await visitor("seeker");
  await seeker.goto(base + "/#job?ref=" + posted[0].shareKey);
  await seeker.getByText("Platform Engineer").first().waitFor();
  // Made-up jobs cannot be shown on the real domain through a link.
  for (const query of ["ref=sample-1", "ref=preview&title=Fake&company=Bank"]) {
    await seeker.goto(base + "/#job?" + query);
    await seeker.getByText("Job unavailable").waitFor();
  }
  await seeker.goto(base + "/api/google");
  await seeker.waitForURL(base + "/#**");
  const saved = await send(seeker, "profile", {
    name: "Nila Perera",
    role: "Engineer",
    location: "Colombo",
    skills: "Kubernetes",
  });
  assert.equal(saved.status(), 200);
  assert.equal(
    (await send(seeker, "jobs/" + job.id + "/apply", {})).status(),
    200,
  );
  // No AI key: say so instead of returning canned text.
  const written = await send(seeker, "write", {
    role: "Engineer",
    skills: "Kubernetes",
  });
  assert.equal(written.status(), 503);
  assert.equal((await send(seeker, "demo", {})).status(), 403);
  // The resume builder gives both files for free, with no payment step.
  await seeker.evaluate(() =>
    sessionStorage.setItem(
      "draft",
      JSON.stringify({
        name: "Nila Perera",
        role: "Engineer",
        email: "nila@example.com",
        location: "Colombo",
        skills: "Kubernetes",
        template: 0,
      }),
    ),
  );
  await seeker.goto(base + "/#builder?download=1");
  await seeker.reload();
  await seeker.getByText("No card needed").waitFor();
  assert.doesNotMatch(
    await seeker.locator(".rp-checkout").innerText(),
    /\$|payment|stripe/i,
  );
  const saving = seeker.waitForEvent("download", { timeout: 20000 });
  await click(seeker, "Download PDF");
  assert.equal((await saving).suggestedFilename(), "Handpick-resume.pdf");
  await seeker.getByText("Your resumes").waitFor();
  const word = await seeker.request.get(
    base +
      (await seeker
        .locator('.rf-purchase a[href$="format=docx"]')
        .getAttribute("href")),
  );
  assert.equal(word.status(), 200);
  await seeker.goto(base + "/#builder");
  await seeker.getByText(/Get PDF and Word for free/).waitFor();
  await seeker.goto(base + "/#account");
  await seeker.getByText("Your resumes").waitFor();
  if (process.env.SHOTS)
    await seeker.screenshot({ path: process.env.SHOTS + "/account.png" });

  await boss.goto(base + "/talent/#company?tab=applicants");
  await boss.reload();
  await boss.getByText("Nila Perera").first().waitFor();

  // The dashboard closes when the trial does and explains why.
  await wait(14 * day + 60000);
  await boss.goto("about:blank");
  await boss.goto(base + "/talent/#company");
  await boss.getByText(/Your free trial ended on/).waitFor();
  await boss.getByText("Paid plans open soon.").waitFor();
  assert.equal(await boss.getByRole("button", { name: /^Choose/ }).count(), 0);
  if (process.env.SHOTS)
    await boss.screenshot({ path: process.env.SHOTS + "/plans-closed.png" });
  assert.deepEqual(errors, []);
});

test("Each site has its own address with one sign-in", async (t) => {
  // Chrome sends every *.localhost name to this computer.
  const jobs = "http://handpick.localhost:4207",
    talent = "http://talent.handpick.localhost:4207";
  const { wait } = await start(t, {
    BASE_URL: jobs,
    TALENT_URL: talent,
    TRUST_PROXY: "",
    STRIPE_SECRET_KEY: "",
    STRIPE_WEBHOOK_SECRET: "",
    FAKE_GOOGLE: "boss",
    ADMIN_EMAILS: "boss@example.com",
  });
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();

  await page.goto(jobs + "/");
  assert.match(await page.title(), /Handpick you/);
  // Old and mixed-up addresses reach the right site and keep the page.
  await page.goto(jobs + "/talent/#signin");
  await page.waitForURL(talent + "/#signin");
  await page.goto("about:blank");
  await page.goto(talent + "/talent/?a=1#signin");
  await page.getByText("Company sign-in").waitFor();
  assert.equal(new URL(page.url()).origin, talent);
  await page.goto("about:blank");
  await page.goto(talent + "/#job?ref=" + "0".repeat(24));
  await page.waitForURL(jobs + "/#job?ref=" + "0".repeat(24));

  // Links in LinkedIn posts open the job site from either address.
  for (const site of [jobs, talent]) {
    await page.goto("about:blank");
    await page.goto(site + "/j/" + "0".repeat(24));
    assert.equal(page.url(), jobs + "/#job?ref=" + "0".repeat(24));
  }

  // The admin page exists on one address. Its data exists for admins only.
  const visitor = await context.newPage();
  const visit = async (address) => {
    const r = await visitor.goto(address);
    return [r.status(), await r.text()];
  };
  const missing = await visit(talent + "/nothing-here");
  assert.equal(missing[0], 404);
  for (const path of ["/admin", "/admin/", "/admin/index.html"]) {
    assert.deepEqual(await visit(jobs + path), missing);
    assert.equal((await visit(talent + path))[0], 200);
  }
  for (const site of [jobs, talent]) {
    assert.deepEqual(
      await visit(site + "/api/admin/overview"),
      await visit(site + "/api/nothing-here"),
    );
  }

  // A sign-in on Talent also covers the job site, where the plan is chosen.
  // The older cookie for one address only must not win over the new one.
  await context.addCookies([{ name: "hp", value: "old", url: talent }]);
  await page.goto(talent + "/#signin");
  await page.getByText("Continue with Google").click();
  await page.waitForURL(jobs + "/#**");
  const session = (await context.cookies(jobs, talent)).filter(
    (c) => c.name === "hp",
  );
  assert.equal(session.length, 1);
  assert.equal(session[0].domain, ".handpick.localhost");
  for (const [name, value] of Object.entries(company))
    await page.locator("[name=" + name + "]").fill(value);
  await click("Save profile");
  await click("Start free trial");
  await click("Start free trial, no card");
  await page.waitForURL(talent + "/#company");
  await page.getByText("Free trial: 14 days left.").waitFor();
  const links = await page
    .locator("a[href*='#account'], a[href*='#terms'], a[href*='#privacy']")
    .evaluateAll((all) => all.map((a) => a.href));
  assert.ok(links.length >= 3 && links.every((a) => a.startsWith(jobs + "/#")));

  // First visit: Google proves the admin, who then chooses a password.
  const secret = "river candle orbit fern";
  const shot = (name) =>
    process.env.SHOTS &&
    page.screenshot({ path: process.env.SHOTS + "/" + name + ".png" });
  const heading = (name) => page.getByRole("heading", { name }).waitFor();
  const tryLogin = (email, password) =>
    page.evaluate(
      ([email, password]) =>
        fetch("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        }).then(async (r) => [r.status, (await r.json()).error]),
      [email, password],
    );
  await page.goto(jobs + "/#account");
  await page.getByRole("link", { name: "Admin console" }).click();
  await page.waitForURL(talent + "/admin/");
  await heading("Create your password");
  assert.equal((await visit(talent + "/api/admin/users"))[0], 403);
  await page.getByLabel("New password").fill("password password");
  await click("Save password");
  await page.getByRole("alert").getByText("too easy to guess").waitFor();
  await shot("admin-create");
  await page.getByLabel("New password").fill(secret);
  await click("Save password");
  await heading("Overview");
  const door = (await context.cookies(talent)).find((c) => c.name === "hpa");
  assert.ok(door.httpOnly && door.sameSite === "Strict");
  assert.equal(door.domain, "talent.handpick.localhost");

  // Signed out, only the right email and password open it again.
  await click("Sign out");
  await heading("Administrator sign-in");
  const wrong = [401, "Wrong email or password."];
  assert.deepEqual(await tryLogin("boss@example.com", "wrong"), wrong);
  assert.deepEqual(await tryLogin("nobody@example.com", secret), wrong);
  assert.equal((await tryLogin("boss@example.com", { a: 1 }))[0], 400);
  await page.getByLabel("Email").fill("Boss@example.com");
  await page.getByLabel("Password", { exact: true }).fill("not the password");
  await click("Sign in");
  await page.getByRole("alert").getByText(wrong[1]).waitFor();
  await shot("admin-login");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("admin-login-phone");
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByLabel("Password", { exact: true }).fill(secret);
  await click("Sign in");
  await heading("Overview");

  // A copied 30-day site cookie opens nothing without the password.
  await context.clearCookies({ name: "hpa" });
  assert.equal((await visit(talent + "/api/admin/users"))[0], 403);
  await page.goto(talent + "/admin/#users");
  await page.reload();
  await page.getByLabel("Email").fill("boss@example.com");
  await page.getByLabel("Password", { exact: true }).fill(secret);
  await click("Sign in");
  await heading("Users & Access");

  // After an hour of work, a risky action asks again and changes nothing.
  for (let i = 0; i < 2; i++) {
    await wait(31 * 60000);
    assert.equal((await visit(talent + "/api/admin/users"))[0], 200);
  }
  await click("Export CSV");
  await page.getByText("Nothing was changed.").waitFor();
  await shot("admin-confirm");
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Password", { exact: true }).fill(secret);
  await dialog.getByRole("button", { name: "Sign in" }).click();
  await dialog.waitFor({ state: "hidden" });
  const saved = page.waitForEvent("download");
  await click("Export CSV");
  assert.match((await saved).suggestedFilename(), /^handpick-users/);

  // Guessing is stopped, for real and unknown emails alike.
  for (const email of ["boss@example.com", "nobody@example.com"]) {
    let last;
    for (let i = 0; i < 11; i++) last = await tryLogin(email, "guess " + i);
    assert.equal(last[0], 429);
  }

  // A forgotten password is replaced with Google, and the old one stops working.
  await click("Sign out");
  await click("Set or reset password with Google");
  await heading("Reset your password");
  await page.getByLabel("New password").fill("marble window sunset lake");
  await click("Save password");
  await heading("Users & Access");
  await wait(16 * 60000);
  assert.deepEqual(await tryLogin("boss@example.com", secret), wrong);

  // AI reading is an explicit choice in the profile, off until ticked.
  await page.goto(jobs + "/#profile");
  const consent = page.locator("[name=aiConsent]");
  await consent.waitFor();
  assert.equal(await consent.isChecked(), false);
  for (const [name, value] of Object.entries({
    role: "Engineer",
    location: "Colombo, Sri Lanka",
    skills: "SQL",
  }))
    await page.locator("[name=" + name + "]").fill(value);
  await consent.check();
  if (process.env.SHOTS)
    await page.screenshot({
      path: process.env.SHOTS + "/profile.png",
      fullPage: true,
    });
  await click("Save profile");
  await page.waitForURL(jobs + "/#account?matches=1");
  const kept = await page.evaluate(() =>
    fetch("/api/me").then((r) => r.json()),
  );
  assert.ok(kept.user.aiConsent);
  // The new pages link to the recruiter site by its own address.
  await page.goto(jobs + "/#about");
  assert.equal(
    await page.getByText("Meet Handpick Talent").getAttribute("href"),
    talent + "/",
  );

  // Writes work from both sites and from nowhere else.
  const write = () =>
    page.evaluate(() =>
      fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }).then((r) => r.json()),
    );
  assert.match((await write()).error, /Demo disabled/);
  await page.goto(jobs + "/#account");
  await page.getByText(/Free trial until/).waitFor();
  assert.match((await write()).error, /Demo disabled/);
  const foreign = await fetch(base + "/api/logout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin: "http://evil.handpick.localhost:4207",
    },
    body: "{}",
  });
  assert.equal(foreign.status, 403);

  // Signing out on one site signs out of both.
  await click("Log out");
  await page.getByText("Sign up", { exact: true }).first().waitFor();
  await page.goto(talent + "/#company");
  await page.getByText("Company sign-in").waitFor();
  // Signing in from the job site returns there.
  await page.goto(jobs + "/api/google");
  await page.waitForURL(jobs + "/**");
  await page.getByText("Handpick Talent").first().waitFor();
  assert.deepEqual(errors, []);
});

test("Unsafe production settings stop the server", () => {
  const good = {
    DEMO: "false",
    BASE_URL: "https://handpick.example",
    GOOGLE_CLIENT_ID: "x",
    GOOGLE_CLIENT_SECRET: "x",
    TRUST_PROXY: "1",
  };
  assert.deepEqual(configProblems({}).errors, []);
  assert.deepEqual(configProblems(good).errors, []);
  for (const change of [
    { BASE_URL: "http://handpick.example" },
    { BASE_URL: "https://handpick.example/" },
    { BASE_URL: "" },
    { GOOGLE_CLIENT_ID: "" },
    { STRIPE_SECRET_KEY: "x" },
    { MAIL_ENCRYPTION_KEY: "short" },
    { TRUST_PROXY: "true" },
    { TRIAL_DAYS: "30" },
    { TALENT_URL: "http://talent.handpick.example" },
    { TALENT_URL: "https://talent.handpick.example/" },
    { TALENT_URL: "https://handpick.example" },
    { TALENT_URL: "https://talent.other.example" },
  ])
    assert.equal(configProblems({ ...good, ...change }).errors.length, 1);
});

test("Talent may use a subdomain of the job site", () => {
  const { errors } = configProblems({
    DEMO: "false",
    BASE_URL: "https://handpick.example",
    TALENT_URL: "https://talent.handpick.example",
    GOOGLE_CLIENT_ID: "x",
    GOOGLE_CLIENT_SECRET: "x",
  });
  assert.deepEqual(errors, []);
});

test("The trial is 7 or 14 days", () => {
  assert.equal(trialLength({}), 14);
  assert.equal(trialLength({ TRIAL_DAYS: "7" }), 7);
  assert.equal(trialLength({ TRIAL_DAYS: "14" }), 14);
});

test("Backup copies a live database and keeps 14 files", () => {
  const dir = mkdtempSync(join(tmpdir(), "handpick-backup-"));
  try {
    mkdirSync(join(dir, "data"));
    const db = new DatabaseSync(join(dir, "data", "handpick.sqlite"));
    db.exec(
      "PRAGMA journal_mode=WAL; CREATE TABLE a(b); INSERT INTO a VALUES(7)",
    );
    for (let i = 0; i < 15; i++) {
      const r = spawnSync(process.execPath, [resolve("backup.js")], {
        cwd: dir,
        env: { ...process.env, DEMO: "false", BACKUP_DIR: "" },
      });
      assert.equal(r.status, 0, String(r.stderr));
    }
    db.close();
    const files = readdirSync(join(dir, "data", "backups"));
    assert.equal(files.length, 14);
    const copy = new DatabaseSync(join(dir, "data", "backups", files.at(-1)));
    assert.equal(copy.prepare("SELECT b FROM a").get().b, 7);
    copy.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Daily backup scheduler runs once per day and skips when a fresh snapshot exists", async () => {
  const { maybeDailyBackup } = await import("./backup.js");
  const dir = mkdtempSync(join(tmpdir(), "handpick-daily-backup-"));
  const prevCwd = process.cwd();
  try {
    mkdirSync(join(dir, "data"));
    const db = new DatabaseSync(join(dir, "data", "handpick.sqlite"));
    db.exec(
      "PRAGMA journal_mode=WAL; CREATE TABLE t(v); INSERT INTO t VALUES(42)",
    );
    process.chdir(dir);
    const env = { DEMO: "false", BACKUP_DIR: "" };
    const first = await maybeDailyBackup(env);
    assert.ok(first, "first daily backup should be created");
    const second = await maybeDailyBackup(env);
    assert.equal(second, null, "second run within 23h should skip");
    db.close();
    const files = readdirSync(join(dir, "data", "backups"));
    assert.equal(files.length, 1);
  } finally {
    process.chdir(prevCwd);
    rmSync(dir, { recursive: true, force: true });
  }
});
