// One entry point for hosted AI. Callers supply a strict schema and validate the facts.
export const defaultModel = "gpt-6-luna";
const unavailable = () =>
  Object.assign(Error("The AI service is unavailable. Try again later."), {
    http: 503,
  });
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

export async function askAI({
  env,
  name,
  instructions,
  input,
  properties,
  maxTokens,
  effort = "none",
  deadline = Infinity,
  request = fetch,
}) {
  const body = JSON.stringify({
    model: env.OPENAI_MODEL || defaultModel,
    store: false,
    reasoning: { effort },
    instructions,
    input,
    text: {
      format: {
        type: "json_schema",
        name,
        strict: true,
        schema: strictObject(properties),
      },
    },
    max_output_tokens: maxTokens,
  });
  let reason;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await pause(800);
    const left = Math.min(30000, deadline - Date.now());
    if (left <= 0) break;
    try {
      const r = await request("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env.OPENAI_API_KEY,
          "Content-Type": "application/json",
        },
        body,
        signal: AbortSignal.timeout(left),
      });
      const data = await r.json();
      if (r.ok && data.status === "completed")
        return JSON.parse(
          data.output.find((m) => m.type === "message").content[0].text,
        );
      reason = r.ok ? data.status : r.status + " " + data.error?.code;
      const temporary = r.status === 429 || r.status >= 500;
      if (!temporary || data.error?.code === "insufficient_quota") break;
    } catch (e) {
      reason = e.name;
    }
  }
  // Never log prompts or replies. They can contain CV text.
  console.error("AI request failed", name, reason);
  throw unavailable();
}

export function strictObject(properties) {
  return {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  };
}
