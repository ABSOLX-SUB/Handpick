import { randomBytes, createHash } from "node:crypto";
import { seal, unseal } from "./mail.js";
import { linkedInProvider } from "./linkedin-provider.js";
import { linkedInText } from "./linkedin-text.js";
import { JOB_LIFETIME } from "./import-jobs.js";
import { resolveTime } from "./interview-time.js";

const nonce = () => randomBytes(24).toString("hex");
const session = (req) =>
  createHash("sha256").update(req.cookies.hp).digest("hex");
const unknown =
  "Check LinkedIn before posting again. Delivery could not be confirmed.";
const aad = (uid, member) => JSON.stringify(["linkedin", uid, member]);

export function installLinkedIn({
  app,
  db,
  one,
  all,
  run,
  check,
  auth,
  pro,
  rateLimit,
  demo,
  base,
  jobs = base,
  env,
  isPro,
  request,
}) {
  const jobsOrigin = new URL(env.PUBLIC_JOBS_URL || jobs).origin;
  // Use a path URL in the feed. Link shorteners may discard a #job fragment.
  app.get("/j/:key", (req, res) => {
    const key = req.params.key;
    if (!/^[a-f0-9]{24}$/.test(key)) return res.sendStatus(404);
    // On the recruiter address, "/" is the recruiter site.
    res.redirect((demo ? "" : jobsOrigin) + "/#job?ref=" + key);
  });
  if (demo) return null;
  const provider = linkedInProvider(env, base, request);
  const key = Buffer.from(env.MAIL_ENCRYPTION_KEY || "", "base64");
  const ready =
    provider.ready && key.length === 32 && jobsOrigin.startsWith("https://");
  const pending = new Map();
  const path = "/api/linkedin";
  const limit = rateLimit({ windowMs: 60000, limit: 12 });
  const available = () =>
    check(ready, "LinkedIn publishing has not been configured.", 503);
  const account = (uid) =>
    one("SELECT * FROM linkedin_accounts WHERE uid=?", uid);
  const listing = (uid, ref) =>
    one(
      "SELECT * FROM jobs WHERE owner=? AND shareKey=? AND active=1",
      uid,
      ref,
    );
  const history = (uid) =>
    all(
      "SELECT id,ref,author,authorName,body,due,zone,state,detail,remote FROM linkedin_posts WHERE uid=? ORDER BY due DESC",
      uid,
    );

  db.exec(`
    CREATE TABLE IF NOT EXISTS linkedin_accounts(
      uid TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,
      member TEXT NOT NULL,targets TEXT NOT NULL,expires INTEGER NOT NULL,secret TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS linkedin_posts(
      id TEXT PRIMARY KEY,uid TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
      job INTEGER UNIQUE NOT NULL REFERENCES jobs ON DELETE CASCADE,
      ref TEXT NOT NULL,member TEXT NOT NULL,author TEXT NOT NULL,authorName TEXT NOT NULL,
      body TEXT NOT NULL,link TEXT NOT NULL,due INTEGER NOT NULL,zone TEXT NOT NULL,
      state TEXT NOT NULL,changed INTEGER NOT NULL,detail TEXT,remote TEXT
    );
    CREATE INDEX IF NOT EXISTS linkedin_due ON linkedin_posts(state,due);
    CREATE INDEX IF NOT EXISTS linkedin_owner ON linkedin_posts(uid);
    CREATE TRIGGER IF NOT EXISTS linkedin_close AFTER UPDATE OF active ON jobs WHEN new.active=0 BEGIN
      DELETE FROM linkedin_posts WHERE job=new.id AND state='scheduled';
    END;
    CREATE TRIGGER IF NOT EXISTS linkedin_unlink AFTER DELETE ON linkedin_accounts BEGIN
      DELETE FROM linkedin_posts WHERE uid=old.uid AND state='scheduled';
    END;
  `);
  function status(uid) {
    const row = account(uid);
    return {
      ready,
      jobsOrigin,
      expires: row?.expires,
      targets:
        row && ready && row.expires > Date.now() ? JSON.parse(row.targets) : [],
      posts: history(uid),
    };
  }
  app.get(path, auth, pro, (req, res) => res.json(status(req.user.id)));
  app.post(path + "/connect", auth, pro, limit, (req, res) => {
    available();
    const uid = req.user.id;
    for (const [id, r] of pending)
      if (r.uid === uid || r.until < Date.now()) pending.delete(id);
    const state = nonce();
    pending.set(state, { uid, sid: session(req), until: Date.now() + 600000 });
    res.json({ url: provider.authorization(state) });
  });
  app.get(path + "/callback", auth, pro, async (req, res) => {
    const uid = req.user.id,
      { state, code } = req.query,
      row = pending.get(state);
    const finish = (result) =>
      res.redirect("/talent/#company?tab=linkedin&connection=" + result);
    if (
      !ready ||
      !row ||
      row.used ||
      row.until < Date.now() ||
      row.uid !== uid ||
      row.sid !== session(req)
    )
      return finish("error");
    row.used = true;
    try {
      if (!code || typeof code !== "string") return finish("error");
      const { member, token, targets, expires } = await provider.exchange(code);
      if (
        pending.get(state) !== row ||
        row.until < Date.now() ||
        !one(
          "SELECT 1 FROM sessions WHERE uid=? AND hash=? AND expires>?",
          uid,
          row.sid,
          Date.now(),
        )
      )
        return finish("error");
      const previous = account(uid);
      if (previous && previous.member !== member) return finish("different");
      run(
        `INSERT INTO linkedin_accounts VALUES (?,?,?,?,?)
        ON CONFLICT(uid) DO UPDATE SET targets=excluded.targets,expires=excluded.expires,secret=excluded.secret`,
        uid,
        member,
        JSON.stringify(targets),
        expires,
        seal(key, aad(uid, member), token),
      );
      return finish("connected");
    } catch {
      return finish("error");
    } finally {
      pending.delete(state);
    }
  });
  app.post(path + "/disconnect", auth, (req, res) => {
    const uid = req.user.id;
    for (const [state, r] of pending) if (r.uid === uid) pending.delete(state);
    run("DELETE FROM linkedin_accounts WHERE uid=?", uid);
    res.json(status(uid));
  });
  app.post(path + "/cancel", auth, (req, res) => {
    const uid = req.user.id;
    const result = run(
      "DELETE FROM linkedin_posts WHERE uid=? AND id=? AND state='scheduled'",
      uid,
      String(req.body.id),
    );
    check(
      result.changes,
      "That post is no longer scheduled. Refresh to check its status.",
      409,
    );
    res.json(status(uid));
  });

  async function send(id) {
    const now = Date.now();
    // One atomic claim, shared by immediate publishing and the durable queue.
    const post = one(
      "UPDATE linkedin_posts SET state='sending',changed=? WHERE id=? AND state='scheduled' AND due<=? RETURNING *",
      now,
      id,
      now,
    );
    if (!post) return;
    const { uid, member, author, body, ref, link } = post;
    const job = listing(uid, ref),
      user = one("SELECT * FROM users WHERE id=?", uid);
    const row = account(uid);
    let outcome;
    if (!job || job.id !== post.job || job.created + JOB_LIFETIME <= now) {
      outcome = { state: "failed", detail: "This job has closed or expired." };
    } else if (!isPro(user)) {
      outcome = {
        state: "failed",
        detail: "An active recruiter plan is required.",
      };
    } else if (
      !ready ||
      row?.member !== member ||
      row.expires <= now ||
      !JSON.parse(row.targets).some((t) => t.urn === author)
    ) {
      outcome = {
        state: "failed",
        detail: "Reconnect LinkedIn and check the publishing account.",
      };
    } else {
      let token;
      try {
        token = unseal(key, aad(uid, member), row.secret);
      } catch {
        outcome = {
          state: "failed",
          detail: "Reconnect LinkedIn to restore access.",
        };
      }
      if (token) {
        try {
          outcome = await provider.publish(
            token,
            author,
            linkedInText(body, link),
          );
        } catch {
          outcome = { state: "unknown", detail: unknown };
        }
      }
    }
    run(
      "UPDATE linkedin_posts SET state=?,changed=?,detail=?,remote=? WHERE id=? AND state='sending'",
      outcome.state,
      Date.now(),
      outcome.detail || null,
      outcome.remote || null,
      id,
    );
  }
  app.post(path + "/post", auth, pro, limit, async (req, res) => {
    available();
    const uid = req.user.id,
      { ref, author, body, schedule } = req.body;
    check(typeof ref === "string", "Choose a job.");
    const job = listing(uid, ref),
      now = Date.now();
    check(
      job && job.created + JOB_LIFETIME > now,
      "Choose an active job you own.",
      404,
    );
    const row = account(uid);
    const target = row && JSON.parse(row.targets).find((t) => t.urn === author);
    check(target, "Connect a LinkedIn profile or Page first.", 403);
    const link = jobsOrigin + "/j/" + job.shareKey;
    check(
      typeof body === "string" &&
        body.trim() &&
        linkedInText(body, link).length <= 3000,
      "Enter a post of up to 3,000 characters including the job link.",
    );
    const later = schedule !== null;
    const due = later
      ? resolveTime(schedule?.date, schedule?.time, schedule?.zone)
      : now;
    check(
      !later || (due && due > now),
      "Choose a valid future time and time zone.",
    );
    check(
      due < job.created + JOB_LIFETIME,
      "This job will expire before the scheduled time.",
    );
    check(
      due < row.expires,
      "Reconnect LinkedIn before scheduling that far ahead.",
    );
    const id = nonce();
    const added = run(
      `INSERT INTO linkedin_posts(id,uid,job,ref,member,author,authorName,body,link,due,zone,state,changed)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,'scheduled',?)
        ON CONFLICT(job) DO UPDATE SET id=excluded.id,member=excluded.member,author=excluded.author,
        authorName=excluded.authorName,body=excluded.body,link=excluded.link,due=excluded.due,zone=excluded.zone,
        state='scheduled',changed=excluded.changed,detail=NULL,remote=NULL WHERE linkedin_posts.state='failed'`,
      id,
      uid,
      job.id,
      ref,
      row.member,
      author,
      target.name,
      body.trim(),
      link,
      due,
      later ? schedule.zone : "UTC",
      now,
    );
    check(
      added.changes,
      "This job already has a LinkedIn post. Check its status before continuing.",
      409,
    );
    if (!later) await send(id);
    res.json(status(uid));
  });
  return async function processLinkedIn() {
    // If the process stopped after sending, never blindly re-post.
    run(
      "UPDATE linkedin_posts SET state='unknown',detail=? WHERE state='sending' AND changed<?",
      unknown,
      Date.now() - 120000,
    );
    const due = all(
      "SELECT id FROM linkedin_posts WHERE state='scheduled' AND due<=? ORDER BY due LIMIT 8",
      Date.now(),
    );
    await Promise.all(due.map(({ id }) => send(id)));
  };
}
