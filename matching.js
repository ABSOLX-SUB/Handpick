// Match job skills to documented work skills only. Identity, geography and other personal fields never enter the model.
import { encodeTexts } from "./local-model.js";
import { annotate } from "./fit.js";
import { createHash } from "node:crypto";
import { candidates, roles } from "./company-sample.js";
import { aiReview, readCVs, skillTerms } from "./cv-reader.js";
const skills =
  `Figma|Design systems|UX design|UI design|Visual design|User research|Usability testing|User interviews|Wireframing|Prototyping|Accessibility|Photoshop|Illustrator|Branding|React|Angular|Vue|TypeScript|JavaScript|HTML|CSS|Node.js|Java|C++|C#|PHP|Python|Ruby|Scala|Rust|Go programming|Swift|Kotlin|Android|iOS|Flutter|Git|SQL|MySQL|PostgreSQL|MongoDB|Docker|Kubernetes|AWS|Azure|Google Cloud|DevOps|CI/CD|Linux|Software development|Software engineering|Testing|Unit testing|QA|Automation|Security|REST APIs|Excel|Power BI|Tableau|Data analysis|Analytics|Google Analytics|Statistics|Machine learning|Deep learning|Data visualization|Forecasting|BIM|Architecture|AutoCAD|Revit|Civil engineering|Mechanical engineering|Construction|Project management|Agile|Scrum|Product management|Leadership|Team management|Communication|Customer service|Customer support|Technical support|Sales|CRM|Marketing|SEO|Social media|Copywriting|Content writing|Digital marketing|Email marketing|Market research|Negotiation|Budgeting|QuickBooks|Accounting|Bookkeeping|Financial reporting|Payroll|Auditing|Finance|Recruitment|Human resources|Training|Procurement|Inventory management|Supply chain|Logistics|Operations|Administration|Hospitality|Guest relations|Front office|Housekeeping|Food safety|Food preparation|Bartending|Food and beverage|Reservations|Restaurant management|Hotel management|Event planning|Cash handling|Teaching|Nursing|Patient care|Laboratory testing|Product design|Interaction design|UX writing|Usability research|Design thinking|Sketch|Adobe XD|After Effects|Premiere Pro|Video editing|Graphic design|Motion graphics|Canva|Web design|A/B testing|SCSS|Next.js|Express.js|Spring Boot|Django|FastAPI|Golang|.NET|Laravel|Jira|Tailwind CSS|GraphQL|SAP|ERP|Pandas|NumPy|PyTorch|TensorFlow|Research|GCP|Web development|WordPress|Shopify|Salesforce|Customer experience|Risk management|Restaurant service|Barista|Cashier|Reception|Reservations management|Food service|Catering|Pastry|Welding|Plumbing|Driving|Electrical engineering|Inventory control|Warehousing|Export documentation|Lean manufacturing|Quality control|Quantity surveying|Cost estimation|Microsoft Office|Business analysis|Public speaking|Brand management|Operations management|Account management|Customer relations`.split(
    "|",
  );
const aliases = {
  "react.js": "React",
  reactjs: "React",
  nodejs: "Node.js",
  js: "JavaScript",
  ts: "TypeScript",
  "ms excel": "Excel",
  "microsoft excel": "Excel",
  powerbi: "Power BI",
  "rest api": "REST APIs",
  "seo optimization": "SEO",
  "search engine optimization": "SEO",
  "quality assurance": "QA",
  "human resource management": "Human resources",
  hr: "Human resources",
  "amazon web services": "AWS",
  "user experience design": "UX design",
  "user interface design": "UI design",
  "ux research": "User research",
  prototypes: "Prototyping",
  "customer relationship management": "CRM",
  "social media marketing": "Social media",
};
export const labels = new Map([
  ...skills.map((s) => [s.toLowerCase(), s]),
  ...Object.entries(aliases),
]);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const pattern = new RegExp(
  "(?<![a-z0-9])(" +
    [...labels.keys()]
      .sort((a, b) => b.length - a.length)
      .map(esc)
      .join("|") +
    ")(?![a-z0-9])",
  "gi",
);
export function extract(text) {
  const clean = String(text || "")
    .replace(/https?:\/\/\S+|\S+@\S+/gi, " ")
    .replace(/\s+/g, " ");
  return [
    ...new Set(
      Array.from(clean.matchAll(pattern), (m) =>
        labels.get(m[0].toLowerCase()),
      ),
    ),
  ];
}
const vectors = new Map();
async function embed(terms) {
  const remaining = [...new Set(terms)].filter((t) => !vectors.has(t));
  if (!remaining.length) return;
  for (let i = 0; i < remaining.length; i += 24) {
    const batch = remaining.slice(i, i + 24);
    const encoded = await encodeTexts(batch);
    encoded.forEach((v, k) => vectors.set(batch[k], v));
  }
}
const similarity = (a, b) =>
  vectors.get(a).reduce((sum, x, i) => sum + x * vectors.get(b)[i], 0);
export async function compare(job, docs, requirements = extract(job.skills)) {
  if (!requirements.length)
    return {
      requirements,
      rows: docs.map((d) => ({
        id: d.id,
        status: d.status,
        matches: [],
        related: [],
        missing: [],
      })),
    };
  await embed([...requirements, ...docs.flatMap((d) => d.terms)]);
  const rows = docs.map((d) => {
    const matches = requirements.filter((s) => d.terms.includes(s)),
      missing = requirements.filter((s) => !matches.includes(s));
    const related = [];
    const available = d.terms.filter((s) => !matches.includes(s));
    for (const skill of missing) {
      let best = null,
        score = 0.58;
      for (const term of available) {
        const sim = similarity(skill, term);
        if (sim > score) {
          best = term;
          score = sim;
        }
      }
      if (best) {
        related.push({ skill, evidence: best });
        available.splice(available.indexOf(best), 1);
      }
    }
    return {
      id: d.id,
      status: d.status,
      matches,
      missing,
      related,
      fromPDF: matches.filter((s) => d.pdfTerms?.includes(s)),
    };
  });
  rows.sort(
    (a, b) =>
      b.matches.length - a.matches.length ||
      b.related.length - a.related.length,
  );
  return { rows, requirements };
}
// Reuse just the recognized terms for unchanged PDFs across jobs. Never cache PDF text or identities.
const termCache = new Map();
export async function readPDF(bytes) {
  const key = createHash("sha256").update(bytes).digest("hex");
  if (termCache.has(key)) return termCache.get(key);
  const { text, ...result } = await parsePDF(bytes);
  if (termCache.size >= 4096) termCache.delete(termCache.keys().next().value);
  termCache.set(key, result);
  return result;
}
async function parsePDF(bytes) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
    isEvalSupported: false,
    disableFontFace: true,
    verbosity: 0,
  });
  try {
    const doc = await task.promise;
    let text = "";
    for (let i = 1; i <= Math.min(40, doc.numPages); i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      text += " " + content.items.map((t) => t.str || "").join(" ");
      page.cleanup();
    }
    return {
      text,
      terms: extract(text),
      status:
        text.trim().length < 20
          ? "PDF needs manual review"
          : doc.numPages > 40
            ? "First 40 pages only"
            : "PDF + profile",
    };
  } finally {
    await task.destroy();
  }
}
export function installMatching({
  app,
  one,
  all,
  auth,
  pro,
  check,
  demo,
  rateLimit,
  env,
  isAiReview = () => aiReview(env, demo),
}) {
  const limit = rateLimit({ windowMs: 60000, limit: 16 });
  app.post("/api/demo-match", limit, async (req, res) => {
    check(demo, "Preview unavailable", 404);
    const role =
      roles.find((j) => j.id === req.body.job) ||
      (typeof req.body.skills === "string" &&
        req.body.skills.length <= 500 && { skills: req.body.skills, id: -1 });
    check(role, "Select a sample job");
    const docs = candidates
      .filter((p) => req.body.pool === "directory" || p.job === role.id)
      .map((p) => ({
        id: p.id,
        terms: extract(p.skills + " " + p.experience),
        status: "Sample resume",
      }));
    const source =
      role.id === -1
        ? {
            ...role,
            location: String(req.body.location || "").slice(0, 120),
            mode: req.body.mode,
          }
        : role;
    res.json(
      annotate(
        await compare(role, docs),
        new Map(candidates.map((p) => [p.id, p])),
        source,
        req.body.prefs,
        check,
      ),
    );
  });
  const running = new Set();
  app.post("/api/match", auth, pro, limit, async (req, res) => {
    const uid = req.user.id;
    check(!running.has(uid), "A review is already in progress.", 429);
    const job = one(
      "SELECT * FROM jobs WHERE owner=? AND id=?",
      uid,
      Number(req.body.job),
    );
    check(job, "Choose one of your jobs.", 403);
    const directory = req.body.pool === "directory";
    const eligible = () =>
      directory
        ? all(
            "SELECT id,name,role,skills,location,experience,years,expected,currency FROM users WHERE visible=1 AND id!=?",
            uid,
          )
        : all(
            "SELECT id,name,role,skills,location,experience,years,expected,currency FROM users JOIN actions ON uid=id WHERE kind='apply' AND job=?",
            job.id,
          );
    running.add(uid);
    try {
      const docs = [];
      for (const p of eligible()) {
        if (res.destroyed) return;
        const file = one("SELECT pdf FROM files WHERE id=?", p.id);
        let result = { terms: [], status: "Profile only" };
        if (file)
          try {
            result = await readPDF(file.pdf);
          } catch {
            result.status = "PDF needs manual review";
          }
        docs.push({
          id: p.id,
          status: result.status,
          pdfTerms: result.terms,
          terms: [
            ...new Set([
              ...extract(p.skills + " " + (p.experience || "")),
              ...result.terms,
            ]),
          ],
        });
      }
      const hosted = isAiReview();
      let review = await compare(
        job,
        docs,
        hosted ? skillTerms(job.skills) : undefined,
      );
      if (hosted && review.requirements.length) {
        const known = new Map(eligible().map((p) => [p.id, p]));
        const { rows, ai } = await readCVs({
          env,
          owner: uid,
          rows: review.rows,
          required: review.requirements,
          stopped: () => res.destroyed,
          load: async ({ id }) => {
            // Only candidates who agreed are sent to OpenAI.
            const p =
              one("SELECT 1 FROM users WHERE id=? AND aiConsent>0", id) &&
              known.get(id);
            const file = p && one("SELECT pdf FROM files WHERE id=?", id);
            const pdf = file && (await parsePDF(file.pdf).catch(() => null));
            return {
              name: p?.name,
              blocks: p
                ? [
                    ["Profile", [p.skills, p.experience].join("\n")],
                    ["PDF", pdf?.text.slice(0, 55000)],
                  ]
                : [],
            };
          },
        });
        review = {
          ...review,
          ai,
          rows: rows.map((x) => ({
            ...x,
            fromPDF:
              x.proof?.filter((q) => q.source === "PDF").map((q) => q.skill) ??
              x.fromPDF,
          })),
        };
      }
      const current = new Map(eligible().map((p) => [p.id, p]));
      res.json(annotate(review, current, job, req.body.prefs, check));
    } finally {
      running.delete(uid);
    }
  });
}
