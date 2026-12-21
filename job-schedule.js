// The scheduler and the Windows task coordinate via the same SQLite database.
const minute = 60_000;
const colomboClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
});

export function eveningWindow(now) {
  const [hour, min] = colomboClock.format(now).split(":").map(Number);
  if (hour < 18 || hour >= 20) return null;
  const start =
    Math.floor(now / minute) * minute - ((hour - 18) * 60 + min) * minute;
  return { start, end: start + 120 * minute };
}

export function migrateSchedule(db) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS import_runs(
  id INTEGER PRIMARY KEY AUTOINCREMENT, mode TEXT NOT NULL, started INTEGER NOT NULL,
  heartbeat INTEGER NOT NULL, finished INTEGER, status TEXT NOT NULL,
  succeeded INTEGER DEFAULT 0, failed INTEGER DEFAULT 0, listings INTEGER DEFAULT 0);
 CREATE INDEX IF NOT EXISTS import_dates ON import_runs(started);
 CREATE UNIQUE INDEX IF NOT EXISTS single_job_import ON import_runs(status) WHERE status='running';
 `);
}

export function claimImport(db, now, window, manualMode = "manual") {
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      "UPDATE import_runs SET status='interrupted',finished=? WHERE status='running' AND heartbeat<?",
    ).run(now, now - 3 * minute);
    const busy = db
      .prepare("SELECT 1 FROM import_runs WHERE status='running'")
      .get();
    const recent =
      window &&
      db
        .prepare(
          "SELECT 1 FROM import_runs WHERE mode='scheduled' AND started>=? AND status!='interrupted'",
        )
        .get(Math.max(window.start, now - 15 * minute + 1));
    let id;
    if (!busy && !recent) {
      db.prepare("DELETE FROM import_runs WHERE finished<?").run(
        now - 90 * 86400000,
      );
      id = db
        .prepare(
          "INSERT INTO import_runs(mode,started,heartbeat,status) VALUES(?,?,?,'running')",
        )
        .run(window ? "scheduled" : manualMode, now, now).lastInsertRowid;
    }
    db.exec("COMMIT");
    return id;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
