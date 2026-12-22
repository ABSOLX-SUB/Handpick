// Shared only by the Talent interface and the server's fixed public examples.
export const interviewTopics = {
  teamwork: {
    label: "Teamwork",
    question:
      "Tell me about a time your team disagreed. How did you reach a decision?",
    answer:
      "Design and engineering disagreed about adding a step to checkout. I brought both teams together and asked each to explain their concerns. We agreed to test both designs with customers. In the test, completion rose from 72% to 86% with the shorter flow.",
    probe: "Which suggestion from a teammate changed your approach, and why?",
  },
  ownership: {
    label: "Ownership",
    question: "Tell me about a mistake you made at work. What did you do next?",
    answer:
      "I sent an outdated delivery schedule to our client. I called the client to explain my mistake and sent a corrected schedule. I added a second check before our next update.",
    probe:
      "How did you check whether your new approach prevented the same issue?",
  },
  problem: {
    label: "Problem solving",
    question:
      "Describe a recurring problem you investigated. How did you find the cause?",
    answer:
      "Customers were receiving duplicate invoices. Our team traced the issue to a retry after a payment timeout. We ran a test with a delayed response and changed the retry logic. Duplicate invoices dropped to zero the following month.",
    probe: "What other cause did you consider, and how did you rule it out?",
  },
};

export const answerLimit = 2400;
export const transcriptLimit = 48000;
export const sampleTranscript = Object.values(interviewTopics)
  .map(
    ({ question, answer }) =>
      "Interviewer: " + question + "\nCandidate: " + answer,
  )
  .join("\n\n");
