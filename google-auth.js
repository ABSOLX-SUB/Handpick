import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { OAuth2Client } from "google-auth-library";
import { address } from "./mail.js";
import { configProblems } from "./config.js";

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 10_000;
const VALID_ISSUERS = new Set([
  "https://accounts.google.com",
  "accounts.google.com",
]);
const PLACEHOLDER_RE =
  /^(?:your[_-]|replace[_-]|changeme|example|placeholder|<.+>)/i;

const hash = (value) => createHash("sha256").update(value).digest("hex");
const base64urlSha256 = (value) =>
  createHash("sha256").update(value).digest("base64url");
const randomHex = (bytes = 32) => randomBytes(bytes).toString("hex");
const randomBase64Url = (bytes = 32) =>
  randomBytes(bytes).toString("base64url");

export function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b) return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function isUsableCredential(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed) || PLACEHOLDER_RE.test(trimmed))
    return false;
  return true;
}

export function googleAuthConfig(env, base) {
  const clientId = String(env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = String(env.GOOGLE_CLIENT_SECRET || "").trim();
  const configured =
    isUsableCredential(clientId) && isUsableCredential(clientSecret);
  const origin = new URL(base).origin;
  // Recruiter tools and the sign-in return live on the Talent address if it has one.
  const tools = env.TALENT_URL || origin;
  return {
    configured,
    clientId,
    clientSecret,
    origin,
    redirectUri: tools + "/api/callback",
    companionRedirects: {
      gmail: tools + "/api/mail/callback/gmail",
      calendar: tools + "/api/calendar/callback/google",
      drive: tools + "/api/cv/drive-return",
    },
  };
}

// Strict allow-list prevents open redirects on post-login return.
export function normalizeReturn(from) {
  if (from === "admin") return "/admin/";
  return from === "talent" ? "/talent/" : "/";
}

export function sanitizeName(name, email) {
  const cleaned = String(name || "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  if (cleaned) return cleaned;
  const fallback = String(email || "").trim().slice(0, 120);
  return fallback || "Handpick user";
}

function redirectError(target, code) {
  const base = normalizeReturn(
    target === "/admin/" ? "admin" : target === "/talent/" ? "talent" : "",
  );
  if (base === "/admin/")
    return "/admin/?error=" + encodeURIComponent(code);
  return base === "/talent/"
    ? "/talent/?error=" + encodeURIComponent(code) + "#signin"
    : "/?error=" + encodeURIComponent(code);
}

function redirectSigned(target) {
  const base = normalizeReturn(
    target === "/admin/" ? "admin" : target === "/talent/" ? "talent" : "",
  );
  return base + "?signed=1";
}

export function installGoogleAuth({
  app,
  db,
  one,
  run,
  check,
  rateLimit,
  base,
  env,
  login,
  cookieOptions,
  createClient,
}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS oauth_states (
      state_hash TEXT PRIMARY KEY,
      verifier TEXT NOT NULL,
      nonce TEXT NOT NULL,
      return_to TEXT NOT NULL,
      expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS oauth_states_expires ON oauth_states(expires);
  `);

  const config = googleAuthConfig(env, base);
  const site = (path) =>
    !env.TALENT_URL
      ? path
      : path.startsWith("/admin/")
        ? env.TALENT_URL + path
        : path.startsWith("/talent/")
          ? env.TALENT_URL + path.slice(7)
          : config.origin + path;
  const makeClient =
    createClient ||
    (() =>
      new OAuth2Client(
        config.clientId,
        config.clientSecret,
        config.redirectUri,
      ));
  const oauthCookieOptions = {
    ...cookieOptions,
    path: "/api/callback",
  };
  const authLimit = rateLimit({ windowMs: 60000, limit: 30 });
  const quiet = env.NODE_ENV === "test";

  function logFailure(reason) {
    if (!quiet) console.warn("Google sign-in failed:", reason);
  }

  function consumeState(state) {
    const now = Date.now();
    const stateHash = hash(state);
    db.exec("BEGIN IMMEDIATE");
    try {
      run("DELETE FROM oauth_states WHERE expires<=?", now);
      const row = one(
        "SELECT verifier, nonce, return_to, expires FROM oauth_states WHERE state_hash=?",
        stateHash,
      );
      run("DELETE FROM oauth_states WHERE state_hash=?", stateHash);
      db.exec("COMMIT");
      return row && row.expires > now ? row : null;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  app.get("/api/google", authLimit, (req, res) => {
    res.set({
      "Cache-Control": "private, no-store",
      Pragma: "no-cache",
    });
    check(config.configured, "Google sign-in is awaiting configuration.", 503);

    const now = Date.now();
    const state = randomHex(32);
    const verifier = randomBase64Url(32);
    const challenge = base64urlSha256(verifier);
    const nonce = randomBase64Url(32);
    let from = typeof req.query.from === "string" ? req.query.from : "";
    if (!from && typeof req.headers.referer === "string") {
      try {
        const ref = new URL(req.headers.referer);
        if (ref.pathname.startsWith("/admin")) from = "admin";
        else if (
          ref.origin === env.TALENT_URL ||
          (ref.origin === config.origin && ref.pathname.startsWith("/talent"))
        )
          from = "talent";
      } catch {}
    }
    const returnTo = normalizeReturn(from);

    db.exec("BEGIN IMMEDIATE");
    try {
      run("DELETE FROM oauth_states WHERE expires<=?", now);
      const count = one("SELECT count(*) AS n FROM oauth_states").n;
      if (count >= MAX_PENDING_STATES) {
        run(
          "DELETE FROM oauth_states WHERE state_hash IN (SELECT state_hash FROM oauth_states ORDER BY expires ASC LIMIT ?)",
          count - MAX_PENDING_STATES + 1,
        );
      }
      run(
        "INSERT INTO oauth_states(state_hash, verifier, nonce, return_to, expires) VALUES(?,?,?,?,?)",
        hash(state),
        verifier,
        nonce,
        returnTo,
        now + STATE_TTL_MS,
      );
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    res.cookie("oauth", state, {
      ...oauthCookieOptions,
      maxAge: STATE_TTL_MS,
    });
    const authUrl = makeClient().generateAuthUrl({
      access_type: "online",
      scope: ["openid", "email", "profile"],
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: "S256",
      prompt: "select_account",
      include_granted_scopes: false,
    });
    res.redirect(authUrl);
  });

  app.get("/api/callback", authLimit, async (req, res) => {
    res.set({
      "Cache-Control": "private, no-store",
      Pragma: "no-cache",
      "Referrer-Policy": "no-referrer",
    });
    res.clearCookie("oauth", oauthCookieOptions);

    if (!config.configured) {
      logFailure("not_configured");
      return res.redirect(site(redirectError("/", "config")));
    }

    const rawState = typeof req.query.state === "string" ? req.query.state : "";
    const cookieState =
      typeof req.cookies?.oauth === "string" ? req.cookies.oauth : "";
    if (
      !/^[a-f0-9]{64}$/.test(rawState) ||
      !safeEqual(rawState, cookieState)
    ) {
      logFailure("state_mismatch");
      return res.redirect(site(redirectError("/", "login")));
    }

    let pending;
    try {
      pending = consumeState(rawState);
    } catch {
      logFailure("state_store_error");
      return res.redirect(site(redirectError("/", "login")));
    }
    if (!pending) {
      logFailure("state_expired_or_reused");
      return res.redirect(site(redirectError("/", "login")));
    }

    const returnTo = normalizeReturn(
      pending.return_to === "/admin/"
        ? "admin"
        : pending.return_to === "/talent/"
          ? "talent"
          : "",
    );

    if (typeof req.query.error === "string" && req.query.error) {
      const sanitized = req.query.error
        .replace(/[^a-z0-9_]/gi, "")
        .slice(0, 40);
      if (sanitized === "access_denied") {
        logFailure("access_denied");
        return res.redirect(site(redirectError(returnTo, "canceled")));
      }
      logFailure("provider_" + (sanitized || "error"));
      return res.redirect(site(redirectError(returnTo, "login")));
    }

    const code = typeof req.query.code === "string" ? req.query.code : "";
    if (!code || code.length > 2048) {
      logFailure("invalid_code");
      return res.redirect(site(redirectError(returnTo, "login")));
    }

    try {
      const client = makeClient();
      const { tokens } = await client.getToken({
        code,
        codeVerifier: pending.verifier,
      });
      if (typeof tokens?.id_token !== "string" || !tokens.id_token) {
        logFailure("missing_id_token");
        return res.redirect(site(redirectError(returnTo, "login")));
      }

      const ticket = await client.verifyIdToken({
        idToken: tokens.id_token,
        audience: config.clientId,
      });
      const profile = ticket?.getPayload?.();
      if (!profile || typeof profile !== "object") {
        logFailure("empty_payload");
        return res.redirect(site(redirectError(returnTo, "login")));
      }

      if (!VALID_ISSUERS.has(profile.iss)) {
        logFailure("invalid_issuer");
        return res.redirect(site(redirectError(returnTo, "login")));
      }
      if (profile.aud !== config.clientId) {
        logFailure("invalid_audience");
        return res.redirect(site(redirectError(returnTo, "login")));
      }
      if (!safeEqual(String(profile.nonce || ""), pending.nonce)) {
        logFailure("nonce_mismatch");
        return res.redirect(site(redirectError(returnTo, "login")));
      }
      if (
        typeof profile.sub !== "string" ||
        !profile.sub ||
        profile.sub.length > 255
      ) {
        logFailure("invalid_subject");
        return res.redirect(site(redirectError(returnTo, "login")));
      }

      const email =
        typeof profile.email === "string"
          ? profile.email.trim().toLowerCase()
          : "";
      if (!address(email)) {
        logFailure("invalid_email");
        return res.redirect(site(redirectError(returnTo, "login")));
      }
      if (profile.email_verified !== true) {
        logFailure("unverified_email");
        return res.redirect(site(redirectError(returnTo, "unverified")));
      }

      const displayName = sanitizeName(profile.name, email);
      login(req, res, "g" + hash(profile.sub), displayName, email);
      return res.redirect(site(redirectSigned(returnTo)));
    } catch (err) {
      if (err?.code === "suspended" || err?.code === "registrations_closed") {
        logFailure(err.code);
        return res.redirect(site(redirectError(returnTo, err.code)));
      }
      const codeName =
        err?.response?.data?.error || err?.code || err?.name || "exchange";
      logFailure(
        String(codeName)
          .replace(/[^a-z0-9_.-]/gi, "")
          .slice(0, 60) || "exchange",
      );
      return res.redirect(site(redirectError(returnTo, "login")));
    }
  });

  return config;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url) &&
  process.argv.includes("--check")
) {
  const env = process.env;
  const port = Number(env.PORT || 4080);
  const rawBase =
    env.BASE_URL ||
    (env.DOMAIN ? "https://" + env.DOMAIN : "http://localhost:" + port);
  const cfg = googleAuthConfig(env, rawBase);
  const { errors, warnings } = configProblems(env);
  console.log("Handpick Google OAuth Configuration Check");
  console.log("-----------------------------------------");
  console.log("Mode:                 ", env.DEMO === "false" ? "production (DEMO=false)" : "local demo (DEMO=true)");
  console.log("Origin (BASE_URL):    ", cfg.origin);
  console.log("Client ID configured: ", cfg.clientId ? "yes (" + cfg.clientId.slice(0, 12) + "...)" : "NO");
  console.log("Client Secret set:    ", cfg.clientSecret ? "yes" : "NO");
  console.log("Google Sign-In ready: ", cfg.configured ? "YES" : "NO");
  console.log("");
  console.log("Google Cloud Console -> OAuth 2.0 Web Client settings:");
  console.log("  Authorized JavaScript origins:");
  console.log("    " + cfg.origin);
  if (env.DOMAIN && new URL(cfg.origin).hostname !== env.DOMAIN) {
    const prod = googleAuthConfig(
      {
        ...env,
        TALENT_URL: env.TALENT_DOMAIN && "https://" + env.TALENT_DOMAIN,
      },
      "https://" + env.DOMAIN,
    );
    console.log("    " + prod.origin + "  (production)");
    console.log("  Authorized redirect URIs (Sign-In - required):");
    console.log("    " + cfg.redirectUri + "  (current BASE_URL)");
    console.log("    " + prod.redirectUri + "  (production)");
    console.log("  Optional production redirect URIs (if reusing same Google OAuth client):");
    console.log("    Gmail outreach:  " + prod.companionRedirects.gmail);
    console.log("    Google Calendar: " + prod.companionRedirects.calendar);
    console.log("    Google Drive CV: " + prod.companionRedirects.drive);
  } else {
    console.log("  Authorized redirect URIs (Sign-In - required):");
    console.log("    " + cfg.redirectUri);
    console.log("  Optional redirect URIs (if reusing same Google OAuth client):");
    console.log("    Gmail outreach:  " + cfg.companionRedirects.gmail);
    console.log("    Google Calendar: " + cfg.companionRedirects.calendar);
    console.log("    Google Drive CV: " + cfg.companionRedirects.drive);
  }
  if (warnings.length) {
    console.log("\nWarnings:");
    for (const w of warnings) console.log("  - " + w);
  }
  if (errors.length) {
    console.log("\nErrors:");
    for (const e of errors) console.log("  - " + e);
    process.exitCode = 1;
  } else if (!cfg.configured) {
    console.log("\nAction needed: Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env");
    process.exitCode = 1;
  }
}
