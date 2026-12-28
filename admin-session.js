// Opening the dashboard takes two steps. A Google sign-in as a team member makes
// the page exist at all, then a password starts a short dashboard session.
// A fresh Google sign-in may also create or reset that password.
import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const minute = 60000,
  hour = 60 * minute;
// NIST SP 800-63B AAL2 advises at most 1 hour idle and 24 hours in total.
export const limits = {
  idle: hour,
  life: 12 * hour,
  fresh: hour,
  reset: 15 * minute,
};
// 64 MB per guess, one of the scrypt settings OWASP recommends.
const cost = { N: 2 ** 16, r: 8, p: 2, maxmem: 128 * 2 ** 20 };
const hash = (value) =>
  createHash("sha256")
    .update(String(value || ""))
    .digest("hex");
const lower = (value) =>
  String(value || "")
    .trim()
    .toLowerCase();
const derive = (password, salt) =>
  scrypt(password.normalize("NFKC"), salt, 32, cost);

// Returns what is wrong with a new password, or an empty string.
export function passwordProblem(value, email) {
  if (typeof value !== "string" || value.length < 15)
    return "Use at least 15 characters. Three or four random words work well.";
  if (value.length > 128) return "Use at most 128 characters.";
  const text = lower(value);
  if (
    new Set(text).size < 6 ||
    /password|handpick|123456|qwerty/.test(text) ||
    text.includes(lower(email).split("@")[0])
  )
    return "That is too easy to guess. Leave out your email name, “handpick”, “password” and repeated characters.";
  return "";
}

export function installAdminSession({
  app,
  db,
  one,
  run,
  check,
  rateLimit,
  demo,
  origin,
  access,
  login,
  audit,
}) {
  db.exec(`
    DROP TABLE IF EXISTS admin_passkeys;
    DROP TABLE IF EXISTS admin_setup;
    DROP TABLE IF EXISTS admin_sessions;
    CREATE TABLE IF NOT EXISTS admin_logins(
      hash TEXT PRIMARY KEY,
      parent TEXT NOT NULL REFERENCES sessions(hash) ON DELETE CASCADE,
      uid TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
      started INTEGER NOT NULL,
      seen INTEGER NOT NULL,
      method TEXT NOT NULL CHECK(method IN ('password','google'))
    );
    CREATE INDEX IF NOT EXISTS admin_login_parent ON admin_logins(parent);
    CREATE TABLE IF NOT EXISTS admin_passwords(
      uid TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,
      salt BLOB NOT NULL,
      key BLOB NOT NULL,
      changed INTEGER NOT NULL
    );
  `);
  const secure = origin.startsWith("https:");
  // __Host- keeps the cookie on this one address, away from other subdomains.
  const name = secure ? "__Host-hpa" : "hpa";
  const cookie = { httpOnly: true, sameSite: "strict", secure, path: "/" };

  const session = (req, method = "password") => {
    const row = one(
      "SELECT * FROM admin_logins WHERE hash=? AND parent=? AND uid=? AND method=?",
      hash(req.cookies?.[name]),
      hash(req.cookies?.hp),
      req.user.id,
      method,
    );
    const now = Date.now();
    return row && now < row.seen + limits.idle && now < row.started + limits.life
      ? row
      : null;
  };
  const mayReset = (req) =>
    Date.now() < (session(req, "google")?.started || 0) + limits.reset;
  const refuse = (res, error) =>
    res.status(403).json({ error, code: "signin" });

  const requireSession = (req, res, next) => {
    if (demo) return next();
    const row = session(req);
    if (!row) return refuse(res, "Sign in to open the dashboard.");
    run("UPDATE admin_logins SET seen=? WHERE hash=?", Date.now(), row.hash);
    next();
  };
  const requireFresh = (req, res, next) =>
    demo || Date.now() < (session(req)?.started || 0) + limits.fresh
      ? next()
      : refuse(res, "Enter your password to confirm this action.");

  // Called for every new site session of an admin.
  function start(req, res, user, siteToken, method) {
    const token = randomBytes(32).toString("hex");
    const now = Date.now();
    run(
      "INSERT INTO admin_logins VALUES(?,?,?,?,?,?)",
      hash(token),
      hash(siteToken),
      user.id,
      now,
      now,
      method,
    );
    res.cookie(name, token, cookie);
    if (method === "password")
      audit(
        { user, ip: req.ip },
        "admin.sign_in",
        "user",
        user.id,
        "Signed in with a password",
      );
  }

  app.post(
    "/api/admin/login",
    rateLimit({
      windowMs: 15 * minute,
      limit: 10,
      skipSuccessfulRequests: true,
      keyGenerator: (req) => req.user.id,
      message: {
        error:
          "Too many attempts. Wait 15 minutes, or reset your password with Google.",
      },
    }),
    async (req, res) => {
      const { user } = req;
      const { password } = req.body || {};
      check(
        typeof password === "string" && password.length <= 128,
        "Enter your password.",
      );
      const row = one("SELECT * FROM admin_passwords WHERE uid=?", user.id);
      check(row, "Create your password first.", 403);
      if (!timingSafeEqual(await derive(password, row.salt), row.key)) {
        audit(
          req,
          "admin.sign_in_failed",
          "user",
          user.id,
          "Wrong password",
        );
        check(false, "Wrong password.", 401);
      }
      login(req, res, user.id, user.name, user.email, "password");
      res.json({});
    },
  );

  app.get("/api/admin/session", (req, res) =>
    res.json({
      ...access(req.user),
      verified: demo || !!session(req),
      canReset: mayReset(req),
      hasPassword: !!one(
        "SELECT 1 FROM admin_passwords WHERE uid=?",
        req.user.id,
      ),
    }),
  );
  app.post("/api/admin/session/fresh", requireSession, requireFresh, (req, res) =>
    res.json({}),
  );
  app.post(
    "/api/admin/password",
    rateLimit({ windowMs: minute, limit: 10 }),
    async (req, res) => {
      const { user } = req;
      if (!mayReset(req))
        return refuse(res, "Continue with Google to set your password.");
      const { password } = req.body || {};
      const problem = passwordProblem(password, user.email);
      check(!problem, problem);
      const salt = randomBytes(16);
      const key = await derive(password, salt);
      run(
        "INSERT OR REPLACE INTO admin_passwords VALUES(?,?,?,?)",
        user.id,
        salt,
        key,
        Date.now(),
      );
      // Anyone who was in with the old password is out.
      run("DELETE FROM admin_logins WHERE uid=?", user.id);
      audit(req, "admin.password_set", "user", user.id, "Set a new password");
      login(req, res, user.id, user.name, user.email, "password");
      res.json({});
    },
  );
  return { requireSession, requireFresh, start };
}
