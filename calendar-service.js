import { randomBytes, createHash } from "node:crypto";
import { address, seal, unseal } from "./mail.js";

const calendar = "https://www.googleapis.com/calendar/v3";
const zoomApi = "https://api.zoom.us/v2";
const graph = "https://graph.microsoft.com/v1.0";
const microsoft =
  "https://login.microsoftonline.com/organizations/oauth2/v2.0/";
const nonce = () => randomBytes(32).toString("base64url");
const hash = (value) => createHash("sha256").update(value).digest("base64url");
const scopes = ["calendar.events.owned", "calendar.freebusy"].map(
  (s) => "https://www.googleapis.com/auth/" + s,
);
const timeout = () => AbortSignal.timeout(12000);
const failure = (message, http = 502) =>
  Object.assign(Error(message), { http });

export function installCalendarAccounts({
  app,
  db,
  auth,
  pro,
  run,
  one,
  check,
  rateLimit,
  env,
  base,
  demo,
  request = fetch,
}) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS calendar_accounts(uid TEXT REFERENCES users(id) ON DELETE CASCADE,provider TEXT,email TEXT NOT NULL,secret TEXT NOT NULL,PRIMARY KEY(uid,provider))",
  );
  const key = Buffer.from(env.MAIL_ENCRYPTION_KEY || "", "base64");
  const providers = {
    google: {
      id: env.CALENDAR_CLIENT_ID || env.GOOGLE_CLIENT_ID,
      secret: env.CALENDAR_CLIENT_SECRET || env.GOOGLE_CLIENT_SECRET,
      authorize: "https://accounts.google.com/o/oauth2/v2/auth",
      token: "https://oauth2.googleapis.com/token",
      who: "https://openidconnect.googleapis.com/v1/userinfo",
      api: calendar,
      label: "Google Calendar",
    },
    zoom: {
      id: env.ZOOM_CLIENT_ID,
      secret: env.ZOOM_CLIENT_SECRET,
      authorize: "https://zoom.us/oauth/authorize",
      token: "https://zoom.us/oauth/token",
      who: zoomApi + "/users/me",
      api: zoomApi,
      label: "Zoom",
    },
    teams: {
      id: env.TEAMS_CLIENT_ID || env.OUTLOOK_CLIENT_ID,
      secret: env.TEAMS_CLIENT_SECRET || env.OUTLOOK_CLIENT_SECRET,
      authorize: microsoft + "authorize",
      token: microsoft + "token",
      who: graph + "/me?$select=mail,userPrincipalName",
      api: graph,
      label: "Microsoft Teams",
    },
  };
  const callback = (id) => base + "/api/calendar/callback/" + id;
  const ready = (id) =>
    !demo &&
    key.length === 32 &&
    typeof id === "string" &&
    Object.hasOwn(providers, id) &&
    !!providers[id].id &&
    !!providers[id].secret;
  const account = (uid, id) =>
    uid &&
    one(
      "SELECT email,secret FROM calendar_accounts WHERE uid=? AND provider=?",
      uid,
      id,
    );
  const context = (uid, id, email) =>
    JSON.stringify(["calendar", uid, id, email]);
  const call = (url, opts) =>
    request(url, { ...opts, redirect: "error", signal: timeout() });
  const pending = new Map();
  const connectRate = rateLimit({ windowMs: 60000, limit: 12 });
  async function exchange(id, params) {
    const p = providers[id],
      headers = {};
    if (id === "zoom")
      headers.Authorization =
        "Basic " + Buffer.from(p.id + ":" + p.secret).toString("base64");
    else Object.assign(params, { client_id: p.id, client_secret: p.secret });
    const response = await call(p.token, {
      method: "POST",
      headers,
      body: new URLSearchParams(params),
    });
    if (!response.ok) throw Error();
    const token = await response.json();
    if (!token.access_token) throw Error();
    return token;
  }
  app.post("/api/calendar/connect", auth, pro, connectRate, (req, res) => {
    const id = req.body.provider;
    check(ready(id), "This scheduling provider is not configured.", 503);
    const p = providers[id],
      state = nonce(),
      verifier = nonce();
    for (const [s, entry] of pending)
      if (entry.expires < Date.now() || entry.uid === req.user.id)
        pending.delete(s);
    pending.set(state, {
      id,
      uid: req.user.id,
      sid: hash(req.cookies.hp),
      verifier,
      expires: Date.now() + 600000,
    });
    const query = new URLSearchParams({
      client_id: p.id,
      redirect_uri: callback(id),
      response_type: "code",
      state,
      ...(id === "teams"
        ? {
            scope:
              "offline_access https://graph.microsoft.com/User.Read https://graph.microsoft.com/Calendars.ReadWrite",
            prompt: "select_account",
            code_challenge: hash(verifier),
            code_challenge_method: "S256",
          }
        : id === "google"
          ? {
              scope: ["openid", "email", ...scopes].join(" "),
              prompt: "consent select_account",
              access_type: "offline",
              code_challenge: hash(verifier),
              code_challenge_method: "S256",
            }
          : {}),
    });
    res.json({ url: p.authorize + "?" + query });
  });
  app.get("/api/calendar/callback/:provider", auth, pro, async (req, res) => {
    const { code, state } = req.query,
      id = req.params.provider,
      uid = req.user.id,
      entry = pending.get(state);
    const back = "/calendar-return.html?linked=";
    try {
      if (
        !ready(id) ||
        entry?.uid !== uid ||
        entry.id !== id ||
        entry.sid !== hash(req.cookies.hp) ||
        entry.expires < Date.now()
      )
        throw Error();
      pending.delete(state);
      if (typeof code !== "string" || !code) throw Error();
      const token = await exchange(id, {
        grant_type: "authorization_code",
        code,
        redirect_uri: callback(id),
        ...(id !== "zoom" ? { code_verifier: entry.verifier } : {}),
      });
      if (
        !token.refresh_token ||
        (id === "teams" &&
          !token.scope
            ?.split(" ")
            .some((s) => s.split("/").pop() === "Calendars.ReadWrite")) ||
        (id === "google" &&
          !scopes.every((s) => token.scope?.split(" ").includes(s)))
      )
        throw Error();
      const who = await call(providers[id].who, {
        headers: { Authorization: "Bearer " + token.access_token },
      });
      if (!who.ok) throw Error();
      const profile = await who.json();
      const email =
        id === "teams"
          ? profile.mail || profile.userPrincipalName
          : profile.email;
      if (!address(email) || (id === "google" && !profile.email_verified))
        throw Error();
      run(
        "INSERT OR REPLACE INTO calendar_accounts VALUES(?,?,?,?)",
        uid,
        id,
        email,
        seal(key, context(uid, id, email), token.refresh_token),
      );
      res.redirect(back + id);
    } catch {
      res.redirect(back + "failed");
    }
  });
  app.post("/api/calendar/disconnect", auth, pro, connectRate, (req, res) => {
    const id = req.body.provider;
    check(
      typeof id === "string" && Object.hasOwn(providers, id),
      "Select a scheduling account.",
    );
    for (const [s, entry] of pending)
      if (entry.uid === req.user.id && entry.id === id) pending.delete(s);
    run(
      "DELETE FROM calendar_accounts WHERE uid=? AND provider=?",
      req.user.id,
      id,
    );
    res.json({ ok: true });
  });
  function status(uid) {
    return Object.fromEntries(
      Object.keys(providers).map((id) => [
        id,
        { configured: ready(id), email: account(uid, id)?.email || null },
      ]),
    );
  }
  // Zoom rotates refresh tokens. Share one in-flight refresh per connection.
  const refreshing = new Map();
  async function access(uid, id, email) {
    const row = account(uid, id),
      aad = context(uid, id, email);
    const message =
      "Reconnect " +
      providers[id].label +
      " with the same account and try again.";
    if (!ready(id) || !row || row.email !== email) throw failure(message, 409);
    const k = aad + row.secret;
    if (!refreshing.has(k))
      refreshing.set(
        k,
        (async () => {
          try {
            const tokens = await exchange(id, {
              grant_type: "refresh_token",
              refresh_token: unseal(key, aad, row.secret),
            });
            const secret = tokens.refresh_token
              ? seal(key, aad, tokens.refresh_token)
              : row.secret;
            if (
              !run(
                "UPDATE calendar_accounts SET secret=? WHERE uid=? AND provider=? AND secret=?",
                secret,
                uid,
                id,
                row.secret,
              ).changes
            )
              throw Error();
            return tokens.access_token;
          } catch {
            throw failure(message, 409);
          } finally {
            refreshing.delete(k);
          }
        })(),
      );
    const token = await refreshing.get(k);
    return async (path, method = "GET", body) => {
      if (account(uid, id)?.email !== email) throw failure(message, 409);
      const response = await call(providers[id].api + path, {
        method,
        headers: {
          Authorization: "Bearer " + token,
          ...(id === "teams" ? { Prefer: 'IdType="ImmutableId"' } : {}),
          "Content-Type": "application/json",
        },
        body: body && JSON.stringify(body),
      });
      if (method === "DELETE" && [204, 404, 410].includes(response.status))
        return;
      if (!response.ok)
        throw Object.assign(
          failure(
            [401, 403].includes(response.status)
              ? message
              : "The meeting provider could not complete the request.",
          ),
          { providerStatus: response.status },
        );
      return response.status === 204 ? null : response.json();
    };
  }
  return { status, access };
}
