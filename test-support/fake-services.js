// Preloaded by production.test.js. Replaces paid services inside the server process.
import { registerHooks } from "node:module";
const fakes = {
  stripe: `
    const subs = new Map(), sessions = new Map();
    let down = false, n = 0;
    const up = () => { if (down) throw Object.assign(Error("down"), { code: "api_connection_error" }); };
    export default class Stripe {
      subscriptions = {
        retrieve: async (id) => { up(); return subs.get(id); },
        cancel: async (id) => { up(); console.log("canceled", id); },
      };
      checkout = { sessions: {
        create: async (o) => { up(); const s = { ...o, id: "cs_" + ++n, status: "open", url: "https://pay.example/" + n }; sessions.set(s.id, s); return s; },
        retrieve: async (id) => { up(); return sessions.get(id); },
        expire: async (id) => { up(); sessions.get(id).status = "expired"; console.log("expired", id); },
      } };
      webhooks = { constructEvent: (body, signature) => {
        if (signature !== "valid") throw Error("signature");
        const e = JSON.parse(body);
        if (e.down !== undefined) down = e.down;
        if (e.sub) subs.set(e.sub.id, { ...e.sub, items: { data: [{ current_period_end: e.sub.end }] } });
        if (e.complete) { const s = sessions.get(e.complete); Object.assign(s, { status: "complete", payment_status: "paid", subscription: e.sub.id, customer: "cus_1" }); e.data = { object: s }; }
        return e;
      } };
    }`,
  "google-auth-library": `
    import { createHash } from "node:crypto";
    const pending = new Map();
    export class OAuth2Client {
      constructor(clientId, clientSecret, redirectUri) {
        this.clientId = clientId;
        this.redirectUri = redirectUri;
      }
      generateAuthUrl({ state, nonce, code_challenge }) {
        pending.set(state, { nonce, challenge: code_challenge });
        // With a name to sign in as, Google approves at once and sends the browser back.
        if (process.env.FAKE_GOOGLE)
          return this.redirectUri + "?code=" + process.env.FAKE_GOOGLE + "&state=" + state;
        return "https://google.example/?state=" + state;
      }
      async getToken(input) {
        const code = typeof input === "string" ? input : input?.code;
        const verifier = typeof input === "string" ? null : input?.codeVerifier;
        let matched = null;
        if (verifier) {
          const digest = createHash("sha256").update(verifier).digest("base64url");
          for (const [k, v] of pending) {
            if (v.challenge === digest) {
              matched = v;
              pending.delete(k);
              break;
            }
          }
          if (!matched) throw Error("invalid_grant");
        }
        return {
          tokens: {
            id_token: JSON.stringify({
              code,
              nonce: matched?.nonce,
              aud: this.clientId,
            }),
          },
        };
      }
      async verifyIdToken({ idToken, audience }) {
        const parsed = JSON.parse(idToken);
        return {
          getPayload: () => ({
            iss: "https://accounts.google.com",
            aud: audience || parsed.aud,
            sub: parsed.code,
            nonce: parsed.nonce,
            name: parsed.code,
            email: parsed.code + "@example.com",
            email_verified: true,
          }),
        };
      }
    }`,
};
registerHooks({
  resolve: (name, context, next) =>
    Object.hasOwn(fakes, name)
      ? { url: "fake:" + name, shortCircuit: true }
      : next(name, context),
  load: (url, context, next) =>
    url.startsWith("fake:")
      ? { format: "module", source: fakes[url.slice(5)], shortCircuit: true }
      : next(url, context),
});
// A message moves the server's clock forward by that many milliseconds.
const now = Date.now;
let ahead = 0;
Date.now = () => now() + ahead;
process.on("message", (ms) => {
  ahead += ms;
  process.send(ahead);
});
const real = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  if (!String(url).startsWith("https://api.openai.com/"))
    return real(url, options);
  const { input } = JSON.parse(options.body);
  console.log("ai-read", JSON.stringify(input));
  const content = {
    skills: [
      { id: 1, level: "used", evidence: "EKS", quote: "Ran services on EKS" },
    ],
    jobs: [],
  };
  return Response.json({
    status: "completed",
    output: [{ type: "message", content: [{ text: JSON.stringify(content) }] }],
  });
};
