import test from "node:test";
import assert from "node:assert/strict";
import {
  reviewMeeting,
  reviewInterview,
  installInterviews,
} from "./interview.js";
import { installSpeech } from "./speech.js";
import { interviewTopics, sampleTranscript } from "./interview-samples.js";

test("Interview evidence is extractive, scoped to a topic, and never completes a missing answer", async () => {
  const data = await reviewMeeting(sampleTranscript);
  assert.equal(data.covered, 7);
  assert.equal(data.total, 9);
  assert.deepEqual(
    data.results.map((row) => row.points),
    [3, 2, 2],
  );
  for (const row of data.results) {
    const answer = interviewTopics[row.topic].answer;
    assert.ok(answer.includes(row.quote));
    assert.ok(!row.result || answer.includes(row.result));
  }
  assert.equal(data.results[1].result, null);
  assert.equal(data.results[2].personal, false);
  assert.match(data.results[2].followUp, /personally/);
  const unrelated = await reviewInterview(
    "teamwork",
    "I really enjoy running long distances every morning.",
  );
  assert.equal(unrelated.quote, null);
  assert.equal(unrelated.result, null);
  const hypothetical = await reviewInterview(
    "ownership",
    "I would have called the client and resolved the mistake.",
  );
  assert.equal(hypothetical.personal, false);
  assert.equal(hypothetical.result, null);
});
test("A meeting cannot earn action or outcome marks from interviewer speech", async () => {
  const report = await reviewMeeting(
    "Interviewer: " +
      interviewTopics.teamwork.question +
      " I brought both teams together and resolved the disagreement.\nCandidate: I do not have an example.",
  );
  assert.ok(report.covered <= 1);
  assert.ok(report.results.every((r) => !r.personal && !r.result));
  await assert.rejects(reviewMeeting("Unknown: example"), /Start each/);
  await assert.rejects(
    reviewMeeting("Candidate: Only one side."),
    /each speaker/,
  );
});
test("Live interview and audio routes use account and recruiter gates, and require consent", async () => {
  const routes = new Map();
  const services = {
    demo: false,
    app: { post: (key, ...chain) => routes.set(key, chain) },
    auth: () => {},
    pro: () => {},
    rateLimit: () => () => {},
    check: (x, msg) => {
      if (!x) throw Error(msg);
    },
  };
  installInterviews(services);
  installSpeech(services);
  for (const path of [
    "meeting-feedback",
    "interview-feedback",
    "interview-audio",
  ]) {
    const chain = routes.get("/api/" + path);
    assert.deepEqual(chain.slice(0, 2), [services.auth, services.pro]);
    await assert.rejects(
      chain.at(-1)({ body: { topic: "ownership", answer: "test" } }),
      /permission|unavailable/,
    );
  }
  const feedback = routes.get("/api/interview-feedback").at(-1);
  await assert.rejects(
    feedback({
      body: {
        topic: "ownership",
        answer: "Please reach me at person@example.com",
        consent: true,
      },
    }),
    /contact details/,
  );
  const meeting = routes.get("/api/meeting-feedback").at(-1);
  await assert.rejects(
    meeting({ body: { answer: "a".repeat(48001), consent: true } }),
    /48,000/,
  );
  const publicExample = routes.get("/api/interview-example").at(-1);
  let sample;
  await publicExample(
    {
      body: {
        topic: "teamwork",
        answer: "Override this example with other text",
      },
    },
    { json: (v) => (sample = v) },
  );
  assert.ok(interviewTopics.teamwork.answer.includes(sample.quote));
});
