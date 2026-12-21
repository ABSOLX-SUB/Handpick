export const countries = {
  lk: "Sri Lanka",
  in: "India",
  ae: "United Arab Emirates",
  sa: "Saudi Arabia",
  qa: "Qatar",
  kw: "Kuwait",
  om: "Oman",
  bh: "Bahrain",
  ca: "Canada",
  us: "United States",
};
export const gulf = ["ae", "sa", "qa", "kw", "om", "bh"];
export function regionCode(value) {
  const v = String(value || "")
    .trim()
    .toLowerCase();
  return (
    {
      __proto__: null,
      us: "us",
      usa: "us",
      "u.s.": "us",
      "u.s.a.": "us",
      "united states of america": "us",
      uae: "ae",
      ksa: "sa",
      gcc: "gulf",
      "gulf countries": "gulf",
      gulf: "gulf",
    }[v] || Object.keys(countries).find((k) => countries[k].toLowerCase() === v)
  );
}

const zones = {
  "Asia/Colombo": "lk",
  "Asia/Kolkata": "in",
  "Asia/Calcutta": "in",
  "Asia/Dubai": "ae",
  "Asia/Riyadh": "sa",
  "Asia/Qatar": "qa",
  "Asia/Kuwait": "kw",
  "Asia/Muscat": "om",
  "Asia/Bahrain": "bh",
  ...Object.fromEntries(
    [
      "Toronto",
      "Vancouver",
      "Edmonton",
      "Calgary",
      "Montreal",
      "Winnipeg",
      "Halifax",
      "Regina",
      "St_Johns",
      "Moncton",
      "Thunder_Bay",
      "Whitehorse",
      "Dawson",
      "Dawson_Creek",
      "Iqaluit",
      "Yellowknife",
      "Fort_Nelson",
      "Inuvik",
      "Swift_Current",
      "Glace_Bay",
      "Goose_Bay",
      "Rankin_Inlet",
      "Resolute",
      "Atikokan",
      "Cambridge_Bay",
    ].map((name) => ["America/" + name, "ca"]),
  ),
  ...Object.fromEntries(
    [
      "New_York",
      "Los_Angeles",
      "Chicago",
      "Denver",
      "Phoenix",
      "Anchorage",
      "Detroit",
      "Indianapolis",
      "Indiana/Indianapolis",
      "Juneau",
      "Boise",
      "Louisville",
      "Kentucky/Louisville",
      "Adak",
      "Sitka",
      "Nome",
      "Metlakatla",
      "Yakutat",
    ].map((name) => ["America/" + name, "us"]),
  ),
  "Pacific/Honolulu": "us",
};
const places = {
  lk: "sri lanka|colombo|galle|negombo|kandy|gampaha|jaffna|kurunegala|batticaloa|matara|dehiwala|moratuwa|mount lavinia|maharagama|kotte|nugegoda|kaduwela|malabe|kegalle|trincomalee|kalutara|biyagama|anuradhapura|badulla|ratnapura|panadura|wattala|hambantota|sri jayawardenepura",
  in: "india|mumbai|delhi|chennai|kochi|bengaluru|bangalore|pune|gurgaon|gurugram|hyderabad|kolkata|noida|ahmedabad",
  ae: "united arab emirates|uae|dubai|abu dhabi|ajman|sharjah|ras al.khaimah",
  sa: "saudi arabia|ksa|riyadh|jeddah|dammam|khobar|mecca|medina",
  qa: "qatar|doha|lusail",
  kw: "kuwait",
  om: "oman|muscat|salalah",
  bh: "bahrain|manama",
  ca: "canada|toronto|vancouver|montréal|montreal|ottawa|calgary|edmonton|winnipeg|quebec|québec|mississauga|brampton|halifax|kitchener|waterloo|ontario|alberta|british columbia",
  us: "united states|usa|new york|nyc|los angeles|san francisco|chicago|seattle|san diego|san jose|boston|atlanta|dallas|houston|austin|philadelphia|phoenix|miami|denver|california|texas|florida|washington dc",
};
export function countryOf(location) {
  const code = regionCode(
    String(location || "")
      .split(",")
      .at(-1),
  );
  if (Object.hasOwn(countries, code)) return code;
  return (
    Object.keys(places).find((k) =>
      new RegExp("\\b(" + places[k] + ")\\b", "i").test(location || ""),
    ) || ""
  );
}
export function preferCountry(location, zone) {
  return countryOf(location) || zones[zone] || "";
}

// Preserve the named location of remote roles outside the primary job markets.
const displayNames = new Intl.DisplayNames(["en"], {
  type: "region",
  fallback: "none",
});
export function marketName(code) {
  if (Object.hasOwn(countries, code)) return countries[code];
  return /^[a-z]{2}$/.test(code)
    ? displayNames.of(code.toUpperCase()) || ""
    : "";
}
