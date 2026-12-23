// Consistent copy of the live database. Safe while the server is running.
import { backup, DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const keep = 14;

function backupConfig(env = process.env) {
  const name = env.DEMO === "false" ? "handpick" : "demo";
  const source = "data/" + name + ".sqlite";
  const folder = env.BACKUP_DIR || "data/backups";
  const ours = new RegExp(
    "^" + name + "-\\d{4}-\\d\\d-\\d\\dT[\\d-]+Z\\.sqlite$",
  );
  return { name, source, folder, ours };
}

export async function createBackup(env = process.env) {
  const { name, source, folder, ours } = backupConfig(env);
  if (!existsSync(source)) throw Error("No database at " + source);
  mkdirSync(folder, { recursive: true });
  const file = join(
    folder,
    name + "-" + new Date().toISOString().replace(/[:.]/g, "-") + ".sqlite",
  );
  const db = new DatabaseSync(source, { readOnly: true });
  try {
    await backup(db, file);
  } finally {
    db.close();
  }
  const copy = new DatabaseSync(file);
  let result;
  try {
    // A single self-contained file, without -wal and -shm companions.
    copy.exec("PRAGMA journal_mode=DELETE");
    ({ integrity_check: result } = copy
      .prepare("PRAGMA integrity_check")
      .get());
  } finally {
    copy.close();
  }
  if (result !== "ok") throw Error("Backup failed its integrity check: " + file);
  for (const old of readdirSync(folder)
    .filter((f) => ours.test(f))
    .sort()
    .slice(0, -keep))
    rmSync(join(folder, old));
  return file;
}

export async function maybeDailyBackup(
  env = process.env,
  maxAgeMs = 23 * 3600000,
) {
  const { source, folder, ours } = backupConfig(env);
  if (!existsSync(source)) return null;
  if (existsSync(folder)) {
    const recent = readdirSync(folder)
      .filter((f) => ours.test(f))
      .sort()
      .at(-1);
    if (recent) {
      const age = Date.now() - statSync(join(folder, recent)).mtimeMs;
      if (age < maxAgeMs) return null;
    }
  }
  return createBackup(env);
}

const isMain =
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  const file = await createBackup(process.env);
  console.log("Backup saved", file);
}
