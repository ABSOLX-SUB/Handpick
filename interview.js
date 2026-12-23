import { encodeTexts } from "./local-model.js";
import {
  answerLimit,
  interviewTopics,
  sampleTranscript,
  transcriptLimit,
} from "./interview-samples.js";

// These describe work actions across general and technical roles.
// The model retrieves passages, never scores people.
const prompts = {
  teamwork: [
    "I listened to teammates and helped the team resolve a disagreement.",
    "I worked with colleagues to reach a shared decision.",
    "Two engineering teams disagreed on architecture or technical design, so I aligned stakeholders on a shared solution.",
    "I collaborated with teammates, compared trade-offs together, and reached consensus on the approach.",
  ],
  ownership: [
    "I took responsibility, told the people affected and corrected my error.",
    "I made a change to prevent the same mistake happening again.",
    "I caused a production bug or broken deployment, immediately rolled it back, informed affected users, and added a safeguard.",
    "I owned my mistake, mitigated the incident, and updated tests or processes so it would not happen again.",
  ],
  problem: [
    "I investigated the cause of a recurring problem and tested an explanation.",
    "I compared possible solutions and checked which one worked.",
    "I diagnosed a production bottleneck, outage, or latency issue using logs, metrics, or profiling and verified the fix.",
    "I identified the root cause of a technical failure and implemented a reliable fix.",
  ],
};
const questionCues = {
  teamwork: [
    interviewTopics.teamwork.question,
    "Tell me about a time your engineering team disagreed on an architecture, design, or technical decision.",
  ],
  ownership: [
    interviewTopics.ownership.question,
    "Tell me about a production bug, broken deployment, or mistake you caused and how you fixed it.",
  ],
  problem: [
    interviewTopics.problem.question,
    "Describe a recurring technical outage, performance bottleneck, or root-cause problem you investigated.",
  ],
};
const personalAction =
  /\bI\s+(?:(?:then|personally|also|first|later|quickly|had|immediately|promptly|directly|proactively|independently|carefully|manually|voluntarily|initially)\s+){0,2}(?:[a-z]{2,}ed|ran|met|set|led|told|took|did|built|rebuilt|wrote|rewrote|spoke|held|gave|made|sent|got|brought|found|saw|chose|put|drew|cut|taught|read|heard|kept|went|began|spent|came|broke|grew|won|paid|dealt|sat|caught|drove|split|shut)\b/i;
const outcome =
  /\b(?:as a result|resulted in|led to|meant that|went (?:up|down)|rose|fell|dropped|grew|decreased|increased|rais(?:ed|ing)|lower(?:ed|ing)|improv(?:ed|ing)|reduc(?:ed|ing)|eliminated|saved|resolved|finished|delivered|prevented|completed|cut(?:ting)?|fewer|faster|shorter|no longer|met the deadline|on time|stopped happening|within sla|zero\s+(?:[a-z-]+\s+){0,2}(?:incidents?|outages?|errors?|failures?|downtime|bugs?|defects?|regressions?|complaints?)|no\s+(?:further|more|new)\s+(?:incidents?|outages?|errors?|failures?|bugs?|regressions?|complaints?))\b/i;
const hypothetical =
  /\b(?:would|should|could|might|hope to|aim to|plan to|goal was|wanted to|expected to|if we|if I)\b/i;
const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });

function sentences(answer) {
  return Array.from(segmenter.segment(answer), ({ segment }) =>
    segment.trim(),
  ).filter(Boolean);
}
const similarity = (v, anchor) =>
  v.reduce((sum, x, j) => sum + x * anchor[j], 0);
export async function reviewInterview(topic, answer) {
  const lines = sentences(answer);
  if (lines.length > 24 || lines.some((line) => line.length > 550)) {
    throw Object.assign(
      Error(
        "Review a shorter excerpt with up to 24 sentences and 550 characters per sentence.",
      ),
      { http: 400 },
    );
  }
  return evidence(
    topic,
    lines,
    await encodeTexts([...prompts[topic], ...lines]),
  );
}
function evidence(topic, lines, vectors) {
  const anchorCount = prompts[topic].length;
  const anchors = vectors.slice(0, anchorCount);
  const lineVectors = vectors.slice(anchorCount);
  const ranked = lines
    .map((text, i) => ({
      text,
      relevance: Math.max(
        ...anchors.map((anchor) => similarity(lineVectors[i], anchor)),
      ),
      action: personalAction.test(text) && !hypothetical.test(text),
    }))
    .sort((x, y) => y.relevance - x.relevance);

  // A nearest passage can still be unrelated. Never turn a missing cue into a conclusion.
  // Once another sentence in the same answer clearly establishes the topic (>= 0.25),
  // allow a technical personal-action sentence in that answer at >= 0.18 so jargon
  // doesn't hide concrete candidate contributions.
  const hasTopicContext = ranked.some((row) => row.relevance >= 0.25);
  const passage =
    ranked.find((row) => row.action && row.relevance >= 0.25) ||
    (hasTopicContext &&
      ranked.find((row) => row.action && row.relevance >= 0.18)) ||
    ranked.find((row) => row.relevance >= 0.25);
  const result =
    passage &&
    lines.findLast((text) => outcome.test(text) && !hypothetical.test(text));
  const followUp = !passage
    ? interviewTopics[topic].question
    : !passage.action
      ? "Which part did you personally handle, and what did you do first?"
      : !result
        ? "What changed after you took that step, and how did you check the result?"
        : interviewTopics[topic].probe;
  return {
    quote: passage?.text ?? null,
    personal: Boolean(passage?.action),
    result: result ?? null,
    followUp,
  };
}

const topics = Object.keys(interviewTopics);
const invalid = (message) => {
  throw Object.assign(Error(message), { http: 400 });
};
async function batches(lines) {
  const output = [];
  for (let i = 0; i < lines.length; i += 12)
    output.push(...(await encodeTexts(lines.slice(i, i + 12))));
  return output;
}

// One self-guided interview question and its follow-ups. Keep the quoted
// evidence grounded in the submitted answers, even if the prompt contains examples.
export async function questionReport(item, answers) {
  const lines = answers.flatMap((answer) =>
    sentences(answer).flatMap((line) => line.match(/[\s\S]{1,480}/g) || []),
  );
  if (lines.length > 64)
    invalid("Use a shorter example with up to 64 sentences per question.");
  const [query, ...vectors] = await batches([item.question, ...lines]);
  const turns = [];
  const probes = [
    "Can you give a specific example from your work that relates to this question?",
    "What did you personally do in that situation?",
    "What changed as a result, and how did you check?",
    "Looking back, what would you do differently next time?",
  ];
  let next = item.question,
    count = 0,
    quote = null,
    action = null,
    result = null;
  for (const answer of answers) {
    if (!next) invalid("This answer has too many follow-ups.");
    turns.push({ question: next, answer });
    count += sentences(answer).reduce(
      (n, line) => n + Math.ceil(line.length / 480),
      0,
    );
    const part = lines.slice(0, count);
    const closest = part
      .map((line, i) => ({ line, value: similarity(vectors[i], query) }))
      .sort((x, y) => y.value - x.value)[0];
    quote = closest?.value >= 0.22 ? closest.line : null;
    action =
      part.find((s) => personalAction.test(s) && !hypothetical.test(s)) || null;
    result =
      part.findLast((s) => outcome.test(s) && !hypothetical.test(s)) || null;
    const gap = [quote, action, result].findIndex((x) => !x);
    next =
      probes
        .slice(gap < 0 ? 3 : gap)
        .find((q) => !turns.some((t) => t.question === q)) || null;
  }
  const covered = [quote, action, result].filter(Boolean).length;
  return {
    turns,
    quote,
    action,
    result,
    covered,
    followUp: next,
    next: covered < 3 && turns.length <= item.follow_up_count ? next : null,
  };
}

// Use only labeled recruiter turns for topic detection. Never credit interviewer
// statements as evidence about the candidate, including quoted examples.
export async function reviewMeeting(text) {
  const turns = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const match = line.trim().match(/^(Interviewer|Candidate):\s*(.+)$/i);
    if (!match)
      invalid(
        "Start each line with Interviewer: or Candidate: and include speech after the label.",
      );
    const interviewer = match[1].toLowerCase() === "interviewer";
    if (turns.at(-1)?.interviewer === interviewer)
      turns.at(-1).text += " " + match[2];
    else turns.push({ interviewer, text: match[2] });
  }
  if (!turns.some((t) => t.interviewer) || !turns.some((t) => !t.interviewer))
    invalid("Include at least one turn from each speaker.");
  const questions = turns.filter((t) => t.interviewer);
  const cues = questions.map((t) => t.text.slice(-450));
  if (cues.length > 150)
    invalid("Split this transcript into shorter interviews.");
  const topicCueList = topics.flatMap((topic) =>
    questionCues[topic].map((text) => ({ topic, text })),
  );
  const vectors = await batches([
    ...topicCueList.map((entry) => entry.text),
    ...cues,
  ]);
  const groups = Object.fromEntries(
    topics.map((t) => [t, { question: null, lines: [] }]),
  );
  let current,
    i = 0;
  for (const turn of turns) {
    if (turn.interviewer) {
      const v = vectors[topicCueList.length + i++];
      const matches = topics
        .map((topic) => ({
          topic,
          match: Math.max(
            ...topicCueList
              .map((entry, j) => (entry.topic === topic ? similarity(v, vectors[j]) : -1))
              .filter((score) => score >= 0),
          ),
        }))
        .sort((a, b) => b.match - a.match);
      if (matches[0].match >= 0.42) {
        current = groups[matches[0].topic];
        current.question ??= turn.text.slice(-450);
      } else if (
        !/\b(what (?:changed|happened|did you|was the result)|how did you|tell me more|and then|your (?:part|role)|outcome|result|follow up)\b/i.test(
          turn.text,
        )
      )
        current = null;
    } else if (current) {
      for (const line of sentences(turn.text)) {
        if (line.length > 550)
          invalid(
            "Add punctuation to long answers so each sentence stays under 550 characters.",
          );
        current.lines.push(line);
      }
    }
  }
  if (topics.reduce((sum, t) => sum + groups[t].lines.length, 0) > 450)
    invalid("Review a shorter meeting of up to 450 answer sentences.");
  const results = [];
  for (const topic of topics) {
    const { question, lines } = groups[topic];
    const data = evidence(
      topic,
      lines,
      await batches([...prompts[topic], ...lines]),
    );
    const points =
      Number(!!question) + Number(data.personal) + Number(!!data.result);
    results.push({ topic, question, points, ...data });
  }
  return {
    results,
    covered: results.reduce((sum, row) => sum + row.points, 0),
    total: topics.length * 3,
  };
}

export function installInterviews({ app, auth, pro, check, demo, rateLimit }) {
  const limit = rateLimit({ windowMs: 60000, limit: 20 });
  let active = 0;
  const review =
    (sample, meeting = false) =>
    async (req, res) => {
      const { topic, answer, consent } = req.body || {};
      if (!meeting)
        check(
          typeof topic === "string" && Object.hasOwn(interviewTopics, topic),
          "Select an interview topic.",
        );
      if (!sample) {
        check(consent === true, "Confirm permission to review this answer.");
        check(
          typeof answer === "string" &&
            answer.trim().length >= 20 &&
            answer.length <= (meeting ? transcriptLimit : answerLimit) &&
            /[a-z]{2}/i.test(answer),
          meeting
            ? "Use an English transcript between 20 and 48,000 characters."
            : "Enter an English answer between 20 and 2,400 characters.",
        );
        check(
          !/@\S+\.\S+|https?:\/\/|(?:\d[ ()+.-]*){9}/i.test(answer),
          "Remove contact details and links before reviewing this excerpt.",
        );
      }
      check(
        active < 3,
        "Interview review is busy. Please try again shortly.",
        429,
      );
      active++;
      try {
        if (meeting)
          res.json(
            await reviewMeeting(sample ? sampleTranscript : answer.trim()),
          );
        else
          res.json(
            await reviewInterview(
              topic,
              sample ? interviewTopics[topic].answer : answer.trim(),
            ),
          );
      } finally {
        active--;
      }
    };
  // Public requests can only select one of our fixed fictional answers.
  app.post("/api/interview-example", limit, review(true));
  app.post("/api/meeting-example", limit, review(true, true));
  app.post(
    "/api/meeting-feedback",
    ...(demo ? [] : [auth, pro]),
    limit,
    review(false, true),
  );
  app.post(
    "/api/interview-feedback",
    ...(demo ? [] : [auth, pro]),
    limit,
    review(false),
  );
}
