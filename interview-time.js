// A date/time control gives local wall time. Resolve it in the selected IANA zone,
// including half-hour offsets. Reject daylight saving gaps and ambiguous times.
export function wallTime(ms, timeZone) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  });
  const p = Object.fromEntries(
    fmt.formatToParts(ms).map((x) => [x.type, x.value]),
  );
  return p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute;
}
export function resolveTime(date, time, zone) {
  if (
    typeof zone !== "string" ||
    !zone ||
    zone.length > 70 ||
    typeof date !== "string" ||
    typeof time !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  )
    return null;
  try {
    const local = date + "T" + time,
      assumed = Date.parse(local + ":00Z");
    const offsets = new Set(
      [-86400000, 0, 86400000].map(
        (d) => Date.parse(wallTime(assumed + d, zone) + ":00Z") - (assumed + d),
      ),
    );
    const match = [...offsets]
      .map((offset) => assumed - offset)
      .filter((t) => wallTime(t, zone) === local);
    return match.length === 1 ? match[0] : null;
  } catch {
    return null;
  }
}
export const durations = [15, 20, 30, 45, 60, 90];
export const platformName = {
  meet: "Google Meet",
  zoom: "Zoom",
  teams: "Microsoft Teams",
};
export const organizerService = (provider) =>
  provider === "teams" ? "teams" : "google";
export const organizerName = (provider) =>
  provider === "teams" ? "Outlook Calendar" : "Google Calendar";
export function inviteMessage(name, role, company, provider, note) {
  return [
    "Hi " + name + ",",
    "We’d like to invite you to a first interview for the " +
      role +
      " role at " +
      company +
      ". The call will be on " +
      platformName[provider] +
      ".",
    note,
    "Please RSVP using this calendar invitation. If the time doesn’t work, reply to suggest another slot.",
    "Thank you,\n" + company,
  ]
    .filter(Boolean)
    .join("\n\n");
}
