import test from "node:test";
import assert from "node:assert/strict";
import { isITJob, jobQuery } from "./job-search.js";

test("IT is a sector, with independent keywords and locations", () => {
  for (const query of [
    "IT",
    "it Job",
    "jobs in IT",
    "ICT",
    "I.T. roles",
    "Information Technology jobs",
  ]) {
    const result = jobQuery(query);
    assert.equal(result.it, true);
    assert.equal(result.keywords, "");
  }
  assert.deepEqual(jobQuery("Remote IT support jobs in Sri Lanka"), {
    it: true,
    remote: true,
    keywords: "support",
    location: "Sri Lanka",
  });
  for (const query of [
    "Italy",
    "Italian chef",
    "Hospitality",
    "Audit",
    "ITIL",
    "Support",
  ]) {
    assert.deepEqual(jobQuery(query), { keywords: query });
  }
});

test("IT search includes technical roles across industries", () => {
  for (const [title, tags] of [
    ["IT Manager", "Hospitality"],
    ["L2 IT Support Engineer", "IT"],
    ["DevOps Engineer", ""],
    ["Senior Software Engineer", "Financial Services"],
    ["QA Engineer", "Selenium"],
    ["Network Administrator", ""],
    [
      "Integration Engineer",
      "Engineering · Information Technology And Services",
    ],
    ["Data Analyst", "SQL"],
    ["Frontend Developer", "React"],
    ["Information Security Analyst", "Banking"],
  ])
    assert.equal(isITJob(title, tags), true, title);
});

test("IT ignores incidental matches including an employer's industry", () => {
  for (const [title, tags] of [
    ["Italian Chef", "Hospitality"],
    ["Butler (Italian Speakers)", "Customer Service"],
    ["Ads Quality Rater - Italian (Italy)", "QA & Testing"],
    ["Senior Accountant", "Finance · Information Technology And Services"],
    ["IT Recruiter", "Information Technology"],
    ["Sales Executive", "IT"],
    ["Restaurant Manager", "IT systems"],
    ["BIM Specialist", "Information Technology · Construction"],
    ["Project Manager", "Engineering · Civil Engineering"],
    ["Talent Acquisition Specialist", "HR · Computer Software"],
  ])
    assert.equal(isITJob(title, tags), false, title);
});
