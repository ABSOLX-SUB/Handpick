import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { grantMonth, plansSetting, recruiterPlans } from "./recruiter-plans.js";
import { templates, layouts, palettes, example, resumeHTML } from "./resume.js";
import { resumeExamples, exampleDraft } from "./resume-examples.js";
import {
  itQuestions,
  itSpecialties,
  quickRoles,
  resolveITRole,
  roleCount,
  searchITRoles,
} from "./it-roles.js";

test("IT roles, aliases, search filters and resume questions stay consistent", () => {
  const all = searchITRoles();
  assert.equal(new Set(all.map((r) => r.title)).size, roleCount);
  assert.ok(roleCount >= 186);
  for (const title of quickRoles)
    assert.equal(resolveITRole(title)?.title, title);
  for (const group of itSpecialties) {
    assert.equal(searchITRoles("", group.name).length, group.roles.length);
    for (const { title, aliases } of group.roles) {
      for (const term of [title, ...aliases]) {
        assert.equal(resolveITRole(term)?.title, title);
        assert.equal(searchITRoles(term)[0]?.title, title);
      }
      const profile = itQuestions(title, {});
      for (const key of [
        "skills",
        "skillQuestion",
        "work",
        "result",
        "project",
        "projectHint",
      ]) {
        assert.ok(profile[key], title + " needs " + key);
      }
    }
  }
  assert.equal(searchITRoles("front end")[0].title, "Frontend Developer");
  assert.equal(searchITRoles("React")[0].title, "React Developer");
  assert.equal(searchITRoles("SRE", "Mobile development").length, 0);
  assert.ok(searchITRoles("internship").length >= 10);
  assert.ok(
    searchITRoles("internship").every((r) => r.title.endsWith(" Intern")),
  );
  assert.equal(searchITRoles("Sr. iOS Developer")[0].title, "iOS Developer");
  assert.match(itQuestions("Senior iOS Developer", {}).skills, /Swift/);
  assert.match(itQuestions("SRE", {}).skills, /Prometheus/);
  assert.equal(
    itQuestions("Custom job title", { skills: "User-defined skills" }).skills,
    "User-defined skills",
  );
});

test("templates produce unique, escaped documents", () => {
  const documents = templates.map((t, template) =>
    resumeHTML({ ...example, template, name: "<script>test</script>" }),
  );
  assert.equal(layouts.length, 44);
  assert.equal(new Set(layouts.map((x) => x.id)).size, layouts.length);
  assert.equal(
    new Set(layouts.map((x) => documents[x.id * palettes.length])).size,
    layouts.length,
  );
  assert.equal(new Set(documents).size, 44 * palettes.length);
  assert.ok(documents.every((d) => !d.includes("<script>")));
});
test("ATS examples print in order with selectable work history and no photos", async () => {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const ats = layouts.find((l) => l.name === "ATS Classic");
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      javaScriptEnabled: false,
      offline: true,
    });
    const normalise = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    for (const [index, sample] of resumeExamples.entries()) {
      const draft = exampleDraft(sample);
      await page.setContent(
        resumeHTML({ ...draft, template: ats.preferred }, index),
      );
      assert.equal(
        await page.locator("img, table, .portrait, header, footer").count(),
        0,
      );
      assert.equal(await page.locator(".entry li").count(), 11);
      const pdf = await page.pdf({
        format: "A4",
        preferCSSPageSize: true,
        printBackground: true,
      });
      const task = getDocument({ data: new Uint8Array(pdf), verbosity: 0 });
      try {
        const doc = await task.promise;
        assert.equal(doc.numPages, 1, sample.role);
        const content = await (await doc.getPage(1)).getTextContent();
        let remaining = normalise(content.items.map((t) => t.str).join(""));
        const fields = [
          draft.name,
          draft.role,
          draft.location,
          draft.phone,
          draft.email,
          draft.website.split(" · ")[1],
          "Professional summary",
          draft.summary,
          "Skills",
          draft.skills,
          sample.internship
            ? "Project and volunteer experience"
            : "Work experience",
          draft.experience,
          "Projects",
          draft.projects,
          "Education",
          draft.education,
          "Certifications & training",
          draft.training,
          "Languages",
          draft.languages,
        ];
        for (const value of fields) {
          const expected = normalise(value);
          const position = remaining.indexOf(expected);
          assert.ok(
            position >= 0,
            sample.role + " missing or out of order " + value.slice(0, 55),
          );
          remaining = remaining.slice(position + expected.length);
        }
      } finally {
        await task.destroy();
      }
    }
  } finally {
    await browser.close();
  }
});
const click = (p, s) => p.getByText(s, { exact: true }).first().click();
const wait = (p, s) => p.getByText(s, { exact: true }).first().waitFor();

async function startMarket(t, port) {
  const base = "http://127.0.0.1:" + port + "/";
  const server = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      PORT: String(port),
      BASE_URL: base.slice(0, -1),
      NODE_ENV: "test",
      DEMO: "true",
      OPENAI_API_KEY: "",
      GOOGLE_CLIENT_ID: "",
      TRIAL_DAYS: "",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(() => server.kill());
  await new Promise((r) => server.stdout.once("data", r));
  const b = await chromium.launch({ channel: "chrome" });
  t.after(() => b.close());
  const post = (page, route, data) =>
    page.request.post(base + "api/" + route, { data });
  async function startTrial(page) {
    const dialog = page.locator("dialog");
    await dialog.getByText("No card details needed.").waitFor();
    await dialog.getByText("Paid plans start at $100 a month").waitFor();
    assert.equal(await dialog.locator("input").count(), 0);
    await click(page, "Start free trial, no card");
    await page.waitForURL(base + "talent/#company");
    await wait(page, "Free trial: 14 days left.");
    const { user } = await (await page.request.get(base + "api/me")).json();
    assert.ok(user.pro && user.trialEnds > Date.now());
  }
  return { base, b, post, startTrial };
}
test(
  "Handpick search and Sri Lankan recruiter checkout open the right sites",
  { timeout: 25000 },
  async (t) => {
    const { base, b, post, startTrial } = await startMarket(t, 4189);
    const p = await b.newPage();
    p.setDefaultTimeout(7500);
    await p.goto(base);
    assert.doesNotMatch(await p.locator("header").innerText(), /Find talent/i);
    await click(p, "IT jobs");
    await wait(p, "Log in to see more jobs");
    await click(p, "Job seeker demo");
    await p.waitForURL(base + "#jobs?q=IT");
    await p.locator(".jobs.inner .jobtitle").first().waitFor();
    await wait(p, "Frontend Engineer");
    await wait(p, "Backend Engineer");
    assert.match(
      await p.locator(".jobs .heading h2").innerText(),
      /open IT roles/,
    );
    assert.doesNotMatch(
      await p.locator(".jobgrid").innerText(),
      /Marketing Manager|Sales Executive|Content Writer/,
    );
    await post(p, "logout", {});
    await p.goto(base);
    await p.reload();
    await p.locator('footer a[href="/talent/"]').click();
    await p.waitForURL(base + "talent/");
    await p.locator(".ht-hero").waitFor();
    assert.doesNotMatch(
      await p.locator("body").innerText(),
      /job seekers|Handpick jobs|Open dashboard/i,
    );
    await p.getByLabel("Next step").click();
    await p.locator(".ht-panel").getByText("Ryan Cooper").waitFor();
    await click(p, "Why this match?");
    await p.locator(".ht-sample").getByText("React").waitFor();
    await p.getByLabel("Try a sample role").selectOption("2");
    await p
      .locator(".ht-missing")
      .getByText(/Copywriting/)
      .waitFor();
    await p.getByLabel("Try a sample role").selectOption("0");
    await click(p, "Review resumes");
    await p.locator(".ht-proof").first().waitFor();
    assert.equal(await p.locator(".ht-proof").count(), 4);
    await click(p, "Compare 12 sample profiles");
    await p.locator(".ht-ranked").waitFor();
    for (const width of [320, 375, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 840 });
      const layout = await p.evaluate(() => {
        const panel = document
          .querySelector(".ht-panel")
          .getBoundingClientRect();
        const gallery = document
          .querySelector(".ht-gallery")
          .getBoundingClientRect();
        return {
          end: panel.bottom,
          start: gallery.top,
          scroll: document.documentElement.scrollWidth,
        };
      });
      assert.ok(
        layout.end <= layout.start,
        "Step panel overlaps the step tabs at " + width + " " + JSON.stringify(layout),
      );
      assert.ok(
        layout.scroll <= width,
        "Match preview overflows at " + width + " " + JSON.stringify(layout),
      );
    }
    await p.locator(".ht-ranked select").selectOption("1");
    const contact = await p.locator(".ht-sample-row b").innerText();
    await click(p, "Preview outreach");
    await p
      .locator(".ht-sample")
      .getByText("Hi " + contact.split(" ")[0] + ",")
      .waitFor();
    assert.deepEqual(await p.locator("#pricing .plan h2").allInnerTexts(), ["$100", "$250", "$500"]);
    await click(p, "Explore demo");
    await wait(p, "Company dashboard");
    await p.getByRole("button", { name: "Collapse sidebar" }).click();
    await p.getByRole("button", { name: "Expand sidebar" }).click();
    await p.locator(".work-stats").getByText("Active jobs").click();
    await p.getByRole("heading", { name: "Job posts", exact: true }).waitFor();
    assert.equal(
      await p.getByLabel("Filter job status").inputValue(),
      "active",
    );
    await p.locator(".work-rail").getByText("Overview").click();
    await p.locator(".work-stats").getByText("Applications").click();
    await p.locator(".fit-card").first().waitFor();
    assert.equal(await p.locator(".fit-card").count(), 9);
    await p.locator(".work-rail").getByText("Overview").click();
    await p.locator("th").getByText("Job title").click();
    assert.equal(
      await p.locator(".jobline b").first().innerText(),
      "Data Analyst",
    );
    await p.getByLabel("Filter job status").selectOption("closed");
    await click(p, "Clear filters");
    await p.getByLabel("Search job posts").fill("Frontend");
    assert.equal(await p.locator(".jobline").count(), 1);
    const report = p.waitForEvent("download");
    await p.getByLabel("Export job report").click();
    const stream = await (await report).createReadStream();
    let csv = "";
    for await (const chunk of stream) csv += chunk;
    assert.match(
      csv,
      /"Frontend Engineer","Colombo","Remote","Active","2","0"/,
    );
    assert.doesNotMatch(csv, /Data Analyst/);
    await p.getByLabel("Review resumes for Frontend Engineer").click();
    assert.equal(
      await p.locator('.cv-criteria [name="mode"]').inputValue(),
      "Remote",
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await p.getByLabel("Open navigation").click();
    await p.locator(".work-drawer").getByText("Job posts").click();
    await p.getByLabel("Sort job posts").selectOption("title:1");
    await p.locator(".job-count").first().click();
    assert.equal(await p.getByLabel("Filter by job").inputValue(), "4");
    await p.setViewportSize({ width: 1280, height: 820 });
    await p.getByRole("link", { name: "Handpick Talent", exact: true }).click();
    await click(p, "Sign in");
    await wait(p, "Company sign-in");
    assert.doesNotMatch(await p.locator("dialog").innerText(), /job seeker/i);
    await click(p, "Recruiter demo");
    await wait(p, "Your hiring profile");
    assert.doesNotMatch(
      await p.locator("body").innerText(),
      /job seeker|Find jobs|Resume builder/i,
    );
    await p.locator("input[name=company]").fill("Studio Test");
    await p.locator("input[name=title]").fill("Hiring lead");
    await p.locator("input[name=location]").fill("Galle, Sri Lanka");
    await click(p, "Save profile");
    await p.locator(".plan").nth(2).waitFor();
    assert.deepEqual(await p.locator(".plan h2").allInnerTexts(), ["$100", "$250", "$500"]);
    await p.close();
    // Every company sees the same plans, wherever it is.
    const domestic = await b.newPage({ timezoneId: "Asia/Dubai" });
    domestic.setDefaultTimeout(7500);
    assert.equal(
      (await post(domestic, "demo", { recruiter: false })).status(),
      200,
    );
    const company = await post(domestic, "recruiter", {
      name: "Case B",
      company: "Island Lab",
      title: "Hiring lead",
      location: "Galle, Sri Lanka",
    });
    assert.equal(company.status(), 200);
    await domestic.goto(base + "#talent");
    await wait(domestic, "$500");
    await click(domestic, "Start free trial");
    await startTrial(domestic);
    await wait(domestic, "Company dashboard");
    await domestic.close();
  },
);
test("Connect with us returns a new private profile to the full job", { timeout: 25000 }, async (t) => {
  const { base, b, post } = await startMarket(t, 4289);
  const owner = await b.newPage();
  await post(owner, "demo", { recruiter: true });
  await post(owner, "recruiter", {
    name: "Recruiter", title: "Owner", company: "Studio", location: "Colombo, Sri Lanka",
  });
  await post(owner, "checkout", { plan: "pro", tier: "business", monthlyUSD: 500 });
  const description = "Build mobile apps. Help maintain our design system. Test release builds.";
  const { id, shareKey } = await (await post(owner, "jobs", {
    title: "Mobile Engineer", company: "Studio", location: "Colombo, Sri Lanka",
    mode: "Hybrid", type: "Full-time", salary: "LKR 150000", skills: "React Native", description,
  })).json();
  const page = await b.newPage({ timezoneId: "Asia/Colombo", viewport: { width: 375, height: 812 } });
  page.setDefaultTimeout(6500);
  const read = async (path) => (await page.request.get(base + "api/" + path)).json();
  const preview = description.slice(0, Math.floor(description.length * 0.75)).trimEnd();
  const url = base + "#job?ref=" + shareKey;
  await page.goto(url);
  await wait(page, "Connect with us");
  assert.equal(await page.locator(".description-preview").innerText(), preview);
  assert.doesNotMatch(await page.locator(".public-opening").innerText(), /75%|Test release builds/);
  await click(page, "Connect with us");
  await click(page, "Job seeker demo");
  await page.locator(".candidate-form").waitFor();
  await post(page, "jobs/" + id + "/save", {});
  for (const job of [
    await read("openings/" + shareKey),
    await read("job/" + id),
    (await read("company?name=Studio")).jobs[0],
    (await read("jobs?region=lk")).jobs.find((j) => j.id === id),
    (await read("me")).activity.find((j) => j.id === id),
  ]) {
    assert.equal(job.description, preview);
    assert.equal(job.descriptionLimited, true);
  }
  await page.locator("[name=role]").fill("Mobile Engineer");
  await page.locator("[name=location]").fill("Colombo, Sri Lanka");
  await page.locator("[name=skills]").fill("React Native");
  await click(page, "Save profile");
  await page.waitForURL(url);
  await wait(page, description);
  assert.equal(await page.locator(".description-preview, .unlock-description").count(), 0);
  assert.ok(!(await read("me")).user.visible);
  assert.equal((await read("job/" + id)).description, description);
});

test(
  "joining without a CV, regional job rows, live counts and guest sign-in boundaries",
  { timeout: 35000 },
  async (t) => {
    const { base, b, post } = await startMarket(t, 4191);
    const page = await b.newPage({ timezoneId: "Asia/Colombo" });
    page.setDefaultTimeout(6500);
    await page.goto(base);
    await click(page, "See latest jobs");
    await wait(page, "Customer Success Specialist");
    assert.equal(await page.locator(".latest-preview .job").count(), 1);
    assert.match(await page.locator(".latest-preview .job").innerText(), /Sri Lanka/);
    const api = (path) => page.request.get(base + "api/" + path);
    for (const path of [
      "jobs?offset=12", "jobs?q=engineer", "jobs?region=lk&mode=Remote",
      "jobs?company=Orbit", "job/1", "job/1/details", "profile/jobs",
    ]) assert.equal((await api(path)).status(), 401);
    const recruiter = await b.newPage();
    await post(recruiter, "demo", { recruiter: true });
    await post(recruiter, "recruiter", {
      name: "Recruiter", title: "Owner", company: "Studio", location: "Colombo, Sri Lanka",
    });
    await post(recruiter, "checkout", { plan: "pro", tier: "business", monthlyUSD: 500 });
    for (let n = 1; n <= 32; n++) {
      const job = await post(recruiter, "jobs", {
        title: "Developer " + n, location: "Colombo, Sri Lanka", mode: "Hybrid",
        company: n===32 ? "Studio" : n===31 ? "STUDIO (Pvt) Ltd" : "Studio "+n, type: "Full-time", salary: "LKR 150000",
        description: "Build an app.", skills: "SQL",
      });
      assert.equal(job.status(), 200);
    }
    const latest = await (await api("jobs?region=lk")).json();
    assert.deepEqual(latest.jobs.map((j) => j.title), ["Developer 32", ...Array.from({ length: 29 }, (_, i) => "Developer " + (30 - i))]);
    assert.equal(latest.total, 33);
    assert.ok(latest.worldwideTotal > latest.total);
    assert.equal((await api("jobs?preview=1&region=lk&offset=12")).status(), 401);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await wait(page, "Developer 32");
    assert.equal(await page.locator(".job-lane").count(), 5);
    assert.equal(await page.locator(".job-lane .job").count(), 30);
    assert.match(await page.locator(".more-jobs small").innerText(), /33 jobs in Sri Lanka/);
    assert.equal(await page.locator(".lane-controls").count(), 0);
    await page.locator(".job-lane").evaluateAll(rows=>rows.forEach(row=>row.scrollLeft=row.dir==="rtl"?-100:100));
    const positions = await page.locator(".job-lane").evaluateAll((rows) => rows.map((row) => row.scrollLeft));
    assert.ok(positions[0] < 0 && positions[1] > 0);
    await page.locator(".job-lane .jobtitle").first().click();
    await page.locator("dialog").getByText("Developer 32", { exact: true }).waitFor();
    await page.keyboard.press("Escape");
    assert.deepEqual((await (await api("company?name=Studio")).json()).jobs, []);
    await recruiter.close();
    await page.goto(base+"#about");
    await page.locator(".story-hero a").click();
    await page.waitForURL(base+"#how-it-works");
    await page.locator(".story-block summary").first().click();
    await page.locator("details[open] p").waitFor();
    await page.locator(".story-cta a").click();
    await page.getByLabel("Search countries").fill("Sri Lanka");
    await page.locator(".country-links").getByText("33 jobs").click();
    await page.waitForURL(base+"#jobs?region=lk");
    await page.goto(base);
    const country = page.getByLabel("Country for latest jobs");
    await country.selectOption("ca");
    await wait(page, "Backend Engineer");
    await page.reload();
    await wait(page, "Backend Engineer");
    assert.equal(await country.inputValue(), "ca");
    await page.locator(".more-jobs .btn").click();
    await wait(page, "Create your free profile");
    // This account has a company profile but no candidate profile.
    await click(page, "Recruiter demo");
    await page.locator(".candidate-form").waitFor();
    await page.locator("[name=role]").fill("Backend Engineer");
    await page.locator("[name=skills]").fill("Node.js, SQL");
    await page.locator("[name=location]").fill("Toronto, Canada");
    await click(page, "Save profile");
    await page.waitForURL(base + "#jobs?region=ca");
    await wait(page, "Backend Engineer");
    assert.ok((await (await api("jobs")).json()).jobs.length > 3);
    await page.locator(".regions button[aria-pressed=true]").filter({ hasText: "Canada" }).waitFor();
    await click(page, "Remote only");
    await click(page, "USA");
    assert.match(page.url(), /region=us/);
    assert.match(page.url(), /mode=Remote/);
    await click(page, "Work from anywhere");
    await wait(page, "See all remote jobs");
    await wait(page, "Frontend Engineer");
    assert.equal(
      await page.locator(".jobtitle").filter({ hasText: "Product Designer" }).count(),
      0,
    );
    await page.goto(base);
    await page.locator(".more-jobs .btn").click();
    await page.waitForURL(base + "#jobs?region=ca");
    assert.equal(await page.locator(".candidate-form").count(),0);
    await page.goto(base);
    await page.locator('.popular a').filter({ hasText: "Canada" }).click();
    await page.waitForURL(base + "#jobs?region=ca");
    await page.goto(base);
    await page.locator('input[name=q]').fill("Engineer");
    await page.locator('input[name=location]').fill("Remote");
    await click(page, "Search jobs");
    await page.waitForURL(base + "#jobs?q=Engineer&mode=Remote");
    await wait(page, "Frontend Engineer");
    await page.close();

    const seeker = await b.newPage({ timezoneId: "Asia/Colombo" });
    seeker.setDefaultTimeout(6500);
    await seeker.goto(base + "#jobs?mode=Remote");
    await wait(seeker, "Log in to see all jobs");
    assert.equal(await seeker.locator(".remote-filter").count(), 0);
    await seeker.goto(base);
    assert.doesNotMatch(await seeker.locator("body").innerText(), /upload|resume\.pdf/i);
    await click(seeker, "Join with us");
    await wait(seeker, "Join Handpick for free");
    assert.doesNotMatch(await seeker.locator("dialog").innerText(), /upload|resume|\bCV\b/i);
    await click(seeker, "Job seeker demo");
    await seeker.waitForURL(base + "#profile");
    await wait(seeker, "Create your free profile");
    assert.equal(await seeker.locator("input[name=visible]").isChecked(), false);
    assert.equal(await seeker.locator("input[name=emailAlerts]").isChecked(), false);
    await seeker.locator("#profile-cv").waitFor();
    await seeker.locator("[name=stage]").selectOption("Mid-level");
    await seeker.getByRole("button",{name:"Hybrid",exact:true}).click();
    await seeker.locator("[name=projects]").fill("Edited a handbook.");
    await seeker.locator("input[name=role]").fill("Writer");
    await seeker.locator("[name=skills]").fill("Editing");
    await seeker.locator("[name=location]").fill("Toronto, Canada");
    await click(seeker, "Save profile");
    await wait(seeker, "Profile saved.");
    await wait(seeker, "Jobs for you");
    await click(seeker,"View digital resume");
    await seeker.locator("dialog").getByText("Edited a handbook.").waitFor();
    await seeker.keyboard.press("Escape");
    const me = await (await seeker.request.get(base + "api/me")).json();
    assert.ok(!me.user.hasFile);
    assert.ok(!me.user.visible);
    assert.equal(me.user.role, "Writer");
    assert.equal(me.user.skills, "Editing");
    assert.equal(me.user.location, "Toronto, Canada");
    assert.deepEqual(JSON.parse(me.user.career).modes,["Hybrid"]);
    assert.equal(me.offers.enabled,false);
    await seeker.goto(base);
    await wait(seeker, "Backend Engineer");
    await seeker.locator(".hero").getByText("Edit my profile", { exact: true }).click();
    await seeker.locator("#profile-cv").waitFor();
    assert.equal(await seeker.locator("[name=skills]").inputValue(), "Editing");
    await seeker.close();
  },
);
test(
  "job, profile, inbox, billing and PDF flows",
  { timeout: 65000 },
  async (t) => {
    const { base, b, post, startTrial } = await startMarket(t, 4179);
    const [p, r] = await Promise.all([b.newPage(), b.newPage()]);
    let errors = [];
    for (const page of [p, r]) {
      page.setDefaultTimeout(7500);
      await page.emulateMedia({ reducedMotion: "reduce" });
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (
          m.type() === "error" &&
          !m.text().includes("Failed to load resource")
        )
          errors.push(m.text());
      });
    }
    const fill = async (p, data) => {
      for (const [k, v] of Object.entries(data))
        await p.locator('form [name="' + k + '"]').fill(v);
    };
    const get = async (p, s) => p.request.get(base + "api/" + s);
    const json = async (p, s) => (await get(p, s)).json();
    await p.goto(base + "#pricing");
    await p.locator(".hero").waitFor();
    assert.equal(await p.locator('a[href="#pricing"]').count(), 0);
    assert.doesNotMatch(
      await p.locator("body").innerText(),
      /\$50|\$2\b|\$100|\$250/,
    );
    await p.goto(base);
    assert.match(
      await p.locator(".hero h1").innerText(),
      /Let companies\s+Handpick you\./,
    );
    assert.match(
      await p.locator(".hero p").innerText(),
      /AI can make it easier to apply.*recruiters worldwide/,
    );
    assert.doesNotMatch(await p.locator(".hero").innerText(), /How it works/);
    assert.doesNotMatch(
      await p.locator(".hero").innerText(),
      /next hire|Hiring\?/,
    );
    await click(p, "Explore companies");
    await p.waitForURL(base + "#companies");
    await p.goto(base);
    assert.equal((await get(p, "talent")).status(), 401);
    assert.equal((await get(p, "offers")).status(), 401);
    await p.getByLabel("Country for latest jobs").selectOption("ca");
    await wait(p, "Backend Engineer");
    await p.locator(".job .icon").first().click();
    await click(p, "Job seeker demo");
    await wait(p, "Job seeker");
    assert.equal(
      (
        await p.request.post(base + "api/checkout", { data: { plan: "pro" } })
      ).status(),
      403,
    );
    assert.equal(await p.locator('a[href="#pricing"]').count(), 0);
    await click(p, "Job seeker");
    await fill(p, {
      role: "Architect",
      skills: "Design, BIM",
      location: "Paris",
    });
    await click(p, "Save profile");
    await wait(p, "Job saved in your account.");
    assert.equal(await p.locator('a[href="#pricing"]').count(),0);
    assert.equal((await get(p, "talent")).status(), 403);
    await click(p, "Resume builder");
    await p.getByRole("button", { name: "Use Atlas template" }).waitFor();
    assert.doesNotMatch(await p.locator(".rs-studio").innerText(),/\$2\b/);
    assert.equal(await p.locator(".builder form").count(), 0);
    await click(p, "Trending skills");
    await wait(p, "Skills to build and demonstrate");
    await click(p, "What employers want");
    await wait(p, "Make it easy to see why you fit");
    await click(p, "How to write a CV");
    await wait(p, "Write a CV for one specific job");
    await click(p, "See Accountant CV");
    const rolePicker = p.getByLabel("Choose a role");
    assert.equal(
      await p.getByLabel("CV layout").locator("option:checked").innerText(),
      "ATS Classic",
    );
    assert.equal(await rolePicker.inputValue(), "Accountant");
    assert.equal(await rolePicker.locator("option").count(), 12);
    await rolePicker.selectOption("Hotel Receptionist");
    const cvBody = (s) => p.frameLocator(s + " iframe").locator("body");
    await cvBody(".cg-good")
      .getByText(/24-room group/)
      .waitFor();
    assert.doesNotMatch(await cvBody(".cg-weak").innerText(), /24-room group/);
    for (const name of ["Pacific", "Windsor", "Cambridge"]) {
      await p.getByLabel("CV layout").selectOption({ label: name });
      await cvBody(".cg-good")
        .getByText(/24-room group/)
        .waitFor();
      assert.equal(
        await cvBody(".cg-good").locator(".portrait").count(),
        name === "Pacific" ? 0 : 1,
      );
    }
    await p.getByRole("button", { name: "Enlarge strong resume" }).click();
    await cvBody(".cg-zoom-page")
      .getByText(/24-room group/)
      .waitFor();
    await click(p, "Plain text");
    assert.match(await p.locator(".cg-text").innerText(), /24-room group/);
    await p
      .getByRole("dialog")
      .getByRole("button", { name: "Weak resume", exact: true })
      .click();
    assert.doesNotMatch(
      await p.locator(".cg-text").innerText(),
      /24-room group/,
    );
    await p.keyboard.press("Escape");
    for (const [tab, filter, value] of [
      [
        "Remote jobs",
        "Remote availability",
        "#jobs?mode=Remote&scope=worldwide",
      ],
      ["Overseas jobs", "Destination", "#jobs?region=ca"],
      ["Executive roles", "Search by title", "#jobs?q=vice+president"],
    ]) {
      await p.locator(".rs-guides").getByText(tab, { exact: true }).click();
      await p.getByLabel(filter).selectOption(value);
      assert.equal(await p.locator(".cg-aside a").getAttribute("href"), value);
    }
    await click(p, "Find a job");
    assert.equal(
      await p
        .getByRole("link", { name: "Browse open jobs" })
        .getAttribute("href"),
      "#jobs",
    );
    await click(p, "Find an internship");
    await click(p, "Browse internships");
    await p.waitForURL(base + "#jobs?type=Internship");
    assert.equal(
      await p.getByLabel("Job type").inputValue(),
      "Internship",
    );
    await click(p, "Resume builder");
    await click(p, "Internships");
    await click(p, "See Data Analyst Intern CV");
    assert.equal(await rolePicker.inputValue(), "Data Analyst Intern");
    await click(p, "Try the strong example");
    const action = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const verifyRole = async (role) => {
      await action("Profile");
      assert.equal(await p.locator(".rf-form [name=role]").inputValue(), role);
    };
    await cvBody(".canvas")
      .getByText(/Campus bus survey/)
      .waitFor();
    assert.equal(await cvBody(".canvas").locator(".portrait").count(), 0);
    await verifyRole("Data Analyst Intern");
    assert.equal(
      await p.locator(".rf-form [name=website]").inputValue(),
      "Portfolio · example.com/sam.taylor",
    );
    await action("Experience");
    assert.match(
      await p.locator(".rf-form [name=experience]").inputValue(),
      /180 student responses/,
    );
    await rolePicker.selectOption("Accountant");
    await click(p, "Try the strong example");
    await click(p, "Cancel");
    await verifyRole("Data Analyst Intern");
    await click(p, "Try the strong example");
    await click(p, "Confirm");
    await verifyRole("Accountant");
    await click(p, "Clear draft");
    await click(p, "Confirm");
    await action("Back to templates");
    await click(p, "Simple");
    assert.equal(
      await p.locator(".rs-card[aria-label='Use Atlas template']").count(),
      0,
    );
    await click(p, "All templates");
    await action("Use Atlas template");
    await action("Load example");
    await cvBody(".canvas").getByText(/Figma/).first().waitFor();
    await action("Clear draft");
    await click(p, "Confirm");
    assert.ok(
      await p
        .getByRole("button", { name: "Continue", exact: true })
        .isDisabled(),
    );
    for (const [major, role, prompt] of [
      [
        "Management",
        "Operations Manager",
        "How do you plan work and lead teams?",
      ],
      [
        "Engineering",
        "Civil Engineer",
        "Which engineering tools and methods do you use?",
      ],
      [
        "IT",
        "Software Engineer",
        "Which languages, platforms and tools do you use?",
      ],
    ]) {
      await action(major);
      await action("Continue");
      if (major === "IT") {
        const title = p.locator(".rf-form [name=role]");
        await action(`Browse all ${roleCount} roles`);
        const browser = p.getByRole("dialog");
        await browser
          .getByLabel("IT specialty")
          .selectOption({ label: "Cloud & DevOps" });
        await browser.getByLabel("Search IT roles").fill("SRE");
        await browser
          .getByRole("button", {
            name: "Site Reliability Engineer",
            exact: true,
          })
          .click();
        assert.equal(await title.inputValue(), "Site Reliability Engineer");
        await action("Continue");
        await action("Prometheus");
        await action("Profile");
        await title.fill("iOS");
        await action("iOS Developer");
        await action("Continue");
        await p.getByRole("button", { name: "Swift", exact: true }).waitFor();
        const savedSkills = p.locator(".rf-form [name=skills]");
        assert.equal(await savedSkills.inputValue(), "Prometheus");
        await savedSkills.fill("");
        await action("Profile");
        await title.fill("Custom IT role");
        await action("Continue");
        await verifyRole("Custom IT role");
        assert.equal(
          await p.locator(".rf-form [name=name]").inputValue(),
          "Robin Lane",
        );
        await action("Clear job title");
      }
      await action(role);
      if (major === "Management") {
        assert.equal(await p.locator(".rf-form [name=name]").inputValue(), "");
        await fill(p, { name: "Robin Lane", email: "robin@example.com" });
      }
      await action("Continue");
      await wait(p, prompt);
      if (major !== "IT") await action("Major");
    }
    await action("Python");
    await action("SQL");
    const skillField = p.locator(".rf-form [name=skills]");
    assert.equal(await skillField.inputValue(), "Python, SQL");
    await skillField.fill("Python, SQL, Figma");
    await action("Continue");
    await p
      .locator(".rf-form [name=experience-0-title]")
      .fill("Junior engineer");
    await p
      .locator(".rf-form [name=experience-0-notes]")
      .fill("Reduced inventory query time by 40%.");
    await action("Add another role");
    await p.locator(".rf-form [name=experience-1-title]").fill("Intern");
    await action("Continue");
    await p
      .locator(".rf-form [name=education-0-title]")
      .fill("BSc Computer Science");
    assert.equal(
      await p.locator(".rf-form [name=education-0-title]").inputValue(),
      "BSc Computer Science",
    );
    await action("Review resume");
    await cvBody(".canvas")
      .getByText(/Reduced inventory/)
      .first()
      .waitFor();
    await click(p, "Browse templates");
    await action("Use Folio template");
    await cvBody(".canvas")
      .getByText(/Robin Lane/i)
      .first()
      .waitFor();
    await p.locator("select[name=font]").selectOption("Georgia");
    await p.locator("select[name=size]").selectOption("Small");
    await p.locator("select[name=spacing]").selectOption("Compact");
    await cvBody(".canvas")
      .getByText(/Robin Lane/i)
      .first()
      .waitFor();
    assert.match(
      await cvBody(".canvas").evaluate(
        (body) => getComputedStyle(body, "::after").content,
      ),
      /Handpick/,
    );
    assert.match(
      await cvBody(".canvas").evaluate(
        (body) => getComputedStyle(body).fontFamily,
      ),
      /Georgia/,
    );
    await p.getByRole("button", { name: "Forest" }).click();
    await p.getByRole("button", { name: "Previous layout" }).click();
    assert.equal(
      await p.locator(".rs-layout-select select").inputValue(),
      "12",
    );
    assert.equal(
      await p
        .locator(".rs-swatches button[aria-pressed=true]")
        .getAttribute("aria-label"),
      "Forest",
    );
    await action("Education");
    await click(p, "Generate sample resume");
    await wait(p, "Sample draft created. Check the details.");
    await click(p, "Generate sample summary");
    await wait(p, "Sample summary added. Review and personalize it.");
    await action("Review resume");
    await action("Word (.docx)");
    await action("Unlock PDF & Word · $2");
    await wait(p, "$2 USD");
    const checkoutPDF = p.waitForResponse(
      (r) => r.url() === base + "api/checkout",
    );
    const download = p.waitForEvent("download", { timeout: 12000 });
    await click(p, "Simulate payment");
    assert.equal((await (await checkoutPDF).json()).amountUSD, 2);
    let file = await (await download).path();
    assert.ok(file);
    assert.equal((await download).suggestedFilename(), "Handpick-resume.docx");
    await p.locator('.rf-purchase a[href$="format=pdf"]').waitFor();
    await p.locator('.rf-purchase a[href$="format=docx"]').waitFor();
    const receipt = (await json(p, "me")).downloads[0].id;
    assert.equal((await get(r, "download/" + receipt)).status(), 401);
    await click(p, "Edit profile");
    await fill(p, {
      role: "Architect",
      skills: "Design, BIM",
      location: "Paris",
    });
    await fill(p, {
      years: "6",
      experience: "Built retail showrooms with Revit",
      expected: "230000",
      location: "Negombo, Sri Lanka",
    });
    await p
      .locator("[name=linkedin]")
      .fill("https://www.linkedin.com/in/robin-lane?trk=share");
    await p
      .locator('[aria-label="Profile picture"]')
      .setInputFiles("public/resume-portraits.webp");
    await action("Use photo");
    await p.locator(".hp-avatar img").waitFor();
    await p.locator("[name=emailAlerts]").check();
    await p.locator("[name=file]").setInputFiles({
      name: "resume.pdf",
      mimeType: "application/pdf",
      buffer: await (await get(p, "download/" + receipt)).body(),
    });
    await click(p, "Save profile");
    await wait(p, "Profile saved.");
    const saved = await json(p, "me");
    assert.equal(saved.alerts.enabled, true);
    assert.equal(saved.offers.enabled, false);
    assert.equal(saved.user.linkedin, "https://www.linkedin.com/in/robin-lane");
    assert.equal((await get(p, "photo/seeker")).status(), 200);
    await click(p, "Turn off emails");
    await wait(p, "Turn on emails");
    assert.equal((await json(p, "me")).alerts.enabled, false);
    await r.goto(base);
    await click(r, "Sign up");
    await wait(r, "Sign up for Handpick");
    await click(r, "Recruiter demo");
    await r.locator(".choices button").last().click();
    await fill(r, {
      company: "Paris Lab",
      title: "Recruiter",
      location: "Paris",
    });
    assert.equal(await r.locator('a[href="#pricing"]').count(), 0);
    await click(r, "Save profile");
    await wait(r, "$250");
    await click(r, "Start free trial");
    await wait(r, "Start free trial, no card");
    assert.equal(
      (
        await r.request.post(base + "api/checkout", {
          data: { plan: "pro", tier: "growth", monthlyUSD: 100 },
        })
      ).status(),
      409,
    );
    await startTrial(r);
    await r
      .getByRole("link", { name: "Handpick Talent", exact: true })
      .waitFor();
    await wait(r, "Company dashboard");
    await click(r, "Post a job");
    await fill(r, {
      title: "Lead Architect",
      company: "Paris Lab",
      location: "Colombo, Sri Lanka",
      skills: "BIM, Figma",
      description: "Design spaces",
      salary: "LKR 240000 per month",
      minYears: "5",
      budget: "240000",
      radius: "45",
    });
    await r.locator('select[name="mode"]').selectOption("Hybrid");
    await click(r, "Publish job");
    await wait(r, "Job published.");
    assert.equal((await json(r, "talent?q=BIM")).length, 0);
    const posted = (await json(r, "me")).posted[0];
    const job = posted.id;
    assert.match(posted.shareKey, /^[a-f0-9]{24}$/);
    await wait(r, "Your LinkedIn draft is ready");
    const draftField = r.getByLabel("Post text", { exact: true });
    assert.equal(await draftField.inputValue(), posted.linkedinDraft);
    assert.match(posted.linkedinDraft, /^Now hiring — Lead Architect at Paris Lab\n\nColombo, Sri Lanka · Hybrid · Full-time/);
    assert.match(posted.linkedinDraft, /Design spaces\n\nKey skills include BIM, Figma\./);
    assert.doesNotMatch(posted.linkedinDraft, /240000|45 km/);
    const edited = posted.linkedinDraft + " #Architecture";
    await draftField.fill(edited);
    await click(r, "Save draft");
    await wait(r, "Draft saved. You can find it in LinkedIn posts.");
    assert.equal((await json(r, "me")).posted[0].linkedinDraft, edited);
    const url = base + "#job?ref=" + posted.shareKey;
    assert.equal(await r.locator(".new-opening input").inputValue(), url);
    await r.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (value) => {
            window.testCopy = value;
          },
        },
      }),
    );
    await r.locator(".jobline .copy-job").first().click();
    assert.equal(await r.evaluate(() => window.testCopy), url);
    await click(r, "Copy post with link");
    await wait(r, "Copied the post and application link.");
    assert.equal(await r.evaluate(() => window.testCopy), edited + "\n\n" + url);
    const visitor = await b.newPage();
    visitor.setDefaultTimeout(6500);
    await visitor.goto(url);
    await wait(visitor, "Sign in to apply");
    await wait(visitor, "Lead Architect");
    await visitor.locator(".unlock-description").waitFor();
    assert.doesNotMatch(await visitor.locator(".public-opening").innerText(), /Design spaces/);
    const shared = await json(visitor, "openings/" + posted.shareKey);
    assert.equal(shared.description, "Design sp");
    assert.equal(shared.descriptionLimited, true);
    assert.equal((await json(r, "openings/" + posted.shareKey)).description, "Design spaces");
    assert.ok(!("linkedinDraft" in shared));
    assert.equal((await post(visitor, "jobs/" + job + "/linkedin-draft", { body: "Edit" })).status(), 401);
    assert.ok(
      !("owner" in shared || "email" in shared || "applicants" in shared),
    );
    assert.equal((await get(visitor, "openings/malformed")).status(), 404);
    await click(visitor, "Sign in to apply");
    await wait(visitor, "Job seeker demo");
    await visitor.keyboard.press("Escape");
    await click(visitor, "Connect with us");
    await click(visitor, "Job seeker demo");
    await wait(visitor, "Design spaces");
    assert.equal(await visitor.locator(".unlock-description").count(), 0);
    await visitor.context().clearCookies();
    assert.equal((await post(p, "match", { job })).status(), 403);
    assert.equal((await post(r, "match", { job: 9999 })).status(), 403);
    const directory = async () =>
      (await (await post(r, "match", { job, pool: "directory" })).json()).rows;
    assert.ok(!(await directory()).some((x) => x.id === "seeker"));
    assert.ok(!(await post(r, "shortlist/seeker", {})).ok());
    assert.ok(!(await get(r, "candidate/seeker")).ok());
    assert.equal((await get(r, "file/seeker")).status(), 403);
    assert.equal((await get(r, "download/" + receipt)).status(), 403);
    await click(p, "Edit profile");
    assert.equal((await get(r, "photo/seeker")).status(), 403);
    await p.locator("[name=visible]").check();
    await click(p, "Save profile");
    await wait(p, "Profile saved.");
    assert.equal((await json(r, "talent?q=BIM")).length, 1);
    assert.equal((await get(r, "file/seeker")).status(), 200);
    assert.equal((await get(r, "photo/seeker")).status(), 200);
    assert.equal(
      (await json(r, "candidate/seeker")).linkedin,
      saved.user.linkedin,
    );
    assert.ok((await directory()).some((x) => x.id === "seeker"));
    assert.equal(
      (await json(r, "talent?q=showrooms%20BIM%205%2B%20years")).length,
      1,
    );
    assert.equal((await json(r, "talent?q=showrooms&years=7")).length, 0);
    await r.goto(base + "#talent");
    await r.waitForURL(base + "talent/#company?tab=talent");
    await r.getByLabel("Search candidates").fill("BIM");
    await r
      .locator(".fit-card")
      .filter({ hasText: "BIM" })
      .getByText("View profile")
      .first()
      .click();
    await fill(r, { message: "Come join Paris Lab" });
    await r.locator("dialog form button").click();
    await wait(r, "Invitation sent to their Handpick inbox.");
    await p.goto(base + "#jobs");
    await click(p, "Lead Architect");
    await wait(p, "Submit application");
    const consent = p.locator(".offer-note input[type=checkbox]");
    assert.equal(await consent.isChecked(), false);
    assert.equal((await post(p, "offers", { enabled: "false" })).status(), 400);
    await click(p, "Submit application");
    await wait(p, "Application submitted.");
    assert.equal((await json(p, "me")).offers.enabled, false);
    assert.deepEqual((await json(p, "offers")).jobs, []);
    assert.ok((await post(p, "jobs/" + job + "/apply", { remove: true })).ok());
    await p.goto(url);
    await p.reload();
    await consent.check();
    await click(p, "Submit application");
    await wait(p, "Application submitted.");
    assert.equal((await json(p, "me")).offers.enabled, true);
    await p.goto(base + "#account");
    await wait(p, "Come join Paris Lab");
    await click(p, "Turn off matches");
    await wait(p, "Turn on matches");
    const afterOptOut = await json(p, "me");
    assert.equal(afterOptOut.offers.enabled, false);
    assert.equal(afterOptOut.user.visible, 1);
    assert.ok(
      afterOptOut.activity.some((a) => a.kind === "apply" && a.id === job),
    );
    assert.equal((await json(r, "me")).applicants.length, 1);
    await r.goto(base + "#company");
    await r.waitForURL(base + "talent/#company");
    await wait(r, "Company dashboard");
    const result = await (
      await post(r, "match", { job, pool: "applicants" })
    ).json();
    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].status, "PDF + profile");
    assert.deepEqual(result.rows[0].matches, ["BIM", "Figma"]);
    assert.deepEqual(result.rows[0].fromPDF, ["Figma"]);
    assert.equal(result.rows[0].met, 3);
    const cvRequest = {
      job,
      pool: "applicants",
      required: "Figma, BIM",
      preferred: "Revit",
    };
    assert.equal((await post(p, "cv/review", cvRequest)).status(), 403);
    assert.equal(
      (await post(r, "cv/review", { ...cvRequest, job: 999999 })).status(),
      403,
    );
    const cv = await (await post(r, "cv/review", cvRequest)).json();
    assert.equal(cv.rows.length, 1);
    assert.equal(cv.rows[0].best, true);
    assert.ok(
      cv.rows[0].proof.some(
        (x) => x.source.startsWith("PDF p.") && x.quote.includes("Figma"),
      ),
    );
    const dbSource = await (await post(r, "cv/database", {})).json();
    assert.equal(dbSource.count, 6);
    const req = {
      ...cvRequest,
      pool: "import",
      ids: [dbSource.id],
      required: "Figma, UnknownSkill123",
    };
    assert.equal(
      (await post(p, "cv/review", { ...req, preview: true })).status(),
      404,
    );
    const privateResults = await (await post(r, "cv/review", req)).json();
    assert.equal(privateResults.rows.length, 6);
    assert.deepEqual(privateResults.ignored, ["UnknownSkill123"]);
    assert.ok(privateResults.rows.every((x) => !x.best && !x.blocks));
    assert.ok((await post(r, "cv/clear", { ids: req.ids })).ok());
    assert.equal((await post(r, "cv/review", req)).status(), 404);
    assert.equal(result.rows[0].km, 30);
    await r.goto(base + "talent/#company?tab=applicants");
    await click(r, "Find best fit");
    await wait(r, "AI best fit");
    await wait(r, "LKR 230,000 / mo");
    await r.locator("button.settings").click();
    await r.locator('[name="currency"]').selectOption("USD");
    await click(r, "Apply and compare");
    await wait(r, "Different currency");
    await r.goto(base + "talent/#company?tab=talent");
    await r.getByLabel("Search candidates").fill("Revit 5+ years");
    await r.locator(".fit-card").first().waitFor();
    await click(r, "Find best fit");
    await wait(r, "AI best fit");
    await click(r, "View profile");
    await wait(r, "Resume PDF");
    await r.keyboard.press("Escape");
    assert.ok((await post(r, "shortlist/seeker", {})).ok());
    assert.equal((await json(r, "me")).shortlist.length, 1);
    await p.goto(base + "#company");
    await p.getByLabel("Search candidates").fill("Figma 5+ years");
    await p.getByLabel("Minimum experience").selectOption("6");
    await p.locator(".quick-fit").click();
    await wait(p, "AI best fit");
    assert.equal(await p.locator(".fit-card").count(), 2);
    await click(p, "Clear search");
    assert.equal(await p.locator(".fit-card").count(), 12);
    await p.getByLabel("Filter by job").selectOption("2");
    await wait(p, "Ryan Cooper");
    await p.getByText(/Remote role. Distance ignored/).waitFor();
    await p.locator(".winner .fit-contact .primary").click();
    await click(p, "Connect Gmail");
    const compose = p.locator("dialog .mail-draft");
    assert.match(
      await compose.locator("textarea").inputValue(),
      /Hi Ryan.*React/s,
    );
    await compose.getByText("Ask a question").click();
    assert.match(
      await compose.locator("textarea").inputValue(),
      /example of a recent project/,
    );
    await compose.getByText("Simulate send").click();
    await p.locator(".winner .compact").getByText("Simulate send").click();
    await click(p, "Invitations");
    await p.locator(".email-history").getByRole("heading", { name: "Email activity" }).waitFor();
    assert.equal(await p.locator(".email-history .dashline").count(), 2);
    await p.locator(".mailbox-button").click();
    await click(p, "Disconnect");
    await click(p, "Connect Outlook");
    await wait(p, "Demo · Outlook");
    assert.equal(
      (await post(r, "mail/connect", { provider: "gmail" })).status(),
      503,
    );
    assert.equal(
      (await post(r, "mail/send", { target: "seeker", job })).status(),
      409,
    );
    await p.goto(base + "talent/#company?tab=ai");
    const filters = p.locator(".cv-criteria");
    const years = filters.locator("[name=minYears]");
    const mode = filters.locator("[name=mode]");
    const city = filters.locator("[name=location]");
    const radius = filters.locator("[name=radius]");
    assert.equal(await years.inputValue(), "4");
    assert.equal(await city.inputValue(), "Colombo");
    await mode.selectOption("Remote");
    assert.ok((await city.isDisabled()) && (await radius.isDisabled()));
    await years.fill("7");
    const extra = p.getByLabel("Preferred skills", { exact: false }).first();
    await extra.fill("CSS");
    await extra.press("Enter");
    await click(p, "Compare resumes");
    await wait(p, "3 profiles reviewed");
    assert.equal(await p.locator(".cv-result.lead").count(), 0);
    assert.match(
      await p.locator(".cv-result").first().innerText(),
      /Minimum 7 years/,
    );
    await click(p, "Reset to job");
    assert.equal(await mode.inputValue(), "Hybrid");
    assert.equal(await radius.inputValue(), "40");
    assert.equal(await p.locator(".cv-results").count(), 0);

    await click(p, "Compare resumes");
    await wait(p, "AI best fit");
    await p.locator(".cv-sources button").nth(1).click();
    await click(p, "Load sample CVs");
    await p.locator(".cv-import").waitFor();
    await click(p, "Compare resumes");
    await wait(p, "6 profiles reviewed");
    assert.equal(await p.locator(".cv-result").count(), 6);
    const leading = p.locator(".cv-result.lead").first();
    assert.match(await leading.innerText(), /6 years/);
    assert.match(await leading.innerText(), /LKR 265,000/);
    assert.match(await leading.innerText(), /Colombo, Sri Lanka/);
    await click(p, "Clear");
    await p.goto(base + "#companies?name=Paris%20Lab");
    await click(p, "Write a review");
    await p.locator('[aria-label="5 stars"]').click();
    await p.locator("details.category-editor summary").click();
    await p.locator('[name="balance"]').selectOption("4");
    await fill(p, {
      role: "Designer",
      title: "Kind team",
      pros: "Kind colleagues and clear processes",
      cons: "Limited travel opportunities",
    });
    await p.locator('[name="recommend"]').selectOption("yes");
    await p.locator('[name="confirmed"]').check();
    await click(p, "Publish review");
    await wait(p, "Kind team");
    await wait(p, "Ratings by category");
    const company = () => json(r, "company?name=Paris%20Lab");
    const review = (await company()).reviewsList[0];
    assert.equal(review.balance, 4);
    assert.equal(review.mine, 0);
    assert.equal(review.rating, 5);
    assert.ok(!("uid" in review || "email" in review || "name" in review));
    assert.ok(
      !(
        await post(r, "review", {
          ...review,
          company: "Paris Lab",
          confirmed: true,
          recommend: true,
        })
      ).ok(),
    );
    assert.ok(
      (
        await post(r, "report-review", { id: review.id, reason: "Test report" })
      ).ok(),
    );
    assert.equal((await company()).reviewsList[0].flagged, 1);
    await click(p, "Edit my review");
    await p.locator('[aria-label="4 stars"]').click();
    await p.locator('[name="confirmed"]').check();
    await click(p, "Publish review");
    await wait(p, "4.0 · 1 review");
    assert.equal((await company()).score, 4);
    await click(p, "Delete review");
    await p
      .locator("dialog")
      .getByText("Delete review", { exact: true })
      .click();
    await wait(p, "No reviews yet");
    assert.equal((await company()).reviews, 0);
    // Check each page at all widths without refetching every API response five times.
    for (const route of [
      "home",
      "jobs",
      "how-it-works",
      "account",
      "profile",
      "builder",
      "builder?edit=1",
      "privacy",
      "cookies",
      "terms",
      "refunds",
      "company",
      "company?tab=ai",
      "company?tab=jobs",
      "job?ref=" + posted.shareKey,
      "company?tab=applicants",
      "company?tab=talent",
      "companies",
      "companies?name=Paris%20Lab",
    ]) {
      await p.goto(
        base +
          (route.split("?")[0] === "company" ? "talent/" : "") +
          "#" +
          route,
      );
      for (const w of [320, 375, 768, 1024, 1440]) {
        await p.setViewportSize({ width: w, height: 820 });
        await p.waitForTimeout(70);
        let bad = await p.evaluate(() =>
          document.documentElement.scrollWidth <= innerWidth
            ? null
            : [...document.querySelectorAll("*")]
                .filter((e) => e.getBoundingClientRect().right > innerWidth)
                .slice(0, 6)
                .map((e) => [
                  e.tagName,
                  e.className,
                  e.getBoundingClientRect().right,
                ]),
        );
        assert.equal(bad, null, route + " overflows at " + w);
      }
    }
    const closing = await post(r, "jobs/" + job + "/close", {});
    assert.equal(closing.status(), 200, await closing.text());
    await visitor.reload();
    await wait(visitor, "Applications closed");
    assert.equal(
      await visitor.getByText("Sign in to apply", { exact: true }).count(),
      0,
    );
    assert.equal((await post(p, "jobs/" + job + "/apply", {})).status(), 400);
    await visitor.goto(base + "#company?tab=jobs");
    await visitor.locator(".jobline .dashitem").first().click();
    const preview = await visitor.locator(".share-job input").inputValue();
    assert.equal(preview, base + "#job?ref=sample-1");
    await visitor.keyboard.press("Escape");
    await visitor.goto(preview);
    await wait(visitor, "Product Designer");
    assert.equal(
      await visitor.getByText("Sign in to apply", { exact: true }).count(),
      0,
    );
    await visitor.goto(base + "#job?ref=" + "0".repeat(24));
    await wait(visitor, "Job unavailable");
    await visitor.close();
    assert.deepEqual(errors, []);
  },
);

test("Regional importer preserves listing IDs, updates search and retires removed postings", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { migrateFeed, commitBoard, normalize } =
    await import("./import-jobs.js");
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE jobs(id INTEGER PRIMARY KEY,owner TEXT,title TEXT,company TEXT,location TEXT,mode TEXT,salary TEXT,description TEXT,skills TEXT,type TEXT,created INTEGER,active INTEGER DEFAULT 1);
CREATE VIRTUAL TABLE openings USING fts5(title,company,mode,location,skills,type);
CREATE TRIGGER newjob AFTER INSERT ON jobs BEGIN INSERT INTO openings(rowid,title,company,mode,location,skills,type) VALUES(new.id,new.title,new.company,new.mode,new.location,new.skills,new.type); END;`);
  migrateFeed(db);
  migrateFeed(db);
  const j = {
    id: "744000123456789",
    company: { name: "Example" },
    location: { city: "Colombo", country: "lk" },
    name: "Consultant",
    releasedDate: "2026-12-01T00:00:00Z",
  };
  const feed = "IFS1:lk",
    row = normalize(j, "IFS1", "lk");
  commitBoard(db, feed, [row], 1);
  const first = db.prepare("SELECT * FROM jobs").get();
  assert.equal(first.location, "Colombo, Sri Lanka");
  assert.equal(first.applyUrl, "https://jobs.smartrecruiters.com/IFS1/" + j.id);
  commitBoard(
    db,
    feed,
    [normalize({ ...j, name: "Architect" }, "IFS1", "lk")],
    2,
  );
  assert.equal(db.prepare("SELECT count(*) n FROM jobs").get().n, 1);
  assert.equal(
    db
      .prepare("SELECT rowid FROM openings WHERE openings MATCH 'Architect'")
      .get().rowid,
    first.id,
  );
  assert.throws(() => normalize({ ...j, id: "../redirect" }, "IFS1", "lk"));
  assert.throws(() => commitBoard(db, feed, [[]], 3));
  assert.equal(db.prepare("SELECT active FROM jobs").get().active, 1);
  commitBoard(db, feed, [], 4);
  assert.equal(db.prepare("SELECT active FROM jobs").get().active, 0);
  db.close();
});

test("Country preference favors the profile and falls back to the device", async () => {
  const { preferCountry } = await import("./regions.js");
  assert.equal(preferCountry("Kandy", "Asia/Dubai"), "lk");
  assert.equal(preferCountry("", "Asia/Colombo"), "lk");
  assert.equal(preferCountry("Dubai, UAE", "Asia/Colombo"), "ae");
  assert.equal(preferCountry("", "Europe/London"), "gb");
  assert.equal(preferCountry("", "UTC"), "");
  assert.equal(preferCountry("Lyon, France", "Asia/Colombo"), "fr");
});
test("Employer sections render plain text and discard untrusted markup", async () => {
  const { employerDetails, leverDetails } = await import("./job-details.js");
  const d = employerDetails({
    jobAd: {
      sections: {
        jobDescription: {
          text: "<ul><li>Research &amp; plan</li></ul><script>bad()</script>",
        },
        qualifications: { text: "<p>Degree</p>" },
      },
    },
  });
  assert.equal(d.sections.length, 2);
  assert.match(d.sections[0].text, /Research & plan/);
  assert.doesNotMatch(d.sections[0].text, /script|bad\(\)|<li>/);
  assert.equal(
    leverDetails({ description: "<p>Apply</p>" }).sections[0].text,
    "Apply",
  );
});

test("Job preferences compare evidence fairly across cities, pay and experience", async () => {
  const { distanceKm, annotate, criteria } = await import("./fit.js");
  const { topFit, parseSearch, matchesSearch } = await import("./talent.js");
  const job = {
    location: "Colombo, Sri Lanka",
    mode: "Hybrid",
    minYears: 4,
    radius: 40,
    budget: 250000,
    currency: "LKR",
  };
  const people = new Map([
    [
      "A",
      {
        years: 5,
        expected: 265000,
        currency: "LKR",
        location: "Kandy, Sri Lanka",
      },
    ],
    [
      "B",
      {
        years: 4,
        expected: 250000,
        currency: "LKR",
        location: "Negombo, Sri Lanka",
      },
    ],
    [
      "C",
      {
        years: 9,
        expected: 110000,
        currency: "LKR",
        location: "Colombo, Sri Lanka",
      },
    ],
    ["D", { years: null, expected: 900, currency: "USD", location: "Unknown" }],
  ]);
  const check = (ok, msg) => assert.ok(ok, msg);
  const rank = (mode, opts = {}) =>
    annotate(
      {
        rows: [...people.keys()].map((id) => ({
          id,
          matches: ["Figma"],
          missing: [],
          related: [],
        })),
      },
      people,
      { ...job, mode },
      opts,
      check,
    ).rows;
  const rows = rank("Hybrid");
  assert.equal(rows[0].id, "B");
  assert.equal(rows[0].met, 3);
  assert.ok(topFit(rows[1], rows[0]));
  assert.ok(!topFit(rows[2], rows[0]));
  assert.ok(!topFit({ ...rows[0], missing: ["Java", "SQL"] }, rows[0]));
  assert.deepEqual(
    rows.at(-1).evidence.map((e) => e.ok),
    [null, null, null],
  );
  assert.equal(
    rank("Hybrid", { budget: "", radius: "", minYears: "" })[0].evidence.length,
    0,
  );
  assert.ok(
    rank("Remote").every((r) => r.km == null && r.evidence.length === 2),
  );
  assert.equal(distanceKm("Paris, France", "Colombo"), null);
  assert.ok(distanceKm("Bengaluru, India", "Chennai, India") > 200);
  assert.ok(distanceKm("Dubai, UAE", "Doha, Qatar") > 300);
  assert.throws(() => criteria({ budget: -1 }, check));
  assert.throws(() => criteria({ currency: "fake" }, check));
  assert.ok(
    matchesSearch(
      { years: 6, role: "Engineer", skills: "C++, React" },
      parseSearch("React C++ 6 years"),
    ),
  );
  assert.ok(
    !matchesSearch(
      { years: 6, role: "Engineer", skills: "C#, React" },
      parseSearch("C++"),
    ),
  );
  assert.ok(
    !matchesSearch({ role: "Designer" }, parseSearch("Designer 4+ years")),
  );
});

test("Recruiter plans are validated and never sold below their price", () => {
  const plan = (monthlyUSD, jobs) => ({ monthlyUSD, jobs });
  assert.deepEqual(
    recruiterPlans("").map((p) => [p.name, p.monthlyUSD, p.jobs]),
    [["Starter", 100, 3], ["Growth", 250, 10], ["Business", 500, null]],
  );
  const good = [plan(120, 5), plan(260, 20), plan(600, null)];
  assert.equal(recruiterPlans(plansSetting(good))[1].monthlyUSD, 260);
  for (const bad of [
    null,
    good.slice(1),
    [plan(0, 5), good[1], good[2]],
    [plan("120", 5), good[1], good[2]],
    [plan(120.5, 5), good[1], good[2]],
    [plan(300, 5), good[1], good[2]],
    [plan(120, 0), good[1], good[2]],
    [plan(120, null), good[1], good[2]],
    [good[0], plan(260, 5), good[2]],
  ])
    assert.throws(() => plansSetting(bad), { http: 400 });

  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE users(id,until,tier,jobLimit,planUSD); CREATE TABLE trials(id PRIMARY KEY,until); INSERT INTO users(id,until) VALUES('a',0)");
  const run = (q, ...v) => db.prepare(q).run(...v);
  const one = (q, ...v) => db.prepare(q).get(...v);
  const now = Date.now();
  const buy = (tier, jobs, usd) => {
    grantMonth({ one, run }, "a", { tier, jobs, usd }, now);
    const u = one("SELECT * FROM users");
    return [u.tier, u.jobLimit, Math.round((u.until - now) / 86400000)];
  };
  assert.deepEqual(buy("starter", 3, 100), ["starter", 3, 30]);
  // 30 days at $100 are worth 6 days at $500.
  assert.deepEqual(buy("business", null, 500), ["business", null, 36]);
  // An old Starter link paid late adds 6 days, not a month of Business.
  assert.deepEqual(buy("starter", 3, 100), ["business", null, 42]);
  db.close();
});

test(
  "Interview calendar, preview, booking isolation and cancellation",
  { timeout: 35000 },
  async (t) => {
    const { base, b, post } = await startMarket(t, 4199);
    const p = await b.newPage({ timezoneId: "Asia/Colombo" });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(base + "talent/#company?tab=interviews&mode=call");
    await wait(p, "Schedule an interview");
    for (const width of [320, 390, 768, 1024, 1280, 1440]) {
      await p.setViewportSize({ width, height: 920 });
      assert.deepEqual(
        await p
          .locator(".sc-paper,.sc-when,.sc-who,.sc-time,.sc-header,.sc-days")
          .evaluateAll((els) =>
            els
              .filter((e) => e.scrollWidth > e.clientWidth + 1)
              .map((e) => e.className),
          ),
        [],
        String(width),
      );
    }
    await p.getByRole("button", { name: "Connections", exact: true }).click();
    await click(p, "Disconnect Zoom");
    await click(p, "Done");
    await p.getByRole("button", { name: "Zoom", exact: true }).click();
    await p
      .locator(".sc-header")
      .getByRole("button", { name: "Connect Zoom" })
      .click();
    await p.getByRole("dialog").getByText("Connect Zoom").click();
    await click(p, "Done");
    await p.getByLabel("Next month").click();
    await p.locator(".sc-days").getByText("10", { exact: true }).click();
    const date = await p.getByLabel("Date", { exact: true }).inputValue();
    assert.equal(date.slice(-2), "10");
    await p.getByLabel("Start time").fill("13:15");
    await p.getByLabel("Duration").selectOption("45");
    await p.getByLabel("Choose from Handpick").selectOption("0");
    assert.equal(
      await p.getByLabel("Candidate name").inputValue(),
      "Emma Carter",
    );
    await p.getByLabel(/Invitation note/).fill("Discuss your portfolio.");
    await click(p, "Preview email");
    await p
      .getByRole("dialog")
      .getByText(/Discuss your portfolio/)
      .waitFor();
    await p.getByRole("button", { name: "Close", exact: true }).click();
    await click(p, "Schedule demo interview");
    await p.getByText(/Demo interview scheduled/).waitFor();
    await p.reload();
    await wait(p, "View invite");
    const api = "studio/calendar/";
    const agenda = async (page) =>
      (await (await page.request.get(base + "api/" + api + "agenda")).json())
        .records;
    const [r] = await agenda(p);
    assert.equal(r.state, "demo");
    assert.equal(r.link, null);
    assert.equal(r.provider, "zoom");
    assert.equal(r.ends - r.starts, 45 * 60000);
    assert.equal(new Date(r.starts).toISOString(), date + "T07:45:00.000Z");
    const other = await b.newPage();
    assert.deepEqual(await agenda(other), []);
    const cancel = api + r.id + "/cancel";
    assert.equal((await post(other, cancel, {})).status(), 404);
    assert.equal(
      (
        await post(p, api + "book", {
          ...r,
          demo: true,
          duration: 30,
          date,
          time: "13:30",
        })
      ).status(),
      409,
    );
    await p.locator(".sc-agenda").getByText("Cancel", { exact: true }).click();
    await click(p, "Cancel interview");
    await wait(p, "Demo interview canceled.");
    assert.deepEqual(await agenda(p), []);
    await p.getByRole("button", { name: "Microsoft Teams" }).click();
    await p.getByLabel("Choose from Handpick").selectOption("1");
    await click(p, "Preview email");
    await p
      .getByRole("dialog")
      .getByText(/Outlook Calendar formats/)
      .waitFor();
    await p.getByRole("button", { name: "Close", exact: true }).click();
    await click(p, "Schedule demo interview");
    await wait(p, "View invite");
    assert.equal((await agenda(p))[0].provider, "teams");
    assert.deepEqual(errors, []);
  },
);
test(
  "Talent interview examples, reviewed transcripts and shared-tab capture",
  { timeout: 60000 },
  async (t) => {
    const { base, b, post } = await startMarket(t, 4197);
    const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(base + "talent/");
    await click(p, "Why Handpick");
    await p
      .locator(".ht-origin")
      .getByText(/United Arab Emirates/)
      .waitFor();
    await click(p, "Interviews");
    await click(p, "Get AI feedback");
    await p
      .locator(".iv-feedback")
      .getByText(/brought both teams/)
      .waitFor();
    await click(p, "Ownership");
    await click(p, "Get AI feedback");
    await wait(p, "Check the outcome");
    await click(p, "Open first interview");
    await click(p, "Review interview");
    await wait(p, "7 / 9");
    for (const width of [320, 390, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 820 });
      await p.waitForFunction(
        () => document.documentElement.scrollWidth <= innerWidth,
        undefined,
        { timeout: 2000 },
      );
    }
    await click(p, "Paste transcript");
    const draft = p.locator(".mt-review textarea");
    await draft.fill(
      "Interviewer: Tell me about a time your team disagreed. How did you reach a decision?\nCandidate: I brought both teams together and asked each to explain their concerns. Completion rose from 72% to 86%.",
    );
    const review = p.getByRole("button", {
      name: "Review interview",
      exact: true,
    });
    assert.equal(await review.isDisabled(), true);
    await p.locator(".mt-review input[type=checkbox]").check();
    await review.click();
    await wait(p, "3 / 9");
    await click(p, "Clear transcript");
    assert.equal(await p.locator(".mt-score progress").count(), 0);
    await click(p, "Single answer");
    await click(p, "Enter answer");
    await p
      .locator(".iv-field textarea")
      .fill(
        "I brought both teams together and asked each to explain their concerns.",
      );
    await p.locator(".iv-check input").check();
    await click(p, "Get AI feedback");
    await wait(p, "Check the outcome");
    await click(p, "First interview");
    await click(p, "Live call");
    if (!(await (await p.request.get(base + "api/me")).json()).speech) {
      await wait(
        p,
        "Speech recognition is unavailable on this server. Paste a transcript instead.",
      );
      return;
    }
    assert.equal(
      (await post(p, "interview-audio", { pcm: "AAA=" })).status(),
      400,
    );
    const connect = p.getByRole("button", { name: "Connect meeting tab" });
    assert.equal(await connect.isDisabled(), true);
    for (const width of [320, 390, 1024, 1440]) {
      await p.setViewportSize({ width, height: 840 });
      await p.waitForFunction(
        () => {
          const row = document.querySelector(".mt-review .iv-check");
          return (
            row &&
            row.querySelector("span").getBoundingClientRect().width >
              row.clientWidth - 42 &&
            row.querySelector("input").getBoundingClientRect().width <= 20
          );
        },
        undefined,
        { timeout: 1800 },
      );
    }
    await p.locator(".iv-check input").check();
    // No camera, microphone or browser tab is actually shared in this test.
    await p.evaluate(() => {
      const canvas = document.createElement("canvas");
      const fake = () => canvas.captureStream().getVideoTracks()[0];
      window.testCapture = { fake, streams: [] };
      navigator.mediaDevices.getDisplayMedia = async () => {
        const v = fake();
        v.getSettings = () => ({ displaySurface: "browser" });
        return new MediaStream([v]);
      };
    });
    await connect.click();
    await p
      .locator('.mt-review [role="alert"]')
      .filter({ hasText: "Share tab audio" })
      .waitFor();
    const fixture = process.env.HANDPICK_SYNTHETIC_PCM;
    let audio;
    if (fixture) {
      const { readFileSync } = await import("node:fs");
      audio = readFileSync(fixture).toString("base64");
    } else {
      await p.route("**/api/interview-audio", async (route) => {
        assert.equal(route.request().postDataJSON().consent, true);
        await route.fulfill({
          json: { text: "This is a synthetic audio test." },
        });
      });
    }
    await p.evaluate((pcm) => {
      const ctx = new AudioContext({ sampleRate: 16000 });
      function fakeStream(tab) {
        const stream = ctx.createMediaStreamDestination();
        const source = ctx.createBufferSource();
        const samples = pcm
          ? new Int16Array(
              Uint8Array.from(atob(pcm), (c) => c.charCodeAt(0)).buffer,
            )
          : null;
        source.buffer = ctx.createBuffer(1, samples?.length || 12000, 16000);
        const dest = source.buffer.getChannelData(0);
        for (let i = 0; i < dest.length; i++)
          dest[i] = samples ? samples[i] / 32768 : 0.2 * Math.sin(i / 6);
        source.connect(stream);
        if (tab) {
          const v = window.testCapture.fake();
          v.getSettings = () => ({ displaySurface: "browser" });
          stream.stream.addTrack(v);
        }
        window.testCapture.streams.push(stream.stream);
        source.start(ctx.currentTime + (tab ? 0.75 : 0.4));
        return stream.stream;
      }
      navigator.mediaDevices.getDisplayMedia = async () => fakeStream(true);
      navigator.mediaDevices.getUserMedia = async () => fakeStream(false);
    }, audio);
    await connect.click();
    await wait(p, "Listening · Mic + meeting tab");
    await p.waitForFunction(
      () =>
        /Candidate:/.test(
          document.querySelector(".mt-review textarea")?.value,
        ) &&
        /Interviewer:/.test(
          document.querySelector(".mt-review textarea")?.value,
        ),
      undefined,
      { timeout: 19000 },
    );
    await click(p, "Stop listening");
    await wait(p, "Clear transcript");
    if (audio) assert.match(await draft.inputValue(), /test both designs/i);
    assert.ok(
      await p.evaluate(() =>
        window.testCapture.streams.every((s) =>
          s.getTracks().every((t) => t.readyState === "ended"),
        ),
      ),
    );
    assert.deepEqual(errors, []);
  },
);

test(
  "FoloUp studio creates a private interview, accepts a candidate and controls access",
  { timeout: 50000 },
  async (t) => {
    const { base, b, post } = await startMarket(t, 4198);
    const recruiterContext = await b.newContext();
    const company = await recruiterContext.newPage();
    const guest = await b.newPage();
    for (const p of [company, guest]) p.setDefaultTimeout(5500);
    const errors = [];
    for (const p of [company, guest])
      p.on("pageerror", (e) => errors.push(e.message));
    await company.goto(base + "talent/#company?tab=interviews");
    const btn = (p, name) => p.getByRole("button", { name, exact: true });
    await btn(company, "Create interview").click();
    await company
      .getByRole("combobox", { name: "Job post", exact: true })
      .selectOption("1");
    await company.getByLabel("Number of questions").selectOption("2");
    await btn(company, "Generate questions").click();
    await company
      .getByRole("textbox", { name: "Question 1", exact: true })
      .waitFor();
    assert.match(
      await company
        .getByRole("textbox", { name: "Question 1", exact: true })
        .inputValue(),
      /Figma/,
    );
    await company.getByLabel("Follow-ups").last().selectOption("0");
    await btn(company, "Create interview link").click();
    const url = await company
      .getByLabel("Candidate interview link")
      .inputValue();
    const key = url.split("key=")[1];
    assert.match(key, /^[0-9a-f]{48}$/);
    const voice = "voice/" + key;
    const studio = "studio/" + key;
    assert.equal(
      (await guest.request.get(base + "api/" + studio)).status(),
      404,
    );
    assert.equal(
      (
        await post(guest, voice + "/turn", { index: 0, answers: ["hello"] })
      ).status(),
      400,
    );
    await guest.goto(url);
    await guest.getByLabel("Your name").fill("Chris Example");
    await guest.getByLabel("Contact email").fill("example@test.invalid");
    assert.equal(await btn(guest, "Start interview").isDisabled(), true);
    await guest.locator(".iv-check input").check();
    await btn(guest, "Start interview").click();
    if (
      process.env.HANDPICK_SYNTHETIC_PCM &&
      (await btn(guest, "Speak answer").isVisible())
    ) {
      const { readFileSync } = await import("node:fs");
      const input = readFileSync(process.env.HANDPICK_SYNTHETIC_PCM).toString(
        "base64",
      );
      await guest.evaluate((audio) => {
        navigator.mediaDevices.getUserMedia = async () => {
          const ctx = new AudioContext({ sampleRate: 16000 });
          const dest = ctx.createMediaStreamDestination();
          const voice = ctx.createBufferSource();
          const samples = new Int16Array(
            Uint8Array.from(atob(audio), (ch) => ch.charCodeAt(0)).buffer,
          );
          voice.buffer = ctx.createBuffer(1, samples.length, 16000);
          voice.buffer
            .getChannelData(0)
            .set(Float32Array.from(samples, (x) => x / 32768));
          voice.connect(dest);
          voice.start(ctx.currentTime + 0.45);
          window.testVoiceStream = dest.stream;
          return dest.stream;
        };
      }, input);
      await btn(guest, "Speak answer").click();
      await guest.waitForFunction(
        () =>
          /test both designs/i.test(
            document.querySelector(".st-call textarea")?.value,
          ),
        undefined,
        { timeout: 19000 },
      );
      await btn(guest, "Stop microphone").click();
      await btn(guest, "Speak answer").waitFor();
      assert.ok(
        await guest.evaluate(() =>
          window.testVoiceStream
            .getAudioTracks()
            .every((t) => t.readyState === "ended"),
        ),
      );
      assert.equal(await guest.locator('[role="alert"]').count(), 0);
    }
    await guest
      .getByLabel("Your answer")
      .fill("We used Figma to prototype an order page.");
    await btn(guest, "Continue").click();
    await wait(guest, "Follow-up 1");
    await guest
      .getByLabel("Your answer")
      .fill(
        "I tested the prototype on mobile and reduced entry errors by 12 percent.",
      );
    await btn(guest, "Continue").click();
    await wait(guest, "Question 2 of 2");
    await guest
      .getByLabel("Your answer")
      .fill(
        "I planned a test with the whole design team and we improved the prototype.",
      );
    await btn(guest, "Continue").click();
    await wait(guest, "Review your answers");
    await btn(guest, "Submit interview").click();
    await wait(guest, "Interview submitted");
    await btn(company, "Refresh responses").click();
    await company.locator(".st-answer").first().waitFor();
    assert.ok(
      (await company.locator(".st-answer").first().innerText()).includes(
        "12 percent",
      ),
    );
    await btn(company, "Mark reviewed").click();
    await company.getByText(/Reviewed ·/).waitFor();
    const scheduleLink = await company
      .getByRole("link", { name: "Schedule interview" })
      .getAttribute("href");
    const next = await recruiterContext.newPage();
    await next.goto(base + "talent/" + scheduleLink);
    await next.getByLabel("Candidate email").waitFor({ timeout: 6000 });
    assert.equal(
      await next.getByLabel("Candidate name").inputValue(),
      "Chris Example",
    );
    assert.equal(
      await next.getByLabel("Candidate email").inputValue(),
      "example@test.invalid",
    );
    await next.close();
    await btn(company, "Pause link").click();
    await btn(company, "Reopen link").waitFor();
    assert.equal(
      (await guest.request.get(base + "api/" + voice)).status(),
      404,
    );
    assert.equal(
      (
        await post(guest, voice + "/audio", { consent: true, pcm: "AAAA" })
      ).status(),
      404,
    );
    await btn(company, "Reopen link").click();
    await btn(company, "Pause link").waitFor();
    await guest.reload();
    await guest.getByLabel("Your name").waitFor();
    for (const width of [320, 390, 780, 1350]) {
      for (const p of [guest, company]) {
        await p.setViewportSize({ width, height: 900 });
        await p.waitForFunction(
          () => document.documentElement.scrollWidth <= innerWidth,
          undefined,
          { timeout: 1700 },
        );
      }
    }
    await btn(company, "Delete interview").click();
    await btn(company, "Delete link and all answers").click();
    await btn(company, "Create interview").waitFor();
    assert.equal(
      (await guest.request.get(base + "api/" + voice)).status(),
      404,
    );
    await btn(company, "Create interview").click();
    await company.locator(".st-file input").setInputFiles({
      name: "plan.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          name: "QA Engineer",
          questions: [
            {
              id: "q1",
              question: "What test did you write first?",
              follow_up_count: 2,
            },
          ],
        }),
      ),
    });
    await company
      .getByRole("textbox", { name: "Question 1", exact: true })
      .waitFor();
    assert.equal(await company.getByLabel("Follow-ups").inputValue(), "2");
    assert.deepEqual(errors, []);
  },
);
