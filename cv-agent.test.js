import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { python, driveFiles } from "./cv-agent.js";
import { labels } from "./matching.js";
const base64 = (text) => Buffer.from(text).toString("base64");

test("Python reads Word, flags a malformed PDF and distinguishes related skills from evidence", async () => {
  const exe =
    process.env.CV_PYTHON ||
    (process.platform === "win32"
      ? ".venv/Scripts/python.exe"
      : ".venv/bin/python");
  const file = execFileSync(exe, [
    "-c",
    `import zipfile,io,base64
buf=io.BytesIO()
with zipfile.ZipFile(buf,"w") as z:
    z.writestr("word/document.xml",'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Figma, Python and MySQL. No experience with React.</w:t></w:r></w:p></w:body></w:document>')
print(base64.b64encode(buf.getvalue()).decode())`,
  ])
    .toString()
    .trim();
  const { rows } = await python({
    action: "review",
    required: ["Figma", "SQL", "React"],
    preferred: ["Python"],
    labels: Object.fromEntries(labels),
    records: [
      { id: 1, kind: "docx", file },
      { id: 2, kind: "pdf", file: base64("broken") },
    ],
  });
  assert.deepEqual(rows[0].matches, ["Figma"]);
  assert.deepEqual(rows[0].extras, ["Python"]);
  assert.ok(
    rows[0].related.some((r) => r.skill === "SQL" && r.evidence === "MySQL"),
  );
  assert.equal(rows[1].status, "Manual review needed");
});

test("SQLite imports the approved view with a 100-row cap and preserves missing data", async () => {
  const dir = mkdtempSync(join(tmpdir(), "handpick-cv-")),
    path = join(dir, "sample.sqlite");
  try {
    const db = new DatabaseSync(path);
    db.exec(
      "CREATE TABLE resumes(id INTEGER, name TEXT, cv TEXT);CREATE VIEW handpick_cvs AS SELECT id AS candidate_id, name AS display_name, cv AS resume_text FROM resumes",
    );
    const add = db.prepare("INSERT INTO resumes VALUES(?,?,?)");
    for (let i = 0; i <= 100; i++)
      add.run(i, "Candidate " + i, i ? "React" : "");
    db.close();
    const data = await python({
      action: "database",
      config: { type: "sqlite", path },
    });
    assert.equal(data.records.length, 100);
    assert.equal(data.more, true);
    assert.equal(data.records[0].status, "Manual review needed");
    assert.equal(data.records[1].blocks[0][1], "React");
  } finally {
    unlinkSync(path);
    rmdirSync(dir);
  }
});

test("Drive adapter restricts the list, exports Google Docs and skips oversized files", async () => {
  const urls = [];
  const data = await driveFiles("ExampleFolder", "demo", async (url, opts) => {
    assert.equal(opts.headers.Authorization, "Bearer demo");
    urls.push(new URL(url));
    if (urls.length === 1)
      return Response.json({
        nextPageToken: "page2",
        files: [
          {
            name: "A",
            id: "1",
            mimeType: "application/vnd.google-apps.document",
          },
          {
            name: "B.pdf",
            id: "2",
            mimeType: "application/pdf",
            size: "7000000",
          },
          { name: "C.txt", id: "3", mimeType: "text/plain" },
        ],
      });
    return new Response("Figma");
  });
  assert.ok(
    urls[0].searchParams
      .get("q")
      .includes("'ExampleFolder' in parents and trashed=false"),
  );
  assert.equal(urls.length, 3);
  assert.ok(urls[1].pathname.endsWith("1/export"));
  assert.equal(urls[2].searchParams.get("alt"), "media");
  assert.equal(data.more, true);
  assert.equal(data.records[0].file, base64("Figma"));
  assert.equal(data.records[1].file, undefined);
  await assert.rejects(
    driveFiles(
      "ExampleFolder",
      "demo",
      async () => new Response(null, { status: 403 }),
    ),
    /Drive could not access/,
  );
});

import express from "express";
import { installCV } from "./cv-agent.js";
import { writeFileSync } from "node:fs";
import { once } from "node:events";

test("Production routes isolate recruiter data and bind Drive state to its session", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "handpick-org-")),
    path = join(dir, "sample.sqlite"),
    config = join(dir, "sources.json");
  const prev = process.env.CV_SOURCES_FILE;
  const db = new DatabaseSync(path);
  db.exec(
    "CREATE TABLE handpick_cvs(candidate_id,display_name,resume_text);INSERT INTO handpick_cvs VALUES(1,'Case A','Figma, CSS\nLocation: Galle, Sri Lanka\nExperience: 2 years\nExpected monthly pay: USD 2000'),(2,'Case B','Figma\nLocation: Negombo, Sri Lanka\nExperience: 5 years\nExpected monthly pay: LKR 230000')",
  );
  db.close();
  writeFileSync(
    config,
    JSON.stringify([{ recruiterId: "A", type: "sqlite", path }]),
  );
  process.env.CV_SOURCES_FILE = config;
  t.after(() => {
    if (prev === undefined) delete process.env.CV_SOURCES_FILE;
    else process.env.CV_SOURCES_FILE = prev;
    unlinkSync(path);
    unlinkSync(config);
    rmdirSync(dir);
  });
  const app = express();
  app.use(express.json(), (req, res, next) => {
    const who = req.get("session");
    req.cookies = { hp: who };
    if (who) req.user = { id: who[0] };
    next();
  });
  const check = (ok, message, http = 400) => {
    if (!ok) throw Object.assign(Error(message), { http });
  };
  installCV({
    app,
    demo: false,
    base: "https://example.com",
    env: { DRIVE_CLIENT_ID: "demo-id", DRIVE_CLIENT_SECRET: "secret" },
    auth: (req, res, next) => {
      check(req.user, "Sign in", 401);
      next();
    },
    pro: (req, res, next) => next(),
    rateLimit: () => (req, res, next) => next(),
    one: () => ({ id: 1 }),
    check,
  });
  app.use((e, req, res, next) =>
    res.status(e.http || 500).json({ error: e.message }),
  );
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/api/cv/";
  const post = (name, session, data = {}) =>
    fetch(url + name, {
      method: "POST",
      headers: { "content-type": "application/json", session },
      body: JSON.stringify(data),
    });
  assert.equal((await post("options", "", { preview: true })).status, 401);
  assert.equal((await post("database", "B", { path })).status, 409);
  const src = await (await post("database", "A1")).json();
  assert.equal(src.count, 2);
  const request = {
    job: 1,
    ids: [src.id],
    pool: "import",
    required: "Figma",
    preferred: "CSS",
  };
  for (const other of ["B", "A2"])
    assert.equal((await post("review", other, request)).status, 404);
  const compared = await (await post("review", "A1", request)).json();
  assert.deepEqual(
    compared.rows.map((r) => r.best),
    [true, false],
  );
  assert.equal(compared.rows[0].name, "Case A");
  const compare = (prefs) => post("review", "A1", { ...request, prefs });
  const prefs = {
    mode: "Hybrid",
    location: "Colombo",
    radius: 40,
    minYears: 4,
    budget: 240000,
    currency: "LKR",
  };
  const matched = await (await compare(prefs)).json();
  assert.equal(matched.rows[0].name, "Case B");
  assert.equal(matched.rows[0].best, true);
  assert.equal(matched.rows[0].km, 30);
  assert.equal(matched.rows[0].met, 3);
  assert.deepEqual(
    matched.rows[1].evidence.map((e) => e.ok),
    [false, null, false],
  );
  const cityOnly = await (await compare({ ...prefs, radius: "" })).json();
  assert.ok(cityOnly.rows.every((row) => !row.best));
  const remote = await (
    await compare({ ...prefs, mode: "Remote", minYears: 6 })
  ).json();
  assert.equal(remote.prefs.radius, null);
  assert.ok(
    remote.rows.every(
      (row) => !row.best && row.km === null && row.evidence.length === 2,
    ),
  );
  assert.equal((await compare({ ...prefs, location: "" })).status, 400);
  assert.equal((await compare({ ...prefs, radius: -2 })).status, 400);
  assert.equal((await compare({ ...prefs, minYears: 81 })).status, 400);
  assert.equal((await compare({ ...prefs, currency: "invalid" })).status, 400);
  assert.equal((await compare({ ...prefs, mode: "unknown" })).status, 400);

  const drive = await (
    await post("drive", "A1", {
      folder: "https://drive.google.com/drive/folders/ExampleFolder",
    })
  ).json();
  assert.equal(
    new URL(drive.url).searchParams.get("code_challenge_method"),
    "S256",
  );
  assert.ok(!drive.url.includes("secret"));
  const state = { state: drive.state };
  assert.equal((await post("drive-status", "A2", state)).status, 403);
  assert.equal((await post("drive-status", "A1", state)).status, 200);
  await post("drive-cancel", "A1", state);
  assert.equal((await post("drive-status", "A1", state)).status, 403);
});

test("CV details use explicit evidence and flag ambiguous numbers or conflicting cities", async () => {
  const { rows } = await python({
    action: "review",
    labels: Object.fromEntries(labels),
    required: ["Figma"],
    preferred: [],
    records: [
      {
        id: 1,
        kind: "txt",
        file: base64(
          "Current role: Product Designer\nLocation: Negombo, Sri Lanka\nI have 6+ years of experience in design.\nExpected monthly salary: LKR 275,000\nNotice period: 30 days\nFigma, SQL",
        ),
      },
      {
        id: 2,
        kind: "txt",
        file: base64(
          "3–5 years of experience required\nExpected salary: USD 96000 per year\n2018–2023 Engineer at Studio in Colombo\nFigma",
        ),
      },
      {
        id: 3,
        kind: "txt",
        file: base64(
          "Location: Mumbai, India\nLocation: Colombo, Sri Lanka\n7 years of experience\n4 years of experience\nExpected salary: USD 4,500/month\nFigma",
        ),
      },
    ],
  });
  const { facts } = rows[0];
  assert.equal(facts.years.value, 6);
  assert.equal(facts.years.source, "Text");
  assert.match(facts.years.quote, /6\+/);
  assert.equal(facts.location.value, "Negombo, Sri Lanka");
  assert.deepEqual(facts.pay.value, { currency: "LKR", expected: 275000 });
  assert.equal(facts.position.value, "Product Designer");
  assert.equal(facts.notice.value, "30 days");
  assert.deepEqual(rows[0].otherSkills, ["SQL"]);
  assert.deepEqual(rows[1].facts, {});
  assert.deepEqual(rows[2].conflicts, ["location", "years"]);
  assert.deepEqual(rows[2].facts.pay.value, {
    currency: "USD",
    expected: 4500,
  });
});
