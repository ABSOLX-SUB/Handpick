import cities from "./cities.json" with { type: "json" };
import { countryOf, regionCode } from "./regions.js";
import { currencies, money, compareFit } from "./talent.js";
const aliases = new Map([
  ["bangalore", "bengaluru"],
  ["bombay", "mumbai"],
  ["gurgaon", "gurugram"],
  ["dehiwala", "dehiwalamountlavinia"],
  ["mountlavinia", "dehiwalamountlavinia"],
]);
function center(location) {
  const [name, ...region] = String(location || "").split(",");
  const city = name
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const country = region.length ? regionCode(region.at(-1)) : countryOf(name);
  if (!country) return;
  return (
    cities[country + ":" + city] || cities[country + ":" + aliases.get(city)]
  );
}
export function distanceKm(from, to) {
  const a = center(from),
    b = center(to);
  if (!a || !b) return null;
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 +
    Math.cos(a[0] * rad) *
      Math.cos(b[0] * rad) *
      Math.sin(((b[1] - a[1]) * rad) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.min(1, Math.sqrt(h))));
}
function sameArea(location, target, km) {
  if (!location) return null;
  const code = regionCode(target);
  if (code) {
    const country = countryOf(location);
    return country ? country === code : null;
  }
  if (km != null) return km === 0;
  const city = (place) => place.split(",")[0].trim().toLowerCase();
  const a = location.split(",").at(-1).trim(),
    b = target.split(",").at(-1).trim();
  if (regionCode(location)) return null;
  if (city(location) !== city(target)) return null;
  if (
    location.includes(",") &&
    target.includes(",") &&
    a.toLowerCase() !== b.toLowerCase() &&
    (!regionCode(a) || regionCode(a) !== regionCode(b))
  )
    return null;
  return true;
}

export function optional(value, max, check, min = 0) {
  if (value == null || value === "") return null;
  check(
    ["string", "number"].includes(typeof value) &&
      /^\d+$/.test(String(value)) &&
      Number.isSafeInteger(+value) &&
      +value >= min &&
      +value <= max,
    "Enter a whole number between " + min + " and " + max + ".",
  );
  return +value;
}
export function criteria(b, check) {
  const currency = b.currency || "LKR";
  check(currencies.includes(currency), "Choose a supported currency.");
  return {
    currency,
    minYears: optional(b.minYears, 80, check),
    budget: optional(b.budget, 1e9, check, 1),
    radius: optional(b.radius, 1000, check, 1),
  };
}
export function annotate(result, people, job, overrides, check) {
  const prefs = criteria({ ...job, ...overrides }, check);
  const { minYears, budget, currency, radius } = prefs;
  const remote = job.mode === "Remote";
  result.rows = result.rows
    .filter((x) => people.has(x.id))
    .map((x) => {
      const person = people.get(x.id);
      const { years, expected, location } = person;
      const km = remote ? null : distanceKm(location, job.location);
      const evidence = [];
      if (minYears > 0)
        evidence.push({
          kind: "years",
          label:
            years == null
              ? "Experience not shared"
              : years + " yr" + (years === 1 ? "" : "s") + " experience",
          target: minYears + "+ yrs",
          ok:
            years == null || (person.minimumOnly && years < minYears)
              ? null
              : years >= minYears,
        });
      if (budget)
        evidence.push({
          kind: "pay",
          label: expected
            ? money(expected, person.currency) + " / mo"
            : "Pay not shared",
          target:
            expected && person.currency !== currency
              ? "Different currency"
              : "Max " + money(budget, currency),
          ok:
            !expected || person.currency !== currency
              ? null
              : expected <= budget,
        });
      if (!remote && radius)
        evidence.push({
          kind: "location",
          label:
            km == null
              ? "Distance unknown"
              : km === 0
                ? "Same city"
                : "~" + km + " km away",
          target: "Within " + radius + " km",
          ok: km == null ? null : km <= radius,
        });
      else if (!remote && job.compareArea && job.location) {
        evidence.push({
          kind: "location",
          label: location || "Location not shared",
          target: job.location,
          ok: sameArea(location, job.location, km),
        });
      }
      return {
        ...x,
        ...person,
        km,
        evidence,
        met: evidence.filter((e) => e.ok === true).length,
      };
    })
    .sort(compareFit);
  return { ...result, prefs };
}
