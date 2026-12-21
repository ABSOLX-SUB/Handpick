import test from "node:test";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { recruiterRate } from "./recruiter-pricing.js";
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
test(
  "job, profile, inbox, billing and PDF flows",
  { timeout: 65000 },
  async (t) => {
    const base = "http://127.0.0.1:4179/";
    const server = spawn(process.execPath, ["server.js"], {
      env: {
        ...process.env,
        PORT: "4179",
        BASE_URL: base.slice(0, -1),
        NODE_ENV: "test",
        DEMO: "true",
        OPENAI_API_KEY: "",
        GOOGLE_CLIENT_ID: "",
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
    t.after(() => server.kill());
    await new Promise((r) => server.stdout.once("data", r));
    const b = await chromium.launch({ channel: "chrome" });
    t.after(() => b.close());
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
    const click = (p, s) => p.getByText(s, { exact: true }).first().click();
    const wait = (p, s) => p.getByText(s, { exact: true }).first().waitFor();
    const fill = async (p, data) => {
      for (const [k, v] of Object.entries(data))
        await p.locator('form [name="' + k + '"]').fill(v);
    };
    const get = async (p, s) => p.request.get(base + "api/" + s);
    const json = async (p, s) => (await get(p, s)).json();
    await p.goto(base + "#pricing");
    await wait(p, "Sign in");
    assert.equal(await p.locator('a[href="#pricing"]').count(), 0);
    assert.doesNotMatch(
      await p.locator("body").innerText(),
      /\$50|\$2\b|\$100|\$250/,
    );
    await p.goto(base);
    assert.match(
      await p.locator(".hero h1").innerText(),
      /Handpick a job\s+that fits your life/,
    );
    assert.match(
      await p.locator(".hero p").innerText(),
      /local and remote jobs for free/,
    );
    assert.doesNotMatch(
      await p.locator(".hero").innerText(),
      /next hire|Hiring\?/,
    );
    await click(p, "Explore companies");
    await p.waitForURL(base + "#companies");
    await p.goto(base);
    await p.locator(".popular").getByText("Canada", { exact: true }).click();
    await p
      .locator(".regions button[aria-pressed=true]")
      .filter({ hasText: "Canada" })
      .waitFor();
    await click(p, "Remote only");
    await click(p, "USA");
    assert.match(p.url(), /region=us/);
    assert.match(p.url(), /mode=Remote/);
    await click(p, "Work from anywhere");
    await wait(p, "See all remote jobs");
    await wait(p, "Frontend Engineer");
    assert.equal(
      await p
        .locator(".jobtitle")
        .filter({ hasText: "Product Designer" })
        .count(),
      0,
    );
    await p.goto(base);
    assert.equal((await get(p, "talent")).status(), 401);
    assert.equal((await get(p, "offers")).status(), 401);
    await fill(p, { q: "Engineer", location: "Remote" });
    await click(p, "Search jobs");
    await wait(p, "Frontend Engineer");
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
    assert.ok(await p.locator('a[href="#pricing"]').count());
    assert.equal((await get(p, "talent")).status(), 403);
    await click(p, "Resume builder");
    await p.getByRole("button", { name: "Use Atlas template" }).waitFor();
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
      await p.locator("select[aria-label=type]").inputValue(),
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
    assert.doesNotMatch(await r.locator("body").innerText(), /\$100/);
    await click(r, "Subscribe");
    await wait(r, "$250 / month");
    assert.equal(
      (
        await r.request.post(base + "api/checkout", {
          data: { plan: "pro", monthlyUSD: 100, location: "Colombo" },
        })
      ).status(),
      409,
    );
    const payment = r.waitForResponse(
      (response) => response.url() === base + "api/checkout",
    );
    await click(r, "Simulate payment");
    assert.equal((await (await payment).json()).amountUSD, 250);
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
    const post = (page, route, data) =>
      page.request.post(base + "api/" + route, { data });
    const posted = (await json(r, "me")).posted[0];
    const job = posted.id;
    assert.match(posted.shareKey, /^[a-f0-9]{24}$/);
    assert.equal((await json(r, "me")).recruiterRate.monthlyUSD, 250);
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
    const visitor = await b.newPage();
    visitor.setDefaultTimeout(6500);
    await visitor.goto(url);
    await wait(visitor, "Sign in to apply");
    await wait(visitor, "Lead Architect");
    await wait(visitor, "Design spaces");
    const shared = await json(visitor, "openings/" + posted.shareKey);
    assert.ok(
      !("owner" in shared || "email" in shared || "applicants" in shared),
    );
    assert.equal((await get(visitor, "openings/malformed")).status(), 404);
    await click(visitor, "Sign in to apply");
    await wait(visitor, "Job seeker demo");
    await visitor.keyboard.press("Escape");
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
    await click(r, "Send invitation");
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
    await r.goto(base + "#company?tab=applicants");
    await click(r, "Find best fit");
    await wait(r, "AI best fit");
    await wait(r, "LKR 230,000 / mo");
    await r.locator("button.settings").click();
    await r.locator('[name="currency"]').selectOption("USD");
    await click(r, "Apply and compare");
    await wait(r, "Different currency");
    await r.goto(base + "#company?tab=talent");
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
    await wait(p, "Ravi Perera");
    await p.getByText(/Remote role. Distance ignored/).waitFor();
    await p.locator(".winner .fit-contact .primary").click();
    await click(p, "Connect Gmail");
    const compose = p.locator("dialog .mail-draft");
    assert.match(
      await compose.locator("textarea").inputValue(),
      /Hi Ravi.*React/s,
    );
    await compose.getByText("Ask a question").click();
    assert.match(
      await compose.locator("textarea").inputValue(),
      /example of a recent project/,
    );
    await compose.getByText("Simulate send").click();
    await p.locator(".winner .compact").getByText("Simulate send").click();
    await click(p, "Invitations");
    await wait(p, "Email activity");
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
    await p.goto(base + "#company?tab=ai");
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
      "pricing",
      "account",
      "profile",
      "builder",
      "builder?edit=1",
      "privacy",
      "cookies",
      "company",
      "company?tab=ai",
      "company?tab=jobs",
      "job?ref=" + posted.shareKey,
      "company?tab=applicants",
      "company?tab=talent",
      "companies",
      "companies?name=Paris%20Lab",
    ]) {
      await p.goto(base + "#" + route);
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
    assert.ok((await post(r, "jobs/" + job + "/close", {})).ok());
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
    // A Sri Lankan company gets its local quote even with an overseas device.
    const domestic = await b.newPage({ timezoneId: "Asia/Dubai" });
    domestic.setDefaultTimeout(7500);
    await post(domestic, "demo", { recruiter: false });
    await post(domestic, "recruiter", {
      name: "Case B",
      company: "Island Lab",
      title: "Hiring lead",
      location: "Galle, Sri Lanka",
    });
    await domestic.goto(base + "#pricing");
    await wait(domestic, "$100");
    assert.doesNotMatch(await domestic.locator("body").innerText(), /\$250/);
    await click(domestic, "Subscribe");
    await wait(domestic, "$100 / month");
    const domesticPayment = domestic.waitForResponse(
      (r) => r.url() === base + "api/checkout",
    );
    await click(domestic, "Simulate payment");
    assert.equal((await (await domesticPayment).json()).amountUSD, 100);
    await domestic.close();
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
  assert.equal(preferCountry("", "Europe/London"), "");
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

test("Only the applicable recruiter rate is returned", () => {
  for (const city of [
    "Sri Lanka",
    "Colombo",
    "Jaffna, LK",
    "Galle, Sri Lanka",
    "Kandy",
    "Nuwara Eliya",
    "මහනුවර, ශ්‍රී ලංකාව",
    "யாழ்ப்பாணம், இலங்கை",
  ])
    assert.deepEqual(recruiterRate(city), {
      monthlyUSD: 100,
      market: "Sri Lanka",
    });
  for (const city of [
    "Paris",
    "Colombo, Brazil",
    "Hyderabad, India",
    "Dubai, UAE",
    "Toronto, Canada",
    "Doha, Qatar",
  ])
    assert.deepEqual(recruiterRate(city), {
      monthlyUSD: 250,
      market: "International",
    });
  assert.equal(recruiterRate(""), null);
});
