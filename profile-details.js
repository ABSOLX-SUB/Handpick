// Use a fixed origin and one path segment. Do not retain tracking parameters.
export function linkedinProfile(value) {
  if (typeof value !== "string" || value.length > 1024) return null;
  const raw = value.trim();
  const link = raw.match(
    /^(?:https?:\/\/)?(?:(?:www|[a-z]{2})\.)?linkedin\.com\/in\/([^/?#\s]+)\/?(?:[?#].*)?$/i,
  );
  let username = link ? link[1] : raw.replace(/^@/, "");
  try {
    username = decodeURIComponent(username).normalize("NFC");
  } catch {
    return null;
  }
  if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N}_.-]{0,119}$/u.test(username)) return null;
  return {
    username,
    url: "https://www.linkedin.com/in/" + encodeURIComponent(username),
  };
}
export const linkedinHint =
  "Enter a LinkedIn username or a profile URL like linkedin.com/in/alex-taylor.";
export function photoURL(person) {
  return person?.photoVersion
    ? "/api/photo/" +
        encodeURIComponent(person.id) +
        "?v=" +
        encodeURIComponent(person.photoVersion)
    : "";
}
