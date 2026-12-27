import { clean } from "./job-details.js";

// Public listing feed and IDs from ITPro.lk's job form.
// https://itpro.lk/developer/ and https://itpro.lk/post/
const cities = {
  74: "Kandy",
  75: "Jaffna",
  79: "Colombo",
  80: "Gampaha",
  81: "Kurunegala",
  82: "Galle",
  83: "Matara",
  84: "Kalutara",
  85: "Vavuniya",
  86: "Kegalle",
  87: "Puttalam",
  88: "Ratnapura",
  89: "Batticaloa",
};
const types = {
  1: "Full-time",
  2: "Part-time",
  3: "Freelance",
  4: "Internship",
  8: "Contract",
};
const categories = {
  18: "AI and Data",
  19: "Hardware and Networking",
  20: "Management and Business",
  21: "Software Engineering",
  27: "Design and Creative",
  37: "IT and Operations",
  39: "Quality Assurance",
  40: "Digital Marketing",
  41: "Mobile Development",
  42: "Web Development",
  43: "Academic",
  44: "DevOps and Cloud",
};
const text = (html) => clean(html).replace(/\s+/g, " ").trim();

export function itProEntry(post) {
  const id = String(post.id);
  const company = text(post.company);
  const title = text(post.title);
  if (!company || !title) return null;
  const url = new URL(post.job_url);
  if (
    !/^\d+$/.test(id) ||
    url.origin !== "https://itpro.lk" ||
    url.username ||
    url.password ||
    !url.pathname.startsWith("/job/" + id + "/")
  )
    throw Error("Invalid ITPro listing link");
  // The feed's timestamps are local Sri Lankan wall times.
  const created = Date.parse(
    String(post.created_on).replace(" ", "T") + "+05:30",
  );
  if (!Number.isFinite(created)) throw Error("Invalid ITPro listing date");
  const city = cities[Number(post.location)];
  const location = city ? city + ", Sri Lanka" : "Sri Lanka";
  const mode =
    Number(post.location) === 76 || /\bremote\b/i.test(title)
      ? "Remote"
      : /\bhybrid\b/i.test(title)
        ? "Hybrid"
        : /\bon[- ]site\b/i.test(title)
          ? "On-site"
          : "See listing";
  const body = clean(post.description);
  return {
    row: [
      "ITPro:" + id,
      "ITPro:lk",
      "lk",
      url.href,
      title,
      company,
      location,
      mode,
      "",
      categories[Number(post.category_id)] || "",
      types[Number(post.type_id)] || "See listing",
      created,
    ],
    details: {
      sections: body ? [{ title: "About the role", text: body }] : [],
    },
  };
}

export async function itProListings(signal, { request = fetch } = {}) {
  const res = await request("https://itpro.lk/api/v1/jobs?limit=400", {
    redirect: "error",
    signal: AbortSignal.any(
      [signal, AbortSignal.timeout(20000)].filter(Boolean),
    ),
  });
  if (!res.ok) throw Error("ITPro HTTP " + res.status);
  const page = await res.json();
  if (!Array.isArray(page)) throw Error("Unexpected ITPro response");
  const jobs = page.map(itProEntry).filter(Boolean);
  // Do not replace the current feed with an invalid or empty snapshot.
  if (!jobs.length) throw Error("No valid ITPro listings");
  return jobs;
}
