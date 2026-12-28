import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { randomBytes, createHash } from "node:crypto";
import { resolve } from "node:path";
import { OAuth2Client } from "google-auth-library";
import { candidates, roles } from "./company-sample.js";
import { annotate, criteria } from "./fit.js";
import { currencies } from "./talent.js";
import { extract, labels } from "./matching.js";
import { aiReview, maxRead, readCVs, skillTerms } from "./cv-reader.js";
const nonce = () => randomBytes(32).toString("base64url");
const digest = (s) => createHash("sha256").update(s).digest("base64url");
const issue = (message, http = 400) =>
  Object.assign(new Error(message), { http });
const maxSize = 5 * 1024 * 1024;
let running = 0;
export async function python(data) {
  const exe =
    process.env.CV_PYTHON ||
    resolve(
      process.platform === "win32"
        ? ".venv/Scripts/python.exe"
        : ".venv/bin/python",
    );
  if (!existsSync(exe))
    throw issue(
      "The CV worker needs Python setup. See the Handpick setup guide.",
      503,
    );
  if (running >= 3)
    throw issue("The CV worker is busy. Try again shortly.", 429);
  running++;
  try {
    return await new Promise((ok, no) => {
      const env = {};
      for (const k of [
        "SystemRoot",
        "PATH",
        "TEMP",
        "TMP",
        "WINDIR",
        "HOME",
        "APPDATA",
        "LOCALAPPDATA",
        "USERPROFILE",
      ])
        if (process.env[k]) env[k] = process.env[k];
      const child = spawn(exe, ["-I", "-X", "utf8", resolve("cv_agent.py")], {
        env: { ...env, TOKENIZERS_PARALLELISM: "false" },
        windowsHide: true,
        timeout: 90000,
        stdio: ["pipe", "pipe", "ignore"],
      });
      let content = "";
      const fail = () =>
        no(
          issue(
            data.action === "database"
              ? "Database unavailable. Check the read-only connection and handpick_cvs view."
              : "CV processing failed. Check the Python environment and file size.",
            503,
          ),
        );
      child.stdout.setEncoding("utf8");
      child.stdout.on("data", (s) => {
        content += s;
        if (content.length > 32000000) child.kill();
      });
      child.on("error", fail);
      child.on("close", (code, signal) => {
        if (code || signal) {
          console.error("CV worker stopped", data.action, code ?? signal);
          return fail();
        }
        try {
          ok(JSON.parse(content));
        } catch {
          fail();
        }
      });
      child.stdin.on("error", () => {});
      child.stdin.end(JSON.stringify(data));
    });
  } finally {
    running--;
  }
}

const types = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
  "text/plain": "txt",
  "application/vnd.google-apps.document": "txt",
};
export async function driveFiles(folder, token, request = fetch) {
  const url = "https://www.googleapis.com/drive/v3/files";
  async function get(s) {
    const r = await request(s, {
      headers: { Authorization: "Bearer " + token },
      redirect: "error",
      signal: AbortSignal.timeout(16000),
    });
    if (!r.ok)
      throw issue(
        "Drive could not access that folder or one of its files. Check sharing permissions.",
      );
    return r;
  }
  const q =
    "'" +
    folder +
    "' in parents and trashed=false and (" +
    Object.keys(types)
      .map((t) => "mimeType='" + t + "'")
      .join(" or ") +
    ")";
  const params = new URLSearchParams({
    q,
    fields: "nextPageToken,files(id,name,mimeType,size)",
    orderBy: "modifiedTime desc",
    pageSize: 26,
    includeItemsFromAllDrives: true,
    supportsAllDrives: true,
  });
  const list = await (await get(url + "?" + params)).json();
  const files = list.files || [],
    records = [];
  let bytes = 0;
  for (const f of files.slice(0, 25)) {
    const row = { label: f.name.slice(0, 120), kind: types[f.mimeType] };
    records.push(row);
    if (Number(f.size) > maxSize) continue;
    const exportDoc = f.mimeType === "application/vnd.google-apps.document";
    const r = await get(
      url +
        "/" +
        encodeURIComponent(f.id) +
        (exportDoc
          ? "/export?mimeType=text%2Fplain"
          : "?alt=media&supportsAllDrives=true"),
    );
    const chunks = [];
    let size = 0;
    for await (const c of r.body) {
      size += c.length;
      bytes += c.length;
      if (size > maxSize) break;
      chunks.push(c);
    }
    if (bytes > 25 * 1024 * 1024)
      throw issue("Use a smaller Drive folder, up to 25 MB per review.");
    if (size <= maxSize && size)
      row.file = Buffer.concat(chunks).toString("base64");
  }
  return { records, more: !!list.nextPageToken || files.length > 25 };
}

function databaseConfig(uid) {
  if (!process.env.CV_SOURCES_FILE || !uid) return null;
  try {
    const entries = JSON.parse(
      readFileSync(process.env.CV_SOURCES_FILE, "utf8").replace(/^\uFEFF/, ""),
    );
    const item = entries.find((x) => x.recruiterId === uid);
    if (item?.type === "postgres" && item.dsnEnv && process.env[item.dsnEnv])
      return { type: "postgres", dsn: process.env[item.dsnEnv] };
    if (item?.type === "sqlite" && item.path)
      return { type: "sqlite", path: item.path };
  } catch {}
  return null;
}
function sampleCV(person) {
  return [
    "Current role: " + person.role,
    "Location: " + person.location,
    "Total experience: " + person.years + " years",
    "Expected monthly salary: " + person.currency + " " + person.expected,
    person.skills,
    person.experience,
  ].join("\n");
}

// Only the comparison is overridden. The server still selects the recruiter's
// own job and enforces the original pool permissions.
function reviewPreferences(job, input, check) {
  check(
    input && typeof input === "object" && !Array.isArray(input),
    "Invalid comparison criteria.",
  );
  const mode = input.mode ?? job.mode ?? "On-site";
  check(["Remote", "On-site", "Hybrid"].includes(mode), "Choose a work mode.");
  const location = input.location ?? job.location ?? "";
  check(
    typeof location === "string" && location.length <= 120,
    "Use a city and country of up to 120 characters.",
  );
  const prefs = criteria(
    { ...job, ...input, ...(mode === "Remote" && { radius: null }) },
    check,
  );
  prefs.location = mode === "Remote" ? "" : location.trim();
  prefs.mode = mode;
  check(
    !prefs.radius || prefs.location,
    "Enter a job location for the radius or clear the radius.",
  );
  return prefs;
}

function applyFacts(person, row) {
  const { years, pay, location, position } = row.facts;
  const candidate = { ...person };
  if (candidate.years == null && years) {
    candidate.years = years.value;
    candidate.minimumOnly = /\d\s*\+/.test(years.quote);
  }
  if (
    candidate.expected == null &&
    pay &&
    currencies.includes(pay.value.currency)
  ) {
    Object.assign(candidate, pay.value);
  }
  if (!candidate.location && location) candidate.location = location.value;
  if (position && candidate.sourceName) candidate.role = position.value;
  return candidate;
}

function compareReview(a, b) {
  return (
    b.matches.length - a.matches.length ||
    (b.proven || 0) - (a.proven || 0) ||
    b.met - a.met ||
    b.extras.length - a.extras.length ||
    b.related.length - a.related.length
  );
}

export function installCV({
  app,
  auth,
  pro,
  all,
  one,
  check,
  demo,
  rateLimit,
  base,
  env,
  isAiReview = () => aiReview(env, demo),
}) {
  const imports = new Map(),
    pending = new Map();
  const clientId = env.DRIVE_CLIENT_ID || env.GOOGLE_CLIENT_ID;
  const secret = env.DRIVE_CLIENT_SECRET || env.GOOGLE_CLIENT_SECRET;
  const client = () =>
    new OAuth2Client(clientId, secret, base + "/api/cv/drive-return");
  const owner = (req) =>
    digest(
      (req.user?.id || "preview") +
        ":" +
        (req.cookies.hp || req.cookies.cvtab || ""),
    );
  const preview = (req) => demo && req.body?.preview === true;
  function guard(req, res, next) {
    if (preview(req)) {
      if (!req.cookies.hp && !req.cookies.cvtab) {
        req.cookies.cvtab = nonce();
        res.cookie("cvtab", req.cookies.cvtab, {
          httpOnly: true,
          sameSite: "lax",
          secure: base.startsWith("https:"),
        });
      }
      return next();
    }
    auth(req, res, () => pro(req, res, next));
  }
  const cleanExpired = () => {
    for (const store of [imports, pending])
      for (const [key, value] of store)
        if (value.until <= Date.now()) store.delete(key);
  };
  setInterval(cleanExpired, 60000).unref();
  function save(req, source, data) {
    cleanExpired();
    check(data.records.length, "No supported CVs were found.");
    const id = nonce(),
      until = Date.now() + 1800000;
    const records = data.records.map((r) => ({
      ...r,
      id: nonce(),
      status: r.blocks?.some((b) => b[1]?.trim())
        ? r.status
        : "Manual review needed",
    }));
    const size = Buffer.byteLength(JSON.stringify(records));
    check(
      size + [...imports.values()].reduce((n, v) => n + v.size, 0) <=
        96 * 1024 * 1024,
      "CV workspace is full. Clear an import and try again.",
      429,
    );
    imports.set(id, { owner: owner(req), until, source, records, size });
    return {
      id,
      source,
      count: records.length,
      more: !!data.more,
      until,
      manual: records.filter((r) => r.status === "Manual review needed").length,
    };
  }
  function load(req, id) {
    const data = imports.get(id);
    check(
      data && data.owner === owner(req) && data.until > Date.now(),
      "This import expired or is unavailable. Connect the source again.",
      404,
    );
    return data;
  }
  const limit = rateLimit({ windowMs: 60000, limit: 60 });
  app.post("/api/cv/options", guard, (req, res) =>
    res.json({
      drive: !!(clientId && secret) && !demo,
      database: databaseConfig(req.user?.id)?.type || null,
      example: demo,
      ai: isAiReview(),
      account: req.user?.id,
    }),
  );
  app.post("/api/cv/clear", guard, (req, res) => {
    for (const id of Array.isArray(req.body.ids)
      ? req.body.ids.slice(0, 25)
      : [])
      if (imports.get(id)?.owner === owner(req)) imports.delete(id);
    res.json({});
  });
  app.post("/api/cv/upload", guard, limit, async (req, res) => {
    const { label, file } = req.body,
      kind = String(label).split(".").pop().toLowerCase();
    check(
      typeof label === "string" &&
        ["pdf", "docx", "txt"].includes(kind) &&
        typeof file === "string" &&
        file.length &&
        Buffer.byteLength(file, "base64") <= maxSize,
      "Choose a PDF, DOCX or TXT file up to 5 MB.",
    );
    const data = await python({
      action: "extract",
      records: [{ label: label.slice(0, 120), kind, file }],
    });
    res.json(save(req, "upload", data));
  });
  app.post("/api/cv/database", guard, limit, async (req, res) => {
    const config = demo
      ? {
          type: "sample",
          rows: candidates.slice(0, 6).map((c, i) => [i, c.name, sampleCV(c)]),
        }
      : databaseConfig(req.user.id);
    check(
      config,
      "An administrator must configure your read-only database connection.",
      409,
    );
    res.json(
      save(req, "database", await python({ action: "database", config })),
    );
  });
  app.post("/api/cv/drive", guard, limit, async (req, res) => {
    if (demo) {
      const records = candidates.slice(0, 4).map((p) => ({
        label: p.name + ".txt",
        kind: "txt",
        file: Buffer.from(sampleCV(p)).toString("base64"),
      }));
      return res.json(
        save(req, "drive", await python({ action: "extract", records })),
      );
    }
    check(clientId && secret, "Google Drive is not configured.", 503);
    const folder = String(req.body.folder || "")
      .trim()
      .match(
        /^(?:https:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/)?([\w-]{10,150})(?:[?#].*)?$/,
      )?.[1];
    check(folder, "Paste a Google Drive folder link or folder ID.");
    const state = nonce(),
      verifier = nonce();
    pending.set(state, {
      owner: owner(req),
      folder,
      verifier,
      until: Date.now() + 600000,
    });
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: base + "/api/cv/drive-return",
      scope: "https://www.googleapis.com/auth/drive.readonly",
      response_type: "code",
      access_type: "online",
      prompt: "select_account",
      state,
      code_challenge: digest(verifier),
      code_challenge_method: "S256",
    });
    res.json({
      url: "https://accounts.google.com/o/oauth2/v2/auth?" + params,
      state,
    });
  });
  app.post("/api/cv/drive-cancel", auth, pro, (req, res) => {
    const state = req.body.state;
    const entry = pending.get(state);
    if (entry && entry.owner === owner(req)) {
      pending.delete(state);
      if (entry.result) imports.delete(entry.result.id);
    }
    res.json({});
  });
  app.get("/api/cv/drive-return", auth, pro, async (req, res) => {
    const { state, code } = req.query,
      entry = pending.get(state);
    check(
      !demo &&
        entry &&
        entry.owner === owner(req) &&
        entry.until > Date.now() &&
        !entry.started,
      "This connection has expired.",
      403,
    );
    entry.started = true;
    try {
      if (!code) throw issue("Google Drive connection canceled.");
      const { tokens } = await client().getToken({
        code,
        codeVerifier: entry.verifier,
      });
      const stillActive = () =>
        check(
          pending.get(state) === entry && entry.until > Date.now(),
          "Drive connection canceled or expired.",
        );
      stillActive();
      const data = await driveFiles(entry.folder, tokens.access_token);
      stillActive();
      const imported = await python({
        action: "extract",
        records: data.records,
      });
      stillActive();
      entry.result = save(req, "drive", { ...imported, more: data.more });
    } catch (e) {
      entry.error = e.http
        ? e.message
        : "Drive import failed. Check your folder and reconnect.";
    }
    res
      .type("text")
      .send(
        entry.error ||
          "CVs imported. Close this window and return to Handpick.",
      );
  });
  app.post("/api/cv/drive-status", auth, pro, (req, res) => {
    const row = pending.get(req.body.state);
    check(
      row && row.owner === owner(req) && row.until > Date.now(),
      "Drive connection expired.",
      403,
    );
    if (row.result || row.error) pending.delete(req.body.state);
    check(!row.error, row.error);
    res.json(row.result || { waiting: true });
  });

  app.post("/api/cv/review", guard, limit, async (req, res) => {
    const hosted = isAiReview();
    const b = req.body,
      isPreview = preview(req),
      uid = req.user?.id;
    check(Number.isSafeInteger(b.job), "Select a job.");
    const job = isPreview
      ? roles.find((j) => j.id === b.job) || {
          id: Number(b.job),
          mode: b.mode,
          location: String(b.location || "").slice(0, 120),
        }
      : one("SELECT * FROM jobs WHERE owner=? AND id=?", uid, Number(b.job));
    check(job, "Select one of your own job posts.", 403);
    check(
      typeof b.required === "string" &&
        b.required.length <= 600 &&
        typeof b.preferred === "string" &&
        b.preferred.length <= 600,
      "Use up to 600 characters for each list.",
    );
    const prefs = reviewPreferences(job, b.prefs ?? {}, check);
    const terms = hosted ? skillTerms : extract;
    const required = terms(b.required),
      preferred = terms(b.preferred).filter((k) => !required.includes(k));
    const unrecognized = (v) =>
      v
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter((s) => s && !hosted && !extract(s).length);
    const unsupported = unrecognized(b.required);
    const ignored = [...unsupported, ...unrecognized(b.preferred)];
    check(
      required.length,
      "Enter at least one recognized required skill, such as Excel, React or Figma.",
    );
    check(
      required.length + preferred.length <= 30,
      "Use up to 30 skills for one comparison.",
    );
    const source = b.pool;
    check(
      ["applicants", "directory", "import"].includes(source),
      "Choose a candidate pool.",
    );
    const external = source === "import";
    const ids = [...new Set(Array.isArray(b.ids) ? b.ids : [])];
    if (external)
      check(ids.length > 0 && ids.length <= 25, "Select a CV source.");
    const people = () => {
      if (external)
        return ids.flatMap((id) => {
          const data = load(req, id);
          return data.records.map((r) => ({
            id: r.id,
            name: r.label,
            sourceName: data.source,
            role:
              data.source === "database"
                ? "Company database"
                : data.source === "drive"
                  ? "Google Drive"
                  : "Uploaded CV",
            blocks: r.blocks,
            status: r.status,
          }));
        });
      if (isPreview)
        return candidates.filter(
          (p) => source === "directory" || p.job === job.id,
        );
      const fields =
        "u.id,u.name,u.role,u.skills,u.location,u.experience,u.years,u.expected,u.currency";
      return source === "directory"
        ? all(
            "SELECT " + fields + " FROM users u WHERE u.visible=1 AND u.id!=?",
            uid,
          )
        : all(
            "SELECT " +
              fields +
              " FROM users u JOIN actions a ON a.uid=u.id WHERE a.kind='apply' AND a.job=?",
            job.id,
          );
    };
    const records = [];
    let rows = [];
    // Let the local pass find custom terms too, in case the AI cannot read a CV.
    const vocabulary = Object.fromEntries([
      ...labels,
      ...[...required, ...preferred].map((s) => [s.toLowerCase(), s]),
    ]);
    let volume = 0;
    const runBatch = async () => {
      if (!records.length) return;
      const result = await python({
        action: "review",
        required,
        preferred,
        labels: vocabulary,
        records,
        blocks: hosted,
      });
      rows.push(...result.rows);
      if (hosted) {
        // Hold CV text only for the profiles the AI will read.
        rows.sort(
          (x, y) =>
            y.matches.length - x.matches.length ||
            y.extras.length - x.extras.length ||
            y.related.length - x.related.length,
        );
        for (const row of rows.slice(maxRead)) delete row.blocks;
      }
      records.length = 0;
      volume = 0;
    };
    for (const p of people()) {
      if (res.destroyed) return;
      const record = { id: p.id };
      if (external) {
        record.blocks = p.blocks;
        record.status = p.status;
      } else {
        record.text = [p.skills, p.experience].filter(Boolean).join("\n");
        record.origin = isPreview ? "Sample CV" : "Profile";
        if (!isPreview) {
          const pdf = one("SELECT pdf FROM files WHERE id=?", p.id)?.pdf;
          if (pdf) record.file = Buffer.from(pdf).toString("base64");
        }
      }
      records.push(record);
      volume += record.file?.length || 0;
      if (records.length >= 80 || volume > 10000000) await runBatch();
    }
    await runBatch();
    let ai;
    if (hosted) {
      const names = new Map(
        external ? [] : people().map((p) => [p.id, p.name]),
      );
      ({ rows, ai } = await readCVs({
        env,
        owner: uid || "preview",
        rows,
        required,
        preferred,
        stopped: () => res.destroyed,
        // Account holders must agree first. Recruiters vouch for imported CVs.
        load: (row) => ({
          name: names.get(row.id),
          blocks:
            external ||
            isPreview ||
            one("SELECT 1 FROM users WHERE id=? AND aiConsent>0", row.id)
              ? row.blocks || []
              : [],
        }),
      }));
      for (const row of rows) delete row.blocks;
    }
    const current = new Map(
      people().map(({ blocks, status, ...person }) => [person.id, person]),
    );
    for (const row of rows) {
      if (current.has(row.id))
        current.set(row.id, applyFacts(current.get(row.id), row));
    }
    const result = annotate(
      { requirements: required, preferred, ignored, unsupported, rows, ai },
      current,
      { ...prefs, compareArea: true },
      null,
      check,
    );
    result.prefs = prefs;
    result.rows.sort(compareReview);
    const first = result.rows[0];
    for (const x of result.rows)
      x.best =
        !unsupported.length &&
        x.status !== "Manual review needed" &&
        x.matches.length === required.length &&
        x.met === x.evidence.length &&
        compareReview(x, first) === 0;
    res.json(result);
  });
}
