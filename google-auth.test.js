import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import express from "express";
import cookies from "cookie-parser";
import {
  googleAuthConfig,
  installGoogleAuth,
  normalizeReturn,
  safeEqual,
  sanitizeName,
} from "./google-auth.js";
import { configProblems } from "./config.js";

const sha256Hex = (s) => createHash("sha256").update(s).digest("hex");
const sha256B64Url = (s) => createHash("sha256").update(s).digest("base64url");

function createTestHarness(t, overrides = {}) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const one = (sql, ...args) => db.prepare(sql).get(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const check = (cond, msg, http = 400) => {
    if (!cond) throw Object.assign(Error(msg), { http });
  };

  const clientId =
    overrides.clientId ?? "1234567890-abc.apps.googleusercontent.com";
  const clientSecret =
    overrides.clientSecret ?? "test-oauth-client-secret-value";
  const base = overrides.base ?? "https://talent.youhandpick.com";
  const logins = [];
  const issued = new Map();
  let lastAuthParams = null;

  const defaultCreateClient = () => ({
    generateAuthUrl(params) {
      lastAuthParams = params;
      issued.set(params.state, {
        nonce: params.nonce,
        challenge: params.code_challenge,
      });
      const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      for (const [k, v] of Object.entries(params)) {
        u.searchParams.set(k, Array.isArray(v) ? v.join(" ") : String(v));
      }
      u.searchParams.set("client_id", clientId);
      u.searchParams.set("redirect_uri", base + "/api/callback");
      return u.href;
    },
    async getToken({ code, codeVerifier }) {
      if (overrides.onGetToken) return overrides.onGetToken({ code, codeVerifier });
      const challenge = sha256B64Url(codeVerifier);
      let record = null;
      for (const [state, entry] of issued) {
        if (entry.challenge === challenge) {
          record = entry;
          issued.delete(state);
          break;
        }
      }
      if (!record) throw Object.assign(Error("invalid_grant"), { code: "invalid_grant" });
      return {
        tokens: {
          id_token: JSON.stringify({
            iss: overrides.iss ?? "https://accounts.google.com",
            aud: overrides.aud ?? clientId,
            sub: code,
            nonce: overrides.nonce ?? record.nonce,
            name: overrides.name ?? "Nila Perera\r\nAdmin",
            email: overrides.email ?? "Nila.Perera@Example.com",
            email_verified: overrides.emailVerified ?? true,
          }),
        },
      };
    },
    async verifyIdToken({ idToken, audience }) {
      if (overrides.onVerifyIdToken)
        return overrides.onVerifyIdToken({ idToken, audience });
      const payload = JSON.parse(idToken);
      if (payload.aud !== audience) throw Error("Wrong recipient");
      return { getPayload: () => payload };
    },
  });

  const app = express();
  app.use(cookies());
  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    secure: base.startsWith("https:"),
    path: "/",
  };
  let calls = 0;
  const maxCalls = overrides.rateLimitMax ?? 100;
  const rateLimit = () => (req, res, next) => {
    if (++calls > maxCalls)
      return res.status(429).json({ error: "Too many requests." });
    next();
  };
  installGoogleAuth({
    app,
    db,
    one,
    run,
    check,
    rateLimit,
    base,
    env: {
      NODE_ENV: "test",
      GOOGLE_CLIENT_ID: clientId,
      GOOGLE_CLIENT_SECRET: clientSecret,
      ...overrides.env,
    },
    login(req, res, id, name, email) {
      logins.push({
        previousCookie: req.cookies?.hp || null,
        id,
        name,
        email,
      });
      res.cookie("hp", "new-session-token", cookieOptions);
    },
    cookieOptions,
    createClient: overrides.createClient || defaultCreateClient,
  });
  app.use((err, req, res, next) =>
    res.status(err.http || 500).json({ error: err.message }),
  );
  return {
    db,
    app,
    logins,
    getLastAuthParams: () => lastAuthParams,
  };
}

async function startApp(t, app) {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  return "http://127.0.0.1:" + server.address().port;
}

function parseCookies(response) {
  const map = new Map();
  for (const header of response.headers.getSetCookie()) {
    const [pair, ...attrs] = header.split(";").map((s) => s.trim());
    const idx = pair.indexOf("=");
    map.set(pair.slice(0, idx), { value: pair.slice(idx + 1), raw: header, attrs });
  }
  return map;
}

test("Google OAuth enforces PKCE S256, OIDC nonce, secure cookies, and single-use state for talent.youhandpick.com", async (t) => {
  const harness = createTestHarness(t);
  const url = await startApp(t, harness.app);

  // 1. Initiate sign-in from Handpick Talent
  const init = await fetch(url + "/api/google?from=talent", {
    redirect: "manual",
  });
  assert.equal(init.status, 302);
  assert.match(init.headers.get("cache-control"), /no-store/);
  const initCookies = parseCookies(init);
  const oauthCookie = initCookies.get("oauth");
  assert.ok(oauthCookie);
  assert.match(oauthCookie.value, /^[a-f0-9]{64}$/);
  assert.match(oauthCookie.raw, /HttpOnly/i);
  assert.match(oauthCookie.raw, /SameSite=Lax/i);
  assert.match(oauthCookie.raw, /Secure/i);
  assert.match(oauthCookie.raw, /Path=\/api\/callback/i);

  const authLocation = new URL(init.headers.get("location"));
  assert.equal(
    authLocation.searchParams.get("redirect_uri"),
    "https://talent.youhandpick.com/api/callback",
  );
  assert.equal(authLocation.searchParams.get("code_challenge_method"), "S256");
  assert.equal(authLocation.searchParams.get("access_type"), "online");
  assert.equal(authLocation.searchParams.get("include_granted_scopes"), "false");
  assert.equal(authLocation.searchParams.get("prompt"), "select_account");
  assert.equal(authLocation.searchParams.get("state"), oauthCookie.value);
  assert.ok(authLocation.searchParams.get("nonce").length >= 32);
  assert.ok(authLocation.searchParams.get("code_challenge").length >= 32);

  // Raw state must NOT be stored unhashed in SQLite
  const row = harness.db
    .prepare("SELECT * FROM oauth_states WHERE state_hash=?")
    .get(sha256Hex(oauthCookie.value));
  assert.ok(row);
  assert.equal(row.return_to, "/talent/");
  assert.equal(
    sha256B64Url(row.verifier),
    authLocation.searchParams.get("code_challenge"),
  );

  // 2. Complete callback with existing hp cookie (verifies session rotation signal)
  const cb = await fetch(
    url + "/api/callback?code=sub-101&state=" + oauthCookie.value,
    {
      redirect: "manual",
      headers: {
        cookie: "oauth=" + oauthCookie.value + "; hp=old-session-id",
      },
    },
  );
  assert.equal(cb.status, 302);
  assert.equal(cb.headers.get("location"), "/talent/?signed=1");
  assert.equal(cb.headers.get("referrer-policy"), "no-referrer");
  assert.match(cb.headers.get("cache-control"), /no-store/);
  const cbCookies = parseCookies(cb);
  assert.equal(cbCookies.get("oauth")?.value, "");
  assert.equal(cbCookies.get("hp")?.value, "new-session-token");

  assert.equal(harness.logins.length, 1);
  assert.equal(harness.logins[0].previousCookie, "old-session-id");
  assert.equal(harness.logins[0].id, "g" + sha256Hex("sub-101"));
  assert.equal(harness.logins[0].name, "Nila Perera Admin");
  assert.equal(harness.logins[0].email, "nila.perera@example.com");

  // 3. Replaying the exact same state & code MUST fail (single-use atomic consumption)
  const replay = await fetch(
    url + "/api/callback?code=sub-101&state=" + oauthCookie.value,
    {
      redirect: "manual",
      headers: { cookie: "oauth=" + oauthCookie.value },
    },
  );
  assert.equal(replay.status, 302);
  assert.equal(replay.headers.get("location"), "/?error=login");
  assert.equal(harness.logins.length, 1);
});

test("Google OAuth blocks CSRF, expired states, open redirects, unverified emails, nonce tampering, and handles cancel", async (t) => {
  // Open redirect attempt must never leave "/"
  assert.equal(normalizeReturn("https://evil.example"), "/");
  assert.equal(normalizeReturn("//evil.example/talent"), "/");
  assert.equal(normalizeReturn("talent"), "/talent/");
  assert.equal(sanitizeName("  Jane\n\tDoe  ", "jane@example.com"), "Jane Doe");
  assert.equal(sanitizeName("   ", "jane@example.com"), "jane@example.com");
  assert.equal(safeEqual("abc", "abc"), true);
  assert.equal(safeEqual("abc", "abcd"), false);

  // User clicks Cancel on Google consent screen from Talent
  const cancelHarness = createTestHarness(t);
  const cancelUrl = await startApp(t, cancelHarness.app);
  const s1 = await fetch(cancelUrl + "/api/google?from=talent", { redirect: "manual" });
  const state1 = parseCookies(s1).get("oauth").value;
  const canceled = await fetch(
    cancelUrl + "/api/callback?error=access_denied&state=" + state1,
    { redirect: "manual", headers: { cookie: "oauth=" + state1 } },
  );
  assert.equal(canceled.headers.get("location"), "/talent/?error=canceled#signin");

  // Mismatched cookie vs query state (CSRF)
  const s2 = await fetch(cancelUrl + "/api/google", { redirect: "manual" });
  const state2 = parseCookies(s2).get("oauth").value;
  const csrf = await fetch(
    cancelUrl + "/api/callback?code=abc&state=" + state2,
    { redirect: "manual", headers: { cookie: "oauth=" + "0".repeat(64) } },
  );
  assert.equal(csrf.headers.get("location"), "/?error=login");

  // Expired state row rejected
  cancelHarness.db
    .prepare("UPDATE oauth_states SET expires=? WHERE state_hash=?")
    .run(Date.now() - 1000, sha256Hex(state2));
  const expired = await fetch(
    cancelUrl + "/api/callback?code=abc&state=" + state2,
    { redirect: "manual", headers: { cookie: "oauth=" + state2 } },
  );
  assert.equal(expired.headers.get("location"), "/?error=login");

  // Unverified email rejected with specific error code
  const unverifiedHarness = createTestHarness(t, { emailVerified: false });
  const unverifiedUrl = await startApp(t, unverifiedHarness.app);
  const s3 = await fetch(unverifiedUrl + "/api/google", { redirect: "manual" });
  const state3 = parseCookies(s3).get("oauth").value;
  const unverified = await fetch(
    unverifiedUrl + "/api/callback?code=sub-u&state=" + state3,
    { redirect: "manual", headers: { cookie: "oauth=" + state3 } },
  );
  assert.equal(unverified.headers.get("location"), "/?error=unverified");
  assert.equal(unverifiedHarness.logins.length, 0);

  // Tampered OIDC nonce rejected
  const nonceHarness = createTestHarness(t, { nonce: "wrong-nonce" });
  const nonceUrl = await startApp(t, nonceHarness.app);
  const s4 = await fetch(nonceUrl + "/api/google", { redirect: "manual" });
  const state4 = parseCookies(s4).get("oauth").value;
  const badNonce = await fetch(
    nonceUrl + "/api/callback?code=sub-n&state=" + state4,
    { redirect: "manual", headers: { cookie: "oauth=" + state4 } },
  );
  assert.equal(badNonce.headers.get("location"), "/?error=login");
  assert.equal(nonceHarness.logins.length, 0);

  // Invalid OIDC issuer rejected
  const issHarness = createTestHarness(t, { iss: "https://evil-idp.example" });
  const issUrl = await startApp(t, issHarness.app);
  const s5 = await fetch(issUrl + "/api/google", { redirect: "manual" });
  const state5 = parseCookies(s5).get("oauth").value;
  const badIss = await fetch(
    issUrl + "/api/callback?code=sub-i&state=" + state5,
    { redirect: "manual", headers: { cookie: "oauth=" + state5 } },
  );
  assert.equal(badIss.headers.get("location"), "/?error=login");
  assert.equal(issHarness.logins.length, 0);

  // Unconfigured credentials fail closed with 503
  const emptyHarness = createTestHarness(t, { clientId: "", clientSecret: "" });
  const emptyUrl = await startApp(t, emptyHarness.app);
  const unconfigured = await fetch(emptyUrl + "/api/google", { redirect: "manual" });
  assert.equal(unconfigured.status, 503);

  // Rate limiting protects auth routes
  const limitedHarness = createTestHarness(t, { rateLimitMax: 2 });
  const limitedUrl = await startApp(t, limitedHarness.app);
  assert.equal((await fetch(limitedUrl + "/api/google", { redirect: "manual" })).status, 302);
  assert.equal((await fetch(limitedUrl + "/api/google", { redirect: "manual" })).status, 302);
  assert.equal((await fetch(limitedUrl + "/api/google", { redirect: "manual" })).status, 429);
});

test("Domain and credential checks validate https://talent.youhandpick.com and reject http or placeholders in production", () => {
  const prodEnv = {
    DEMO: "false",
    DOMAIN: "talent.youhandpick.com",
    BASE_URL: "https://talent.youhandpick.com",
    TRUST_PROXY: "1",
    GOOGLE_CLIENT_ID: "123456-abc.apps.googleusercontent.com",
    GOOGLE_CLIENT_SECRET: "test-prod-oauth-client-secret",
  };
  assert.deepEqual(configProblems(prodEnv).errors, []);
  const cfg = googleAuthConfig(prodEnv, prodEnv.BASE_URL);
  assert.equal(cfg.configured, true);
  assert.equal(cfg.origin, "https://talent.youhandpick.com");
  assert.equal(cfg.redirectUri, "https://talent.youhandpick.com/api/callback");

  // Non-HTTPS public domain must be rejected in production
  assert.equal(
    configProblems({ ...prodEnv, BASE_URL: "http://talent.youhandpick.com" })
      .errors.length,
    1,
  );
  // Placeholder credentials must be rejected in production
  assert.equal(
    configProblems({
      ...prodEnv,
      GOOGLE_CLIENT_ID: "your-google-client-id",
    }).errors.length,
    1,
  );
  assert.equal(
    googleAuthConfig(
      { GOOGLE_CLIENT_ID: "your-client-id", GOOGLE_CLIENT_SECRET: "secret" },
      "https://talent.youhandpick.com",
    ).configured,
    false,
  );
});
