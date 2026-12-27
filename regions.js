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
      uk: "gb",
      "u.k.": "gb",
      usa: "us",
      "u.s.": "us",
      "u.s.a.": "us",
      "united states of america": "us",
      uae: "ae",
      ksa: "sa",
      gcc: "gulf",
      "gulf countries": "gulf",
      gulf: "gulf",
    }[v] || byName.get(v)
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
  if (Object.hasOwn(allCountries, code)) return code;
  return (
    Object.keys(places).find((k) =>
      new RegExp("\\b(" + places[k] + ")\\b", "i").test(location || ""),
    ) || ""
  );
}
let mappedZones;
export function preferCountry(location, zone) {
  const known = countryOf(location) || zones[zone];
  if (known || !zone) return known || "";
  if (!mappedZones) {
    mappedZones = new Map();
    for (const code of Object.keys(allCountries)) {
      const locale = new Intl.Locale("en-" + code);
      for (const name of locale.getTimeZones?.() ?? locale.timeZones ?? [])
        mappedZones.set(name, code);
    }
  }
  return mappedZones.get(zone) || "";
}

// Keep regional feed keys stable while allowing any country in job searches.
const displayNames = new Intl.DisplayNames(["en"], {
  type: "region",
  fallback: "none",
});
const codes = `ad ae af ag ai al am ao aq ar as at au aw ax az
ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz
ca cc cd cf cg ch ci ck cl cm cn co cr cu cv cw cx cy cz de dj dk dm do dz
ec ee eg eh er es et fi fj fk fm fo fr ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy
hk hm hn hr ht hu id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz
la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz
na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw
sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st sv sx sy sz tc td tf tg th tj tk tl tm tn to tr tt tv tw tz
ua ug um us uy uz va vc ve vg vi vn vu wf ws xk ye yt za zm zw`;
export const allCountries = Object.fromEntries(
  codes
    .split(/\s+/)
    .map((code) => [
      code,
      countries[code] || displayNames.of(code.toUpperCase()),
    ])
    .filter(([, name]) => name)
    .sort((a, b) => a[1].localeCompare(b[1], "en")),
);
const byName = new Map(
  Object.entries(allCountries).map(([code, name]) => [
    name.toLowerCase(),
    code,
  ]),
);
export function marketName(code) {
  return Object.hasOwn(allCountries, code) ? allCountries[code] : "";
}
