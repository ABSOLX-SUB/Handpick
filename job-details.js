import { countries, marketName } from "./regions.js";
import { compile } from "html-to-text";
const plain = compile({
  wordwrap: false,
  selectors: [
    { selector: "a", options: { ignoreHref: true } },
    { selector: "img", format: "skip" },
    { selector: "ul", options: { itemPrefix: "• " } },
    { selector: "script", format: "skip" },
    { selector: "style", format: "skip" },
  ],
});
export const leverBoards = {
  "dijital-team-pty-ltd": "Dijital Team",
  "freebalance.com": "FreeBalance",
  petdesk: "PetDesk",
};
export const clean = (html) =>
  typeof html === "string"
    ? plain(html)
        .replace(/\u00a0/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, 50000)
    : "";
const sections = (items) =>
  items
    .map(([title, html]) => ({ title, text: clean(html) }))
    .filter((x) => x.text);
export function leverDetails(j) {
  return {
    sections: sections([
      ["About the role", j.description],
      ...(j.lists || []).map((l) => [
        l.text || "Details",
        "<ul>" + l.content + "</ul>",
      ]),
      ["Additional information", j.additional],
    ]),
  };
}
export function employerDetails(j) {
  const s = j.jobAd?.sections || {};
  return {
    reference: j.refNumber || "",
    closes: Date.parse(j.unpublishOn) || null,
    sections: sections([
      ["About the role", s.jobDescription?.text],
      ["Qualifications", s.qualifications?.text],
      ["Additional information", s.additionalInformation?.text],
      ["About the company", s.companyDescription?.text],
    ]),
  };
}
export async function leverListings(board, signal) {
  if (!Object.hasOwn(leverBoards, board)) throw Error("Unknown company");
  const r = await fetch(
    "https://api.lever.co/v0/postings/" + board + "?mode=json",
    {
      signal: AbortSignal.any(
        [signal, AbortSignal.timeout(15000)].filter(Boolean),
      ),
      redirect: "error",
    },
  );
  if (!r.ok) throw Error("HTTP " + r.status);
  const all = await r.json();
  if (!Array.isArray(all)) throw Error("Invalid feed");
  return all
    .filter(
      (j) =>
        j.workplaceType === "remote" ||
        marketName(String(j.country).toLowerCase()),
    )
    .map((j) => {
      const code = String(j.country || "").toLowerCase(),
        country = marketName(code),
        group = Object.hasOwn(countries, code) ? code : j.workplaceType === "remote" ? "remote" : "global";
      const url = "https://jobs.lever.co/" + board + "/" + j.id;
      if (
        j.hostedUrl !== url ||
        !j.text ||
        !Number.isFinite(j.createdAt) ||
        !/^[0-9a-f-]{36}$/i.test(j.id)
      )
        throw Error("Invalid listing");
      const city = String(j.categories.location || "").trim();
      const mode =
        {
          remote: "Remote",
          hybrid: "Hybrid",
          onsite: "On-site",
          "on-site": "On-site",
        }[j.workplaceType] || "See listing";
      const type =
        { "Full Time": "Full-time", Contractor: "Contract" }[
          j.categories.commitment
        ] ||
        j.categories.commitment ||
        "See listing";
      const tags = [j.categories.team, j.categories.department]
        .filter((v) => v && v !== "Other" && v !== leverBoards[board])
        .join(" · ");
      return {
        row: [
          board + ":" + j.id,
          board + ":" + group,
          code || null,
          url,
          j.text.trim(),
          leverBoards[board],
          [
            city,
            country && !city.toLowerCase().includes(country.toLowerCase())
              ? country
              : "",
          ]
            .filter(Boolean)
            .join(", ") || "Check location requirements",
          mode,
          "",
          tags,
          type,
          j.createdAt,
        ],
        details: leverDetails(j),
      };
    });
}
export function saveDetail(db, key, details, now) {
  db.prepare(
    "INSERT OR REPLACE INTO job_details(sourceKey,content,updated) SELECT sourceKey,?,? FROM jobs WHERE sourceKey=?",
  ).run(JSON.stringify(details), now, key);
}
const active = new Map();
export async function jobDetails(db, job, sources) {
  const key = job.sourceKey;
  const [board, id] = key.split(":");
  const cached = db
    .prepare("SELECT content,updated FROM job_details WHERE sourceKey=?")
    .get(key);
  const prior = cached && JSON.parse(cached.content);
  if (prior?.closes && prior.closes < Date.now()) return { closed: true };
  if (
    board === "Jobicy" ||
    board === "ITPro" ||
    Object.hasOwn(leverBoards, board) ||
    cached?.updated > Date.now() - 6 * 3600000
  )
    return prior || { unavailable: true };
  if (!Object.hasOwn(sources, board) || !/^\d{8,24}$/.test(id))
    return { unavailable: true };
  if (active.has(key)) return active.get(key);
  const load = async () => {
    try {
      const reply = await fetch(
        "https://api.smartrecruiters.com/v1/companies/" +
          board +
          "/postings/" +
          id,
        { signal: AbortSignal.timeout(10000), redirect: "error" },
      );
      if ([404, 410].includes(reply.status)) return { closed: true };
      if (!reply.ok) throw Error();
      const post = await reply.json();
      if (
        post.active === false ||
        post.visibility !== "PUBLIC" ||
        Date.parse(post.unpublishOn) < Date.now()
      )
        return { closed: true };
      if (String(post.id) !== id || !post.jobAd?.sections) throw Error();
      const detail = employerDetails(post);
      if (!detail.sections.length) throw Error();
      saveDetail(db, key, detail, Date.now());
      return detail;
    } catch {
      return prior ? { ...prior, stale: true } : { unavailable: true };
    }
  };
  const request = load().finally(() => active.delete(key));
  active.set(key, request);
  return request;
}
