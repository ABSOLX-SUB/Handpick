export const currencies = [
  "LKR",
  "INR",
  "AED",
  "SAR",
  "QAR",
  "OMR",
  "BHD",
  "KWD",
  "USD",
  "EUR",
  "GBP",
];
export function money(value, code) {
  return code + " " + Number(value).toLocaleString("en-US");
}
export function parseSearch(raw, years) {
  let min = Math.max(0, Number(years) || 0);
  const query = String(raw || "")
    .slice(0, 140)
    .toLowerCase()
    .replace(
      /\b(\d{1,2})\s*\+?\s*(?:years?|yrs?)\b(?:\s+(?:of\s+)?experience)?/gi,
      (_, n) => {
        min = Math.max(min, +n);
        return " ";
      },
    );
  const tokens = query.match(/[\p{L}\p{N}]+(?:\+\+|#)?/gu) || [];
  return { min, tokens };
}
export function matchesSearch(p, { tokens, min }) {
  if (min && (p.years == null || p.years < min)) return false;
  if (!tokens.length) return true;
  const words =
    [p.name, p.role, p.location, p.skills, p.experience, ...(p.matches || [])]
      .join(" ")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+(?:\+\+|#)?/gu) || [];
  return tokens.every((t) => words.some((w) => w.startsWith(t)));
}
export function compareFit(a, b) {
  return (
    b.matches.length - a.matches.length ||
    (b.proven || 0) - (a.proven || 0) ||
    b.met - a.met ||
    b.related.length - a.related.length
  );
}
export function topFit(row, first) {
  return (
    row?.matches.length > 0 &&
    row.matches.length >= row.missing.length &&
    !!first &&
    compareFit(row, first) === 0
  );
}
