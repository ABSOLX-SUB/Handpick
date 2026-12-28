// Second lock on the admin dashboard. Google sign-in alone never opens it:
// a passkey starts a short admin session, and risky actions need a new check.
import { createHash, randomBytes } from "node:crypto";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";

const minute = 60000;
// NIST SP 800-63B AAL3 allows at most 15 minutes idle and 12 hours in total.
export const limits = {
  idle: 15 * minute,
  life: 8 * 60 * minute,
  fresh: 5 * minute,
  code: 30 * minute,
  challenge: 5 * minute,
};
const hash = (value) =>
  createHash("sha256")
    .update(String(value || ""))
    .digest("hex");

export function initPasskeySchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_passkeys(
      id TEXT PRIMARY KEY,
      uid TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
      key BLOB NOT NULL,
      counter INTEGER NOT NULL,
      transports TEXT NOT NULL,
      created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_sessions(
      hash TEXT PRIMARY KEY,
      parent TEXT NOT NULL REFERENCES sessions(hash) ON DELETE CASCADE,
      uid TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
      started INTEGER NOT NULL,
      seen INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS admin_session_parent ON admin_sessions(parent);
    CREATE TABLE IF NOT EXISTS admin_setup(
      email TEXT PRIMARY KEY,
      hash TEXT NOT NULL,
      expires INTEGER NOT NULL
    );
  `);
}

// Only someone with access to the server can run this. It also revokes the
// admin's old passkeys, so it is the recovery path for a lost device.
export function issueSetupCode(db, email, now = Date.now()) {
  initPasskeySchema(db);
  const code = randomBytes(16).toString("hex");
  const owner = "uid IN (SELECT id FROM users WHERE lower(email)=?)";
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("DELETE FROM admin_sessions WHERE " + owner).run(email);
    db.prepare("DELETE FROM admin_passkeys WHERE " + owner).run(email);
    db.prepare("INSERT OR REPLACE INTO admin_setup VALUES(?,?,?)").run(
      email,
      hash(code),
      now + limits.code,
    );
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  return code;
}

export function installPasskey({
  app,
  db,
  one,
  all,
  run,
  check,
  rateLimit,
  demo,
  origin,
  audit,
  now = Date.now,
}) {
  initPasskeySchema(db);
  const rpID = new URL(origin).hostname;
  const secure = origin.startsWith("https:");
  // __Host- keeps the cookie on this one address, away from other subdomains.
  const name = secure ? "__Host-hpa" : "hpa";
  const cookie = { httpOnly: true, sameSite: "strict", secure, path: "/" };
  const parent = (req) => hash(req.cookies?.hp);
  const emailOf = (req) => String(req.user.email).trim().toLowerCase();

  const session = (req) => {
    const row = one(
      "SELECT * FROM admin_sessions WHERE hash=? AND parent=? AND uid=?",
      hash(req.cookies?.[name]),
      parent(req),
      req.user.id,
    );
    return row &&
      now() < row.seen + limits.idle &&
      now() < row.started + limits.life
      ? row
      : null;
  };
  const isFresh = (req) => {
    const row = session(req);
    return !!row && now() < row.started + limits.fresh;
  };
  const refuse = (res, error) =>
    res.status(403).json({ error, code: "passkey" });

  const requireSession = (req, res, next) => {
    if (demo) return next();
    const row = session(req);
    if (!row) return refuse(res, "Confirm it's you with your passkey.");
    run("UPDATE admin_sessions SET seen=? WHERE hash=?", now(), row.hash);
    next();
  };
  const requireFresh = (req, res, next) =>
    demo || isFresh(req)
      ? next()
      : refuse(res, "Confirm this action with your passkey.");

  // Each check gets a new token, which also restarts both time limits.
  function start(req, res) {
    const token = randomBytes(32).toString("hex");
    run("DELETE FROM admin_sessions WHERE parent=?", parent(req));
    run(
      "INSERT INTO admin_sessions VALUES(?,?,?,?,?)",
      hash(token),
      parent(req),
      req.user.id,
      now(),
      now(),
    );
    res.cookie(name, token, cookie);
  }

  const challenges = new Map();
  const remember = (req, kind, challenge) => {
    for (const [key, item] of challenges)
      if (item.expires <= now()) challenges.delete(key);
    challenges.set(kind + parent(req), {
      challenge,
      expires: now() + limits.challenge,
    });
  };
  // A challenge works once.
  const take = (req, kind) => {
    const item = challenges.get(kind + parent(req));
    challenges.delete(kind + parent(req));
    check(
      item && item.expires > now(),
      "That request expired. Please try again.",
    );
    return item.challenge;
  };
  const passkeys = (uid) =>
    all("SELECT * FROM admin_passkeys WHERE uid=? ORDER BY created", uid);
  const describe = (rows) =>
    rows.map((row) => ({
      id: row.id,
      transports: JSON.parse(row.transports),
    }));
  function failed(req, summary) {
    audit(req, "passkey.failed", "user", req.user.id, summary);
    check(false, "That didn't work. Please try again.");
  }
  // The first passkey needs a code from the server. Later ones need a fresh check.
  function mayRegister(req, res) {
    if (passkeys(req.user.id).length) {
      if (isFresh(req)) return true;
      refuse(res, "Confirm this action with your passkey.");
      return false;
    }
    if (
      !one(
        "SELECT 1 FROM admin_setup WHERE email=? AND hash=? AND expires>?",
        emailOf(req),
        hash(String(req.body?.code || "").trim()),
        now(),
      )
    )
      failed(req, "Wrong or expired setup code");
    return true;
  }

  const path = "/api/admin/passkey";
  const limit = rateLimit({ windowMs: minute, limit: 10 });
  app.get(path, (req, res) =>
    res.json({
      registered: passkeys(req.user.id).length,
      verified: demo || !!session(req),
    }),
  );
  app.post(path + "/fresh", requireSession, requireFresh, (req, res) =>
    res.json({}),
  );
  app.post(path + "/register-options", limit, async (req, res) => {
    if (!mayRegister(req, res)) return;
    const options = await generateRegistrationOptions({
      rpName: "Handpick Admin",
      rpID,
      userName: emailOf(req),
      userID: new Uint8Array(Buffer.from(req.user.id)),
      attestationType: "none",
      excludeCredentials: describe(passkeys(req.user.id)),
      authenticatorSelection: {
        residentKey: "preferred",
        userVerification: "required",
      },
    });
    remember(req, "register", options.challenge);
    res.json(options);
  });
  app.post(path + "/register", limit, async (req, res) => {
    if (!mayRegister(req, res)) return;
    const expectedChallenge = take(req, "register");
    const result = await verifyRegistrationResponse({
      response: req.body.response,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    }).catch(() => null);
    if (!result?.verified) return failed(req, "Passkey setup was rejected");
    const { credential } = result.registrationInfo;
    db.exec("BEGIN IMMEDIATE");
    try {
      if (!passkeys(req.user.id).length)
        check(
          run(
            "DELETE FROM admin_setup WHERE email=? AND hash=?",
            emailOf(req),
            hash(String(req.body.code || "").trim()),
          ).changes === 1,
          "That setup code was already used.",
          409,
        );
      run(
        "INSERT INTO admin_passkeys VALUES(?,?,?,?,?,?)",
        credential.id,
        req.user.id,
        credential.publicKey,
        credential.counter,
        JSON.stringify(credential.transports || []),
        now(),
      );
      start(req, res);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    audit(req, "passkey.add", "user", req.user.id, "Added an admin passkey");
    res.json({});
  });
  app.post(path + "/options", limit, async (req, res) => {
    const rows = passkeys(req.user.id);
    check(rows.length, "Set up a passkey first.");
    const options = await generateAuthenticationOptions({
      rpID,
      allowCredentials: describe(rows),
      userVerification: "required",
    });
    remember(req, "verify", options.challenge);
    res.json(options);
  });
  app.post(path + "/verify", limit, async (req, res) => {
    const expectedChallenge = take(req, "verify");
    const row = one(
      "SELECT * FROM admin_passkeys WHERE id=? AND uid=?",
      String(req.body?.response?.id || ""),
      req.user.id,
    );
    const result =
      row &&
      (await verifyAuthenticationResponse({
        response: req.body.response,
        expectedChallenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: true,
        credential: {
          id: row.id,
          publicKey: new Uint8Array(row.key),
          counter: row.counter,
          transports: JSON.parse(row.transports),
        },
      }).catch(() => null));
    if (!result?.verified) return failed(req, "Passkey check failed");
    run(
      "UPDATE admin_passkeys SET counter=? WHERE id=?",
      result.authenticationInfo.newCounter,
      row.id,
    );
    start(req, res);
    audit(req, "passkey.verify", "user", req.user.id, "Confirmed with passkey");
    res.json({});
  });
  return { requireSession, requireFresh };
}
