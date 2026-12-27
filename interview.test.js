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

test("Technical engineering STAR answers match accurately without weakening unrelated or hypothetical guards", async () => {
  const techTeamwork = await reviewInterview(
    "teamwork",
    "Backend and frontend teams disagreed on whether to use GraphQL or REST on Node.js. I built a small benchmark with both engineers and compared payload sizes and caching. We agreed on a focused REST endpoint with sparse fields, cutting p95 checkout latency by 38%.",
  );
  assert.equal(techTeamwork.personal, true);
  assert.match(techTeamwork.quote, /I built a small benchmark/);
  assert.match(techTeamwork.result, /38%/);

  const techOwnership = await reviewInterview(
    "ownership",
    "I deployed a database migration that locked the orders table during peak traffic. I immediately rolled back the release, notified affected merchants and support, and added a lock-timeout lint check in CI. We have had zero migration incidents in the past nine months.",
  );
  assert.equal(techOwnership.personal, true);
  assert.match(techOwnership.quote, /immediately rolled back/);
  assert.match(techOwnership.result, /zero migration incidents/);

  const techProblem = await reviewInterview(
    "problem",
    "Our Kubernetes pods kept crashing with OOM errors every midnight. I profiled memory snapshots, traced an unbounded cache in the Node.js worker, and replaced it with an LRU cache. Memory usage dropped by 65% and restarts stopped happening.",
  );
  assert.equal(techProblem.personal, true);
  assert.match(techProblem.quote, /profiled memory snapshots/);
  assert.match(techProblem.result, /dropped by 65%/);

  // Technical engineering meeting transcript with technical interviewer phrasing
  const techMeeting = await reviewMeeting([
    "Interviewer: Tell me about a time your engineering team disagreed on an architecture choice.",
    "Candidate: Backend and frontend teams disagreed on GraphQL versus REST on Node.js. I built a benchmark with both leads and shared payload numbers. We agreed on REST with sparse fields, cutting p95 checkout latency by 38%.",
    "Interviewer: Tell me about a production bug or broken deployment you caused and how you handled it.",
    "Candidate: I deployed a database migration that locked the orders table during peak traffic. I immediately rolled back the release, notified affected merchants, and added a lock-timeout check in CI. We have had zero migration incidents in the past nine months.",
    "Interviewer: Describe a recurring performance bottleneck or outage you debugged.",
    "Candidate: Our Kubernetes pods crashed with OOM errors every midnight. I profiled memory snapshots and replaced an unbounded cache with an LRU cache. Memory usage dropped by 65% and restarts stopped happening.",
  ].join("\n"));
  assert.equal(techMeeting.covered, 9);
  assert.deepEqual(
    techMeeting.results.map((r) => r.points),
    [3, 3, 3],
  );

  // Negative controls: technical jargon unrelated to work & interviewer-only technical trap
  const unrelatedTech = await reviewInterview(
    "ownership",
    "I built a personal gaming PC with an RTX GPU and 64GB RAM to play racing games at 4K.",
  );
  assert.equal(unrelatedTech.quote, null);
  assert.equal(unrelatedTech.personal, false);
  assert.equal(unrelatedTech.result, null);

  const techTrapMeeting = await reviewMeeting([
    "Interviewer: Tell me about a production bug or broken deployment you caused. I immediately rolled back a broken database migration and cut errors to zero incidents.",
    "Candidate: Yes, I agree that rolling back fast is important.",
  ].join("\n"));
  assert.ok(techTrapMeeting.covered <= 1);
  assert.ok(techTrapMeeting.results.every((r) => !r.personal && !r.result));
});
