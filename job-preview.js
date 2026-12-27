// Limit only the response. Cached feed data and the employer's original post
// must remain complete. Count Unicode code points so a cut won't split a pair.
const allowance = (length) => Math.floor((length * 3) / 4);

export function jobForReader(job, user) {
  if (!job || user?.role) return job;
  // Imported jobs store a short experience label here. Their description is
  // delivered separately. Keep the external application link for profiles only.
  if (job.applyUrl) {
    const { applyUrl, ...preview } = job;
    return preview;
  }
  if (job.mine || (user?.id && user.id === job.owner) || !job.description)
    return job;
  const text = Array.from(job.description);
  return {
    ...job,
    description: text.slice(0, allowance(text.length)).join("").trimEnd(),
    descriptionLimited: true,
  };
}

export function detailsForReader(details, user) {
  if (user?.role || !details.sections?.length) return details;
  // Spend a single budget across sections, preserving the order of the posting.
  const parts = details.sections.map((section) => Array.from(section.text));
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  if (!total) return details;
  let remaining = allowance(total);
  const sections = [];
  for (const [index, part] of parts.entries()) {
    if (!remaining) break;
    const text = part.slice(0, remaining).join("").trimEnd();
    if (text) sections.push({ ...details.sections[index], text });
    remaining -= Math.min(part.length, remaining);
  }
  return { ...details, sections, descriptionLimited: true };
}
