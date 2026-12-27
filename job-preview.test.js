import { test } from "node:test";
import assert from "node:assert/strict";
import { jobForReader, detailsForReader } from "./job-preview.js";

test("Shared and native descriptions are limited until a candidate profile exists", () => {
  const job = { owner: "publisher", description: "One two. Three!!" };
  for (const user of [
    undefined,
    { id: "visitor" },
    { id: "other", recruiter: {} },
  ]) {
    assert.equal(jobForReader(job, user).description, "One two. Thr");
    assert.equal(jobForReader(job, user).descriptionLimited, true);
  }
  assert.equal(jobForReader(job, { id: "publisher" }), job);
  assert.equal(
    jobForReader(job, { id: "candidate", role: "Nurse", visible: 0 }),
    job,
  );
  assert.equal(
    jobForReader({ description: "a😀bc" }, null).description,
    "a😀b",
  );
});

test("Only candidate profiles receive the external application link", () => {
  const job = {
    sourceKey: "ITPro:123",
    description: "Mid-level",
    applyUrl: "https://example.org/apply",
  };
  for (const user of [undefined, { id: "new" }, { id: "recruiter", recruiter: {} }]) {
    assert.deepEqual(jobForReader(job, user), {
      sourceKey: job.sourceKey,
      description: job.description,
    });
  }
  assert.equal(jobForReader(job, { id: "user", role: "Nurse", visible: 0 }).applyUrl, "https://example.org/apply");
});

test("External descriptions use one preview budget without changing the full cached listing", () => {
  const details = {
    closes: 125,
    sections: [
      { title: "Role", text: "abcd" },
      { title: "Work", text: "efghijklm" },
      { title: "Next steps", text: "nop" },
    ],
  };
  const preview = detailsForReader(details, { id: "visitor" });
  assert.deepEqual(preview.sections, [
    { title: "Role", text: "abcd" },
    { title: "Work", text: "efghijkl" },
  ]);
  assert.equal(preview.descriptionLimited, true);
  assert.equal(preview.closes, 125);
  assert.equal(
    detailsForReader(details, { role: "Designer" }).sections.length,
    3,
  );
  assert.equal(details.sections[1].text, "efghijklm");
  assert.deepEqual(detailsForReader({ closed: true }), { closed: true });
});
