import {
  randomBytes,
  createHash,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
const digest = (x) => createHash("sha256").update(x).digest("base64url");
const nonce = () => randomBytes(32).toString("base64url");
const googleSend = "https://www.googleapis.com/auth/gmail.send";
const ms = "https://login.microsoftonline.com/common/oauth2/v2.0/";
function providers(env) {
  return {
    gmail: {
      id: env.GMAIL_CLIENT_ID || env.GOOGLE_CLIENT_ID,
      secret: env.GMAIL_CLIENT_SECRET || env.GOOGLE_CLIENT_SECRET,
      authorization: "https://accounts.google.com/o/oauth2/v2/auth",
      token: "https://oauth2.googleapis.com/token",
      scope: "openid email " + googleSend,
      who: "https://openidconnect.googleapis.com/v1/userinfo",
      send: "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    },
    outlook: {
      id: env.OUTLOOK_CLIENT_ID,
      secret: env.OUTLOOK_CLIENT_SECRET,
      authorization: ms + "authorize",
      token: ms + "token",
      scope:
        "offline_access https://graph.microsoft.com/User.Read https://graph.microsoft.com/Mail.Send",
      who: "https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName",
      send: "https://graph.microsoft.com/v1.0/me/sendMail",
    },
  };
}
export const address = (value) =>
  typeof value === "string" &&
  value.length <= 254 &&
  /^[a-z0-9._%+~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(value);
export function seal(key, aad, raw) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from(aad));
  return Buffer.concat([
    iv,
    c.update(raw, "utf8"),
    c.final(),
    c.getAuthTag(),
  ]).toString("base64");
}
export function unseal(key, aad, data) {
  const b = Buffer.from(data, "base64"),
    d = createDecipheriv("aes-256-gcm", key, b.subarray(0, 12));
  d.setAAD(Buffer.from(aad));
  d.setAuthTag(b.subarray(-16));
  return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString();
}
export function payload(provider, from, to, subject, text) {
  if (!address(from) || !address(to) || /[\r\n]/.test(subject))
    throw Error("Invalid email header");
  if (provider === "outlook")
    return {
      message: {
        subject,
        body: { contentType: "Text", content: text },
        toRecipients: [{ emailAddress: { address: to } }],
      },
      saveToSentItems: true,
    };
  const b64 = (s) => Buffer.from(s, "utf8").toString("base64");
  const title = subject
    .match(/.{1,11}/gu)
    .map((s) => "=?UTF-8?B?" + b64(s) + "?=")
    .join("\r\n ");
  const mime = [
    "From: " + from,
    "To: " + to,
    "Subject: " + title,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64(text)
      .match(/.{1,76}/g)
      .join("\r\n"),
  ].join("\r\n");
  return { raw: Buffer.from(mime).toString("base64url") };
}
export function installMail({
  app,
  db,
  one,
  run,
  all,
  check,
  auth,
  pro,
  clean,
  rateLimit,
  demo,
  base,
  env,
  request = fetch,
}) {
  const defs = providers(env),
    key = Buffer.from(env.MAIL_ENCRYPTION_KEY || "", "base64");
  const ready = (id) =>
    !demo &&
    key.length === 32 &&
    Object.hasOwn(defs, id) &&
    !!defs[id].id &&
    !!defs[id].secret;
  db.exec(`CREATE TABLE IF NOT EXISTS mailboxes(uid TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,provider TEXT,email TEXT,secret TEXT);
 CREATE TABLE IF NOT EXISTS mail_log(id TEXT PRIMARY KEY,uid TEXT REFERENCES users ON DELETE CASCADE,target TEXT REFERENCES users ON DELETE CASCADE,job INTEGER REFERENCES jobs ON DELETE CASCADE,provider TEXT,kind TEXT,status TEXT,created INTEGER);
 CREATE INDEX IF NOT EXISTS mail_recent ON mail_log(uid,created);`);
  const pending = new Map();
  const endpoint = (id) => base + "/api/mail/callback/" + id;
  const box = (uid) =>
    one("SELECT provider,email,secret FROM mailboxes WHERE uid=?", uid);
  const getRecipient = (uid, job, id) =>
    one(
      `SELECT u.id,u.email FROM users u JOIN jobs j ON j.id=? WHERE j.active=1 AND j.owner=? AND u.id=? AND u.id<>j.owner AND (u.visible=1 OR EXISTS(SELECT 1 FROM actions a WHERE a.job=j.id AND a.uid=u.id AND a.kind='apply'))`,
      job,
      uid,
      id,
    );
  const call = (url, args) =>
    request(url, {
      ...args,
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
  async function exchange(p, parameters) {
    const r = await call(p.token, {
      method: "POST",
      body: new URLSearchParams({
        client_id: p.id,
        client_secret: p.secret,
        ...parameters,
      }),
    });
    if (!r.ok) throw Error("Token exchange failed");
    const data = await r.json();
    if (!data.access_token) throw Error("Missing token");
    return data;
  }
  app.get("/api/mail", auth, pro, (req, res) => {
    const uid = req.user.id,
      m = box(uid);
    res.json({
      providers: { gmail: ready("gmail"), outlook: ready("outlook") },
      account: m ? { provider: m.provider, email: m.email } : null,
      history: all(
        `SELECT m.target,m.job,m.provider,m.kind,m.status,m.created,j.title,CASE WHEN u.visible=1 OR EXISTS(SELECT 1 FROM actions a WHERE a.uid=u.id AND a.job=m.job AND a.kind='apply') THEN u.name ELSE 'Private profile' END name FROM mail_log m JOIN jobs j ON j.id=m.job JOIN users u ON u.id=m.target WHERE m.uid=? ORDER BY m.created DESC LIMIT 100`,
        uid,
      ),
    });
  });
  app.post(
    "/api/mail/connect",
    auth,
    pro,
    rateLimit({ windowMs: 60000, limit: 12 }),
    (req, res) => {
      const id = req.body.provider;
      check(
        typeof id === "string" && ready(id),
        "This mailbox provider is not configured.",
        503,
      );
      const state = nonce(),
        verifier = nonce(),
        p = defs[id];
      for (const [k, row] of pending)
        if (row.until < Date.now() || row.uid === req.user.id)
          pending.delete(k);
      pending.set(state, {
        uid: req.user.id,
        sid: digest(req.cookies.hp),
        provider: id,
        verifier,
        until: Date.now() + 600000,
      });
      const params = new URLSearchParams({
        client_id: p.id,
        response_type: "code",
        redirect_uri: endpoint(id),
        scope: p.scope,
        state,
        code_challenge: digest(verifier),
        code_challenge_method: "S256",
        ...(id === "gmail"
          ? { access_type: "offline", prompt: "consent select_account" }
          : { prompt: "select_account" }),
      });
      res.json({ url: p.authorization + "?" + params });
    },
  );
  app.get("/api/mail/callback/:provider", auth, pro, async (req, res) => {
    const { state, code } = req.query,
      id = req.params.provider,
      row = pending.get(state),
      uid = req.user.id,
      p = defs[id];
    try {
      if (
        !row ||
        row.uid !== uid ||
        row.provider !== id ||
        row.sid !== digest(req.cookies.hp) ||
        row.until < Date.now() ||
        !ready(id)
      )
        throw Error();
      pending.delete(state);
      if (!code || typeof code !== "string") throw Error();
      const tokens = await exchange(p, {
        grant_type: "authorization_code",
        code,
        code_verifier: row.verifier,
        redirect_uri: endpoint(id),
      });
      if (!tokens.refresh_token) throw Error();
      if (id === "gmail" && !tokens.scope?.split(" ").includes(googleSend))
        throw Error();
      const r = await call(p.who, {
        headers: { Authorization: "Bearer " + tokens.access_token },
      });
      if (!r.ok) throw Error();
      const profile = await r.json();
      const email =
        id === "gmail"
          ? profile.email_verified && profile.email
          : profile.mail || profile.userPrincipalName;
      if (!address(email)) throw Error();
      const secret = seal(
        key,
        JSON.stringify([uid, id, email]),
        tokens.refresh_token,
      );
      run(
        "INSERT OR REPLACE INTO mailboxes VALUES(?,?,?,?)",
        uid,
        id,
        email,
        secret,
      );
      res.redirect("/mail-return.html?connected=1");
    } catch {
      res.redirect("/mail-return.html?connected=0");
    }
  });
  app.post("/api/mail/disconnect", auth, pro, (req, res) => {
    for (const [k, row] of pending)
      if (row.uid === req.user.id) pending.delete(k);
    run("DELETE FROM mailboxes WHERE uid=?", req.user.id);
    res.json({});
  });
  app.get("/api/mail/recipient", auth, pro, (req, res) => {
    const recipient = getRecipient(
      req.user.id,
      Number(req.query.job),
      String(req.query.target),
    );
    check(
      recipient && address(recipient.email),
      "This candidate or job is no longer available.",
      403,
    );
    res.json({ email: recipient.email });
  });
  app.post(
    "/api/mail/send",
    auth,
    pro,
    rateLimit({ windowMs: 60000, limit: 12 }),
    async (req, res) => {
      const b = req.body,
        uid = req.user.id,
        job = Number(b.job),
        target = clean(b.target),
        m = box(uid);
      check(
        !demo &&
          m &&
          ready(m.provider) &&
          b.from === m.email &&
          b.provider === m.provider,
        "Connect your sending account again.",
        409,
      );
      const recipient = getRecipient(uid, job, target);
      check(
        recipient && address(recipient.email) && b.to === recipient.email,
        "This recipient or job has changed. Reopen the profile.",
        403,
      );
      const subject = clean(b.subject, 180),
        body = clean(b.message, 3000);
      check(
        ["interest", "question"].includes(b.kind) && !/[\r\n\0]/.test(subject),
        "Choose a message type and a single-line subject.",
      );
      const id = digest(
        JSON.stringify([uid, target, job, b.kind, subject, body]),
      );
      check(
        !one("SELECT id FROM mail_log WHERE id=?", id),
        "This message was already submitted. Check your sent folder.",
        409,
      );
      check(
        one(
          "SELECT count(*) n FROM mail_log WHERE uid=? AND created>?",
          uid,
          Date.now() - 86400000,
        ).n < 75,
        "Daily email limit reached.",
        429,
      );
      run(
        "INSERT INTO mail_log VALUES(?,?,?,?,?,?,?,?)",
        id,
        uid,
        target,
        job,
        m.provider,
        b.kind,
        "pending",
        Date.now(),
      );
      const p = defs[m.provider],
        aad = JSON.stringify([uid, m.provider, m.email]);
      let sent = false;
      try {
        const tokens = await exchange(p, {
          grant_type: "refresh_token",
          refresh_token: unseal(key, aad, m.secret),
        });
        if (
          box(uid)?.secret !== m.secret ||
          getRecipient(uid, job, target)?.email !== recipient.email
        )
          throw Error();
        if (tokens.refresh_token)
          run(
            "UPDATE mailboxes SET secret=? WHERE uid=?",
            seal(key, aad, tokens.refresh_token),
            uid,
          );
        const message = payload(
          m.provider,
          m.email,
          recipient.email,
          subject,
          body,
        );
        sent = true;
        const result = await call(p.send, {
          method: "POST",
          headers: {
            Authorization: "Bearer " + tokens.access_token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(message),
        });
        if (!result.ok) {
          sent = result.status >= 500;
          throw Error();
        }
        run("UPDATE mail_log SET status='accepted' WHERE id=?", id);
        res.json({ status: "accepted" });
      } catch {
        if (sent) run("UPDATE mail_log SET status='unknown' WHERE id=?", id);
        else run("DELETE FROM mail_log WHERE id=?", id);
        res
          .status(502)
          .json({
            error: sent
              ? "Delivery uncertain. Check your sent folder before sending another message."
              : "Email could not be sent. Check the job, candidate access and mailbox connection.",
          });
      }
    },
  );
}
