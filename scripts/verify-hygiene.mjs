#!/usr/bin/env node
// Fast local & CI hygiene gate: secret-leak check, forbidden tracked files, and JS syntax check.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname } from "node:path";

const FORBIDDEN_FILES = [
  /^\.env($|\.(?!example$))/i,
  /(^|\/)data\//i,
  /\.sqlite($|-wal$|-shm$)/i,
  /\.db$/i,
  /\.(pem|key|pfx|p12)$/i,
  /(^|\/)cv-sources\.json$/i,
];

const BINARY_EXTS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".ico",
  ".gif",
  ".svg",
  ".woff",
  ".woff2",
  ".ttf",
  ".onnx",
  ".bin",
  ".mp4",
  ".pdf",
  ".docx",
  ".zip",
]);

const SECRET_PATTERNS = [
  { name: "Google OAuth client secret", re: /GOCSPX-[A-Za-z0-9_-]{8,}/ },
  { name: "OpenAI service/project key", re: /sk-(?:svcacct|proj)-[A-Za-z0-9_-]{20,}/ },
  { name: "Stripe live secret key", re: /sk_live_[A-Za-z0-9]{16,}/ },
  { name: "Stripe webhook secret", re: /whsec_[A-Za-z0-9]{16,}/ },
  {
    name: "Private key block",
    re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,
  },
];

function gitList(args) {
  const out = execFileSync("git", args, { encoding: "utf8" });
  return out
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const tracked = gitList(["ls-files"]);
const committable = [
  ...new Set([
    ...tracked,
    ...gitList(["ls-files", "--others", "--exclude-standard"]),
  ]),
];

const errors = [];

// 1. Forbidden files must never be tracked or staged for commit
for (const file of committable) {
  if (FORBIDDEN_FILES.some((re) => re.test(file))) {
    errors.push(`Forbidden file exposed to git: ${file}`);
  }
}

// 2. Scan committable text files for accidental secret values
for (const file of committable) {
  if (file === "scripts/verify-hygiene.mjs") continue;
  if (!existsSync(file)) continue;
  if (BINARY_EXTS.has(extname(file).toLowerCase())) continue;
  const st = statSync(file);
  if (!st.isFile() || st.size > 2 * 1024 * 1024) continue;
  const content = readFileSync(file, "utf8");
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    for (const { name, re } of SECRET_PATTERNS) {
      if (re.test(lines[i])) {
        errors.push(`Potential ${name} found in ${file}:${i + 1}`);
      }
    }
  }
}

// 3. Syntax-check every JS / MJS source file
let jsChecked = 0;
for (const file of committable) {
  if (!/\.(?:js|mjs)$/.test(file)) continue;
  if (!existsSync(file)) continue;
  jsChecked++;
  try {
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  } catch (err) {
    errors.push(
      `JS syntax error in ${file}: ${String(err.stderr || err.message).trim()}`,
    );
  }
}

if (errors.length) {
  console.error("Hygiene verification FAILED:");
  for (const e of errors) console.error("  - " + e);
  process.exit(1);
}

console.log(
  `Hygiene check PASSED (${committable.length} committable files scanned, ${jsChecked} JS files syntax-checked, 0 secrets leaked).`,
);
