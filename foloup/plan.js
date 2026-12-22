// FoloUp's Question model, also used for JSON import and export.
export const interviewers = {
  ava: {
    name: "Ava",
    style: "Conversational",
    opening: "Take your time. I’d love to hear about a specific example.",
    rate: 0.98,
  },
  ellis: {
    name: "Ellis",
    style: "Direct",
    opening: "Please focus on the decisions you made and their results.",
    rate: 1.08,
  },
};
export const maxQuestions = 8;
export function questionsFrom(input) {
  const list = Array.isArray(input) ? input : input?.questions;
  if (!Array.isArray(list) || !list.length || list.length > maxQuestions)
    throw Error("Choose a plan with 1 to 8 questions.");
  return list.map((q, i) => {
    const count = q?.follow_up_count ?? 1;
    if (
      typeof q?.question !== "string" ||
      q.question.trim().length < 8 ||
      q.question.length > 400 ||
      !Number.isInteger(count) ||
      count < 0 ||
      count > 3
    )
      throw Error("Use 8–400 characters per question and 0–3 follow-ups.");
    return {
      id: String(i + 1),
      question: q.question.trim(),
      follow_up_count: count,
    };
  });
}
