import { jobForReader } from "./job-preview.js";

export function installReviews({
  app,
  db,
  auth,
  one,
  all,
  run,
  check,
  clean,
  rateLimit,
  reviewsEnabled = () => true,
}) {
  db.exec(`
CREATE TABLE IF NOT EXISTS reviews(
 id INTEGER PRIMARY KEY,company TEXT COLLATE NOCASE,uid TEXT REFERENCES users ON DELETE CASCADE,
 rating INTEGER,title TEXT,employment TEXT,role TEXT,pros TEXT,cons TEXT,advice TEXT,recommend INTEGER,updated INTEGER,
 UNIQUE(company,uid));
CREATE TABLE IF NOT EXISTS review_flags(review INTEGER REFERENCES reviews ON DELETE CASCADE,uid TEXT REFERENCES users ON DELETE CASCADE,reason TEXT,PRIMARY KEY(review,uid));
CREATE INDEX IF NOT EXISTS company_jobs ON jobs(company COLLATE NOCASE,active);
`);
  const categories = ["balance", "pay", "growth", "management"];
  const columns = all("PRAGMA table_info(reviews)").map((x) => x.name);
  for (const key of categories)
    if (!columns.includes(key))
      db.exec(
        "ALTER TABLE reviews ADD COLUMN " +
          key +
          " INTEGER CHECK(" +
          key +
          " BETWEEN 1 AND 5)",
      );
  const base = `WITH companies AS (
 SELECT company COLLATE NOCASE company FROM jobs WHERE owner IS NOT NULL OR sourceKey IS NOT NULL
 UNION SELECT company FROM reviews
), employers AS (
 SELECT company COLLATE NOCASE company, sum(active) openings,max(sourceKey) sourceKey FROM jobs GROUP BY company COLLATE NOCASE
), ratings AS (
 SELECT company, round(avg(rating),1) score,count(*) reviews,round(avg(recommend)*100) recommended FROM reviews GROUP BY company
)
SELECT c.company,e.sourceKey,coalesce(e.openings,0) openings,r.score,coalesce(r.reviews,0) reviews,r.recommended FROM companies c LEFT JOIN employers e USING(company) LEFT JOIN ratings r USING(company)`;
  const lookup = (name) =>
    one(base + " WHERE c.company=? COLLATE NOCASE", name);
  app.get("/api/companies", (req, res) => {
    const q = String(req.query.q || "")
      .trim()
      .toLowerCase()
      .slice(0, 120);
    res.json(
      all(
        base +
          " WHERE instr(lower(c.company),?)>0 ORDER BY openings DESC,c.company",
        q,
      ),
    );
  });
  app.get("/api/company", (req, res) => {
    const name = clean(req.query.name);
    const company = lookup(name);
    check(company, "Company unavailable", 404);
    const uid = req.user?.id || "";
    const locations = all(
      "SELECT location,count(*) n FROM jobs WHERE company=? COLLATE NOCASE AND active=1 GROUP BY location ORDER BY n DESC LIMIT 5",
      name,
    );
    const jobs = uid ? all(
      "SELECT * FROM jobs WHERE company=? COLLATE NOCASE AND active=1 ORDER BY created DESC LIMIT 6",
      name,
    ).map(job => jobForReader(job,req.user)) : [];
    const reviews = all(
      "SELECT id,balance,pay,growth,management,rating,title,role,employment,pros,cons,advice,recommend,updated,uid=? mine,exists(SELECT 1 FROM review_flags WHERE review=reviews.id AND uid=?) flagged FROM reviews WHERE company=? ORDER BY mine DESC,updated DESC",
      uid,
      uid,
      name,
    );
    const workplaces = all(
      "SELECT mode,count(*) n FROM jobs WHERE company=? COLLATE NOCASE AND active=1 GROUP BY mode ORDER BY n DESC",
      name,
    );
    res.json({
      ...company,
      jobs: jobs.map((j) => ({ ...j, owner: j.owner ? 1 : null })),
      locations,
      workplaces,
      reviewsList: reviews,
    });
  });
  const limit = rateLimit({ windowMs: 60000, limit: 20 });
  app.post("/api/review", auth, limit, (req, res) => {
    const b = req.body,
      uid = req.user.id,
      company = lookup(clean(b.company))?.company;
    check(company, "Choose a listed company.");
    if (b.remove) {
      run("DELETE FROM reviews WHERE company=? AND uid=?", company, uid);
      return res.json({});
    }
    check(
      reviewsEnabled(),
      "Company reviews are temporarily paused by an administrator.",
      503,
    );
    check(
      !one(
        "SELECT 1 FROM recruiters WHERE id=? AND company=? COLLATE NOCASE",
        uid,
        company,
      ),
      "Recruiters cannot review their own company.",
    );
    check(
      [1, 2, 3, 4, 5].includes(b.rating) &&
        ["Current employee", "Former employee"].includes(b.employment) &&
        typeof b.recommend === "boolean" &&
        b.confirmed === true,
      "Confirm your experience and select a rating.",
    );
    const scores = categories.map((key) => {
      if (b[key] == null || b[key] === "") return null;
      check(
        /^[1-5]$/.test(String(b[key])),
        "Choose a rating between one and five.",
      );
      return Number(b[key]);
    });
    const fields = [
      clean(b.title, 100),
      clean(b.role, 80),
      clean(b.pros, 1800),
      clean(b.cons, 1800),
      String(b.advice || "")
        .trim()
        .slice(0, 1000),
    ];
    check(
      !fields.some((s) => /\S+@\S+\.\S+|https?:\/\/|\d{8,}/i.test(s)),
      "Please remove contact details and links.",
    );
    run(
      `INSERT INTO reviews(company,uid,rating,employment,recommend,updated,title,role,pros,cons,advice,balance,pay,growth,management) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
 ON CONFLICT(company,uid) DO UPDATE SET rating=excluded.rating,employment=excluded.employment,recommend=excluded.recommend,updated=excluded.updated,title=excluded.title,role=excluded.role,pros=excluded.pros,cons=excluded.cons,advice=excluded.advice,balance=excluded.balance,pay=excluded.pay,growth=excluded.growth,management=excluded.management`,
      company,
      uid,
      b.rating,
      b.employment,
      Number(b.recommend),
      Date.now(),
      ...fields,
      ...scores,
    );
    res.json({});
  });
  app.post("/api/report-review", auth, limit, (req, res) => {
    check(Number.isSafeInteger(req.body?.id), "Review unavailable");
    check(
      one(
        "SELECT id FROM reviews WHERE id=? AND uid!=?",
        req.body.id,
        req.user.id,
      ),
      "Review unavailable",
    );
    run(
      "INSERT OR IGNORE INTO review_flags VALUES(?,?,?)",
      req.body.id,
      req.user.id,
      clean(req.body.reason, 400),
    );
    res.json({});
  });
}
