import { test } from "node:test";
import sharp from "sharp";
import { linkedinProfile } from "./profile-details.js";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { unzipSync, strFromU8 } from "fflate";
import { layouts, resumeHTML, resumeSnapshot } from "./resume.js";
import { resumeExamples, exampleDraft } from "./resume-examples.js";
import { resumeWord } from "./resume-word.js";

const draft = {
  ...exampleDraft(resumeExamples[0]),
  template: layouts[0].preferred,
  font: "Georgia",
  spacing: "Compact",
  size: "Small",
  major: "IT",
  stage: 5,
  experienceRows: [{ title: "internal" }],
};
const xmlOf = (bytes) =>
  strFromU8(unzipSync(new Uint8Array(bytes))["word/document.xml"]);
test("Only preview copies show the watermark. Formatting and all fields survive export.", async () => {
  assert.match(resumeHTML(draft, undefined, true), /Handpick/);
  assert.doesNotMatch(resumeHTML(draft), /Handpick/);
  assert.doesNotMatch(
    JSON.stringify(resumeSnapshot(draft)),
    /internal|major|stage/,
  );
  assert.doesNotMatch(
    resumeHTML({ ...draft, font: "</style><script>" }),
    /<script>/,
  );
  for (const l of layouts) {
    const xml = xmlOf(await resumeWord({ ...draft, template: l.preferred }));
    for (const term of [
      "James Carter",
      "Kite Labs",
      "Northbank Retail",
      "Willow Systems",
      "ParcelWatch",
      "Brookfield University",
      "Amazon Web Services",
      "English",
      "Georgia",
    ])
      assert.ok(xml.includes(term), l.name + " " + term);
    assert.doesNotMatch(xml, /Handpick|internal/);
  }
});

test("All templates retain an optional cropped photo and safe LinkedIn profile link", async () => {
  const target = "https://www.linkedin.com/in/robin-lane";
  for (const value of [
    "@robin-lane",
    "robin-lane",
    "linkedin.com/in/robin-lane",
    "https://uk.linkedin.com/in/robin-lane/?trk=shared",
  ]) {
    assert.equal(linkedinProfile(value).url, target);
  }
  for (const value of [
    "",
    "javascript:alert(1)",
    "https://linkedin.com.example.org/in/name",
    "https://linkedin.com/in/%2f%3cx%3e",
    "linkedin.com/company/example",
    "../hi",
  ]) {
    assert.equal(linkedinProfile(value), null);
  }
  const photo =
    "data:image/jpeg;base64," +
    (
      await sharp({
        create: { width: 24, height: 24, channels: 3, background: "#883344" },
      })
        .jpeg()
        .toBuffer()
    ).toString("base64");
  for (const { preferred: template, name } of layouts) {
    const d = { ...draft, template, linkedin: "@robin-lane", photo };
    const html = resumeHTML(d);
    assert.ok(html.includes('href="' + target + '"'), name);
    assert.ok(html.includes('src="' + photo + '"'), name);
    assert.equal(html.match(/<img /g).length, 1, name);
    const doc = unzipSync(new Uint8Array(await resumeWord(d)));
    assert.match(strFromU8(doc["word/document.xml"]), /<w:hyperlink/);
    assert.ok(
      strFromU8(doc["word/_rels/document.xml.rels"]).includes(
        'Target="' + target + '"',
      ),
    );
    assert.ok(
      Object.keys(doc).some(
        (key) => key.startsWith("word/media/") && key.endsWith(".jpg"),
      ),
    );
  }
  assert.equal(
    resumeSnapshot({ website: "linkedin.com/in/robin-lane" }).linkedin,
    target,
  );
});
test("Both file types require the paid order and its owner", async (t) => {
  const base = "http://127.0.0.1:4186";
  const server = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      PORT: "4186",
      BASE_URL: base,
      NODE_ENV: "test",
      DEMO: "true",
      OPENAI_API_KEY: "",
      GOOGLE_CLIENT_ID: "",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(() => server.kill());
  await once(server.stdout, "data");
  const api = (url, cookie = "", data) =>
    fetch(base + "/api/" + url, {
      headers: { "Content-Type": "application/json", cookie },
      method: data ? "POST" : "GET",
      body: data && JSON.stringify(data),
    });
  const demo = async (recruiter) =>
    (await api("demo", "", { recruiter })).headers
      .get("set-cookie")
      .split(";")[0];
  const owner = await demo(false),
    other = await demo(true);
  assert.ok(
    (
      await api("profile", owner, {
        name: draft.name,
        role: draft.role,
        location: draft.location,
        skills: "SQL",
      })
    ).ok,
  );
  const photo =
    "data:image/jpeg;base64," +
    (
      await sharp({
        create: { width: 42, height: 42, channels: 3, background: "#16806e" },
      })
        .jpeg()
        .toBuffer()
    ).toString("base64");
  assert.equal(
    (
      await api("checkout", owner, {
        plan: "pdf",
        draft: { ...draft, linkedin: "https://other.example/robin" },
      })
    ).status,
    400,
  );
  const order = await (
    await api("checkout", owner, {
      draft: { ...draft, photo, linkedin: "james-carter-example" },
      plan: "pdf",
    })
  ).json();
  assert.equal(order.amountUSD, 2);
  const file = "download/" + order.download;
  for (const format of ["pdf", "docx"]) {
    const suffix = "?format=" + format;
    assert.equal((await api(file + suffix)).status, 401);
    assert.equal((await api(file + suffix, other)).status, 403);
    assert.equal((await api("download/missing" + suffix, owner)).status, 403);
    const result = await api(file + suffix, owner);
    assert.equal(result.status, 200);
    assert.match(result.headers.get("cache-control"), /no-store/);
    const data = await result.arrayBuffer();
    if (format === "docx") {
      assert.match(result.headers.get("content-type"), /wordprocessingml/);
      assert.match(xmlOf(data), /ParcelWatch/);
      assert.match(xmlOf(data), /<w:hyperlink/);
      assert.doesNotMatch(xmlOf(data), /Handpick/);
    } else {
      assert.equal(Buffer.from(data).subarray(0, 5).toString(), "%PDF-");
      const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const pdf = getDocument({ data: new Uint8Array(data), verbosity: 0 });
      try {
        const doc = await pdf.promise;
        const first = await doc.getPage(1);
        assert.ok(
          (await first.getAnnotations()).some(
            (a) => a.url === "https://www.linkedin.com/in/james-carter-example",
          ),
        );
        const { OPS } = await import("pdfjs-dist/legacy/build/pdf.mjs");
        assert.ok(
          (await first.getOperatorList()).fnArray.includes(
            OPS.paintImageXObject,
          ),
        );
        let text = "";
        for (let i = 1; i <= doc.numPages; i++)
          text += (await (await doc.getPage(i)).getTextContent()).items
            .map((t) => t.str)
            .join(" ");
        assert.match(text, /ParcelWatch/);
        assert.doesNotMatch(text, /Handpick/);
      } finally {
        await pdf.destroy();
      }
    }
  }
  assert.equal(
    (await api("me", owner).then((r) => r.json())).downloads.length,
    1,
  );
});
