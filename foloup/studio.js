import { randomBytes } from "node:crypto";
import { interviewers, questionsFrom } from "./plan.js";
import { draftQuestions } from "./generator.js";
import { questionReport } from "../interview.js";
import { speechAvailable } from "../speech.js";
import { demoCompany } from "../company-sample.js";

const key = () => randomBytes(24).toString("hex");
const day = 86400000;
export function installStudio({
  app,
  db,
  auth,
  pro,
  one,
  all,
  run,
  check,
  clean,
  rateLimit,
  demo,
  env,
  isPro,
}) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS voice_interviews(id TEXT PRIMARY KEY,owner TEXT REFERENCES users(id) ON DELETE CASCADE,preview TEXT,company TEXT NOT NULL,name TEXT NOT NULL,description TEXT NOT NULL,interviewer TEXT NOT NULL,questions TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,created INTEGER NOT NULL,expires INTEGER NOT NULL,CHECK((owner IS NULL)!=(preview IS NULL)));" +
      "CREATE INDEX IF NOT EXISTS voice_owner ON voice_interviews(owner,preview);" +
      "CREATE TABLE IF NOT EXISTS voice_responses(id TEXT PRIMARY KEY,interview TEXT NOT NULL REFERENCES voice_interviews(id) ON DELETE CASCADE,name TEXT NOT NULL,email TEXT NOT NULL,report TEXT NOT NULL,covered INTEGER NOT NULL,created INTEGER NOT NULL,reviewed INTEGER NOT NULL DEFAULT 0,UNIQUE(interview,email));",
  );
  const rate = rateLimit({ windowMs: 60000, limit: 35 });
  const purge = () =>
    run("DELETE FROM voice_interviews WHERE expires<=?", Date.now());
  purge();
  setInterval(purge, 60000).unref();
  // Local previews have a separate, browser-specific scope. They never use a
  // client-supplied account ID or join the production recruiter workspace.
  const recruiter = [
    ...(demo ? [] : [auth, pro]),
    (req, res, next) => {
      if (isPro(req.user)) req.scope = [req.user.id, null];
      else {
        check(demo, "Sign in as a recruiter.", 403);
        const value = /^[a-f0-9]{48}$/.test(req.cookies.hpStudio || "")
          ? req.cookies.hpStudio
          : key();
        res.cookie("hpStudio", value, {
          path: "/api/studio",
          httpOnly: true,
          sameSite: "strict",
          maxAge: day,
        });
        req.scope = [null, value];
      }
      next();
    },
  ];
  const own = (req) => {
    const interview = one(
      "SELECT * FROM voice_interviews WHERE id=? AND owner IS ? AND preview IS ? AND expires>?",
      req.params.id,
      ...req.scope,
      Date.now(),
    );
    check(interview, "Interview unavailable.", 404);
    return interview;
  };
  function available(id) {
    const record = one(
      "SELECT * FROM voice_interviews WHERE id=? AND active=1 AND expires>?",
      id,
      Date.now(),
    );
    check(
      record &&
        (record.owner
          ? isPro(one("SELECT id,until FROM users WHERE id=?", record.owner))
          : demo),
      "This interview is closed or the link has expired.",
      404,
    );
    return record;
  }
  function details(row) {
    const {
      id,
      name,
      company,
      description,
      interviewer,
      questions,
      active,
      created,
      expires,
    } = row;
    return {
      id,
      name,
      company,
      description,
      interviewer,
      questions: JSON.parse(questions),
      active,
      created,
      expires,
    };
  }
  app.get("/api/studio", ...recruiter, (req, res) => {
    const interviews = all(
      "SELECT v.*,count(r.id) AS responses,coalesce(sum(1-r.reviewed),0) AS unread FROM voice_interviews v LEFT JOIN voice_responses r ON r.interview=v.id WHERE v.owner IS ? AND v.preview IS ? AND v.expires>? GROUP BY v.id ORDER BY v.created DESC",
      ...req.scope,
      Date.now(),
    );
    res.json({
      interviews: interviews.map((r) => ({
        ...details(r),
        responses: r.responses,
        unread: r.unread,
      })),
      hosted: !!(env.OPENAI_API_KEY && req.scope[0]),
    });
  });
  app.post("/api/studio/draft", ...recruiter, rate, async (req, res) => {
    check(
      !req.body?.hosted || req.scope[0],
      "Hosted generation requires a hiring account.",
      403,
    );
    res.json(await draftQuestions(req.body || {}, env, check, clean));
  });
  app.post("/api/studio", ...recruiter, rate, (req, res) => {
    const { name, description, interviewer, questions } = req.body || {};
    check(
      typeof interviewer === "string" &&
        Object.hasOwn(interviewers, interviewer),
      "Select an interviewer.",
    );
    let list;
    try {
      list = questionsFrom(questions);
    } catch (error) {
      check(false, error.message);
    }
    const [owner] = req.scope;
    check(
      one(
        "SELECT count(*) AS n FROM voice_interviews WHERE owner IS ? AND preview IS ?",
        ...req.scope,
      ).n < 100,
      "Remove an old interview to create a new one.",
    );
    const company = owner
      ? one("SELECT company FROM recruiters WHERE id=?", owner).company
      : demoCompany.company;
    const id = key(),
      created = Date.now();
    run(
      "INSERT INTO voice_interviews(id,owner,preview,company,name,description,interviewer,questions,created,expires) VALUES(?,?,?,?,?,?,?,?,?,?)",
      id,
      ...req.scope,
      company,
      clean(name),
      clean(description, 500),
      interviewer,
      JSON.stringify(list),
      created,
      created + day * (demo ? 1 : 30),
    );
    res.json({ id });
  });
  app.get("/api/studio/:id", ...recruiter, (req, res) => {
    const item = own(req);
    const responses = all(
      "SELECT id,name,email,covered,created,reviewed FROM voice_responses WHERE interview=? ORDER BY created DESC",
      item.id,
    );
    res.json({ interview: details(item), responses });
  });
  app.post("/api/studio/:id", ...recruiter, (req, res) => {
    const item = own(req);
    if (req.body?.remove === true)
      run("DELETE FROM voice_interviews WHERE id=?", item.id);
    else {
      check(
        typeof req.body?.active === "boolean",
        "Select an interview status.",
      );
      run(
        "UPDATE voice_interviews SET active=? WHERE id=?",
        Number(req.body.active),
        item.id,
      );
    }
    res.json({ ok: true });
  });
  app.get("/api/studio/:id/response/:ref", ...recruiter, (req, res) => {
    const row = one(
      "SELECT report FROM voice_responses WHERE interview=? AND id=?",
      own(req).id,
      req.params.ref,
    );
    check(row, "Response unavailable.", 404);
    res.json({ report: JSON.parse(row.report) });
  });
  app.post("/api/studio/:id/response/:ref", ...recruiter, (req, res) => {
    const item = own(req);
    if (req.body?.remove === true)
      run(
        "DELETE FROM voice_responses WHERE interview=? AND id=?",
        item.id,
        req.params.ref,
      );
    else
      run(
        "UPDATE voice_responses SET reviewed=1 WHERE interview=? AND id=?",
        item.id,
        req.params.ref,
      );
    res.json({ ok: true });
  });

  app.get("/api/voice/:id", (req, res) => {
    res.json({
      interview: details(available(req.params.id)),
      speech: speechAvailable,
      demo,
    });
  });
  const read = (question, answers) => {
    check(
      question &&
        Array.isArray(answers) &&
        answers.length > 0 &&
        answers.length <= 1 + question.follow_up_count,
      "Check your answers.",
    );
    return answers.map((a) => clean(a, 1600));
  };
  let active = 0;
  for (const operation of ["turn", "submit"])
    app.post("/api/voice/:id/" + operation, rate, async (req, res) => {
      const id = req.params.id,
        item = details(available(id));
      const { index, answers, consent, name, email } = req.body || {};
      check(consent === true, "Confirm your permission before proceeding.");
      check(
        active < 3,
        "Interview review is busy. Try again in a moment.",
        429,
      );
      active++;
      try {
        if (operation === "turn") {
          check(Number.isInteger(index), "Choose a question.");
          const question = item.questions[index];
          const { next } = await questionReport(
            question,
            read(question, answers),
          );
          return res.json({ next });
        }
        const candidate = clean(name, 100),
          contact = clean(email, 254).toLowerCase();
        check(
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact),
          "Enter a valid contact email.",
        );
        check(
          Array.isArray(answers) && answers.length === item.questions.length,
          "Complete every main question.",
        );
        const replies = item.questions.map((q, i) => read(q, answers[i]));
        const report = [];
        for (const [i, q] of item.questions.entries()) {
          report.push(await questionReport(q, replies[i]));
        }
        available(id);
        check(
          one("SELECT count(*) AS n FROM voice_responses WHERE interview=?", id)
            .n < 500,
          "This interview is no longer accepting responses.",
          409,
        );
        const covered = report.reduce((total, q) => total + q.covered, 0);
        const saved = run(
          "INSERT OR IGNORE INTO voice_responses(id,interview,name,email,report,covered,created) VALUES(?,?,?,?,?,?,?)",
          key(),
          id,
          candidate,
          contact,
          JSON.stringify(report),
          covered,
          Date.now(),
        );
        check(
          saved.changes,
          "This email has already submitted an interview.",
          409,
        );
        res.json({ ok: true });
      } finally {
        active--;
      }
    });
  const inviteAccess = (req, res, next) => {
    available(req.params.id);
    next();
  };
  return { inviteAccess, studioAccess: recruiter };
}
