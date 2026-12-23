// Only use fields already visible in the listing. No CVs, applicant data or
// internal hiring criteria go into the public post.
export function linkedInDraft(job) {
  const clean = (s) =>
    String(s || "")
      .replace(/\s+/g, " ")
      .trim();
  const about = clean(job.description);
  const excerpt =
    about.length <= 360
      ? about
      : about.slice(0, 357).replace(/\s+\S*$/, "") + "…";
  return [
    "Now hiring — " + clean(job.title) + " at " + clean(job.company),
    [job.location, job.mode, job.type].map(clean).filter(Boolean).join(" · "),
    excerpt,
    job.skills &&
      "Key skills include " + clean(job.skills).replace(/[.]+$/, "") + ".",
    "Interested? Apply using the link below or share this with someone who might be a good fit.",
    job.mode === "Remote" ? "#Hiring #RemoteJobs" : "#Hiring",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function linkedInText(draft, link) {
  return draft.trim() + "\n\n" + link;
}
