import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  aiReview,
  readCVs,
  redact,
  skillTerms,
  yearsWorked,
} from "./cv-reader.js";

const env = { OPENAI_API_KEY: "test" };
const reply = (data) =>
  Response.json({
    status: "completed",
    output: [{ type: "message", content: [{ text: JSON.stringify(data) }] }],
  });
const row = (id, extra) => ({
  id,
  status: "PDF",
  matches: [],
  missing: [],
  extras: [],
  related: [],
  proof: [],
  facts: {},
  conflicts: [],
  ...extra,
});
const cv =
  "Nimal Perera nimal@example.com\nEngineer, Acme (2014 - 2016)\nRan apps on EKS.\nSkills: Docker";

test("Production CV reading needs an explicit switch", () => {
  assert.equal(aiReview({}, true), false);
  assert.equal(aiReview(env, true), true);
  assert.equal(aiReview(env, false), false);
  assert.equal(aiReview({ ...env, AI_CV_REVIEW: "true" }, false), true);
});

test("Contact details are removed and job dates survive", () => {
  const out = redact(
    "Nimal Perera, +94 77 123 4567, 199912345678, a@b.lk, https://x.y/z\n2014 - 2016, 2014-01 - 2016-03",
    "nimal perera",
  );
  assert.doesNotMatch(out, /Nimal|4567|1999|@|https/);
  assert.match(out, /2014 - 2016, 2014-01 - 2016-03/);
});

test("Skills keep custom names and years ignore overlaps and bad dates", () => {
  assert.deepEqual(skillTerms("reactjs, React, Terraform,"), [
    "React",
    "Terraform",
  ]);
  const at = new Date(2026, 0, 15);
  const job = (start, end) => ({ start, end });
  assert.equal(
    yearsWorked([job("2014", "2016"), job("2015-01", "2017-01")], at),
    3,
  );
  assert.equal(yearsWorked([job("2024-01", "present")], at), 2);
  assert.equal(
    yearsWorked([job("2020", "2018"), job("2030", "2031"), job("x", "")], at),
    0,
  );
});

test("Only quotes found in the CV count, and code does the scoring", async () => {
  let sent;
  const { rows, ai } = await readCVs({
    env,
    owner: "a",
    rows: [row(1, { matches: ["Docker"], proof: [{ skill: "Docker" }] })],
    required: ["Kubernetes", "Docker", "Leadership"],
    preferred: ["Terraform"],
    load: () => ({ name: "Nimal Perera", blocks: [["PDF p. 1", cv]] }),
    request: async (url, options) => {
      sent = JSON.parse(options.body);
      const skill = (id, level, quote) => ({ id, level, quote, evidence: "x" });
      return reply({
        skills: [
          skill(1, "used", "ran apps on  EKS"),
          skill(2, "listed", "Docker expert for ten years"),
          skill(3, "used", "Led a team of 40"),
          skill(4, "none", ""),
        ],
        jobs: [
          { start: "2014", end: "2016", quote: "2014 - 2016" },
          { start: "2001", end: "2013", quote: "2001 - 2013" },
        ],
      });
    },
  });
  assert.doesNotMatch(sent.input, /Nimal|@/);
  assert.equal(sent.store, false);
  assert.deepEqual(rows[0].matches, ["Kubernetes", "Docker"]);
  assert.deepEqual(rows[0].missing, ["Leadership"]);
  assert.equal(rows[0].proven, 1);
  assert.equal(rows[0].proof[0].source, "PDF p. 1");
  assert.equal(rows[0].facts.years.value, 2);
  assert.deepEqual(ai, { read: 1, basic: 0 });
});

test("A failed read keeps the local result and labels it", async (t) => {
  t.mock.method(console, "error", () => {});
  let calls = 0;
  const { rows, ai } = await readCVs({
    env,
    owner: "b",
    rows: [
      row(1, { matches: ["Docker"] }),
      row(2, { status: "Manual review needed" }),
    ],
    required: ["Docker"],
    load: ({ id }) => ({ blocks: id === 1 ? [["PDF", cv]] : [] }),
    request: async () => {
      calls++;
      return Response.json({ error: { code: "server" } }, { status: 500 });
    },
  });
  assert.equal(calls, 2);
  assert.deepEqual(rows[0].matches, ["Docker"]);
  assert.equal(rows[0].status, "PDF · Basic match");
  assert.equal(rows[1].status, "Manual review needed");
  assert.deepEqual(ai, { read: 0, basic: 2 });
});

test("Hosted writing requires sign-in", async (t) => {
  const server = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      ...env,
      PORT: "4206",
      BASE_URL: "http://127.0.0.1:4206",
      NODE_ENV: "test",
      DEMO: "true",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(() => server.kill());
  await new Promise((ready) => server.stdout.once("data", ready));
  const r = await fetch("http://127.0.0.1:4206/api/write", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role: "Engineer", skills: "Docker" }),
  });
  assert.equal(r.status, 401);
});
