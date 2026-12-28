// Prints a one-time code for creating an admin's first passkey.
// Running it again revokes that admin's passkeys, e.g. after losing a device.
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { parseAdminEmails } from "./admin.js";
import { issueSetupCode } from "./admin-passkey.js";

const admins = parseAdminEmails();
const email = process.argv[2]?.trim().toLowerCase() || admins[0];
const file = "data/handpick.sqlite";
if (
  !admins.includes(email) ||
  (admins.length > 1 && !process.argv[2]) ||
  !existsSync(file)
) {
  console.error(
    !existsSync(file)
      ? "No live database here. Run this on the server."
      : !admins.length
        ? "Set ADMIN_EMAILS in .env first."
        : "Name one address from ADMIN_EMAILS: npm run admin:setup -- you@example.com",
  );
  process.exit(1);
}
const db = new DatabaseSync(file);
db.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON");
const code = issueSetupCode(db, email);
db.close();
console.log(
  `\nSetup code for ${email}:\n\n  ${code}\n\nIt works once, for 30 minutes. Older passkeys for this admin no longer work.\nEnter it on the admin page. Do not share it.\n`,
);
