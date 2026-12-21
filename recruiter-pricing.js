import cities from "./cities.json" with { type: "json" };
import { countryOf } from "./regions.js";

// Billing uses the saved company address, never the search region or a job's location.
const localCountry =
  /(?:^|[\s,/(.-])(?:sri\s*lanka|lk|lka|ශ්‍රී ලංකාව|இலங்கை)(?:$|[\s,/).:-])/iu;
const provinces =
  /^(?:western|southern|central|northern|eastern|north western|north central|sabaragamuwa|uva)\s+province$/i;
function isSriLanka(location) {
  const text = location.normalize("NFKC").trim();
  if (localCountry.test(text)) return true;
  const parts = text
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  if (!parts.length) return false;
  const last = parts.at(-1).replace(/\s+district$/i, "");
  const city = last.toLowerCase().replace(/[^a-z]/g, "");
  return (
    provinces.test(last) ||
    Object.hasOwn(cities, "lk:" + city) ||
    countryOf(last) === "lk" ||
    [
      "battaramulla",
      "horana",
      "kotte",
      "kiribathgoda",
      "piliyandala",
      "pannipitiya",
      "rajagiriya",
      "athurugiriya",
    ].includes(city)
  );
}

export function recruiterRate(location) {
  if (!location?.trim()) return null;
  return isSriLanka(location)
    ? { monthlyUSD: 100, market: "Sri Lanka" }
    : { monthlyUSD: 250, market: "International" };
}
