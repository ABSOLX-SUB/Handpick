import { graphicHTML } from "./graphic-resume.js";
// Compact CV layouts. Layout numbers are stable for published and saved drafts.
export const referenceStyles = [
  ["Cambridge", "Professional", "portrait", 4],
  ["Pacific", "Modern", "band", 4],
  ["Windsor", "Simple", "round", 0],
  ["ATS Classic", "Simple", "ats", 0],
  ["Horizon", "Professional", "horizon", 0],
  ["Sterling", "Modern", "sterling", 2],
  ["Northwell", "Creative", "northwell", 3],
  ["Clarity", "Simple", "clarity", 4],
];
export const firstReference = 36;
export const hasPhoto = (layout) => [36, 38, 40, 41, 42].includes(layout);
export function validPhoto(photo) {
  return (
    typeof photo === "string" &&
    photo.length < 155000 &&
    /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo)
  );
}
// d contains escaped text. Use native document text so exported PDFs remain searchable.
function section(title, content) {
  return content
    ? "<section><h2>" + title + "</h2>" + content + "</section>"
    : "";
}
function entries(text, linear) {
  return text
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map((block) => {
      const [first, ...details] = block.split("\n");
      if (!details.length || first.length > 140 || /^[•-]/.test(first))
        return "<p>" + block + "</p>";
      const parts = first.split(" · ");
      const date =
        parts.length > 1 && /\d{4}/.test(parts.at(-1)) ? parts.pop() : "";
      const company = parts.length > 1 ? parts.slice(1).join(" · ") : "";
      const body = details
        .map((line) => "<li>" + line.replace(/^\s*[•-]\s*/, "") + "</li>")
        .join("");
      if (linear) {
        const title = ["<b>" + parts[0] + "</b>", company, date]
          .filter(Boolean)
          .join(" | ");
        return (
          '<div class="entry"><div class="title">' +
          title +
          "</div><ul>" +
          body +
          "</ul></div>"
        );
      }
      return (
        '<div class="entry"><div class="title"><div><b>' +
        parts[0] +
        "</b>" +
        (company ? '<span class="org">' + company + "</span>" : "") +
        "</div><span>" +
        date +
        "</span></div>" +
        "<ul>" +
        body +
        "</ul></div>"
      );
    })
    .join("");
}
function skills(text, linear) {
  const groups = text.trim().split("\n").filter(Boolean);
  if (!groups.length) return "";
  if (groups.length === 1 && !groups[0].includes(" | "))
    return "<p>" + groups[0] + "</p>";
  return (
    '<div class="skills">' +
    groups
      .map((line) => {
        const [key, ...values] = line.split(" | ");
        return (
          "<div>" +
          (values.length
            ? "<strong>" +
              key +
              (linear ? "</strong> – <span>" : "</strong><span>") +
              values.join(" | ") +
              "</span>"
            : "<span>" + line + "</span>") +
          "</div>"
        );
      })
      .join("") +
    "</div>"
  );
}
function avatar(layout, photo, sampleIndex) {
  if (validPhoto(photo))
    return '<img class="portrait" alt="" src="' + photo + '">';
  // Only gallery and guide previews can request a fictional face. Never use one on a download.
  if (
    !hasPhoto(layout) ||
    !Number.isInteger(sampleIndex) ||
    sampleIndex < 0 ||
    sampleIndex > 11
  )
    return "";
  return (
    '<div aria-hidden="true" class="portrait" style="background-position:' +
    ((sampleIndex % 4) * 100) / 3 +
    "% " +
    Math.floor(sampleIndex / 4) * 50 +
    '%"></div>'
  );
}
export function referenceHTML(layout, color, d, photo, sampleIndex) {
  const kind = referenceStyles[layout - firstReference][2];
  const linear = kind === "ats";
  const picture = avatar(layout, photo, sampleIndex);
  if (layout >= 40)
    return graphicHTML({ kind, color, d, picture, entries, skills });
  d.website = [d.website, d.linkedin].filter(Boolean).join(" · ");
  const contact = [d.location, d.phone, d.email]
    .filter(Boolean)
    .map((item) => "<span>" + item + "</span>")
    .join("");
  // In ATS Classic the identifying details and dates are part of the ordinary text flow.
  const banner = linear
    ? picture +
      '<div class="identity"><h1>' +
      d.name +
      '</h1><div class="role">' +
      d.role +
      '</div><div class="contact">' +
      [d.location, d.phone, d.email, d.website.replace(/^Portfolio · /, "")]
        .filter(Boolean)
        .join(" | ") +
      "</div></div>"
    : "<header>" +
      picture +
      '<div class="identity"><h1>' +
      d.name +
      '</h1><div class="role">' +
      d.role +
      '</div><div class="contact">' +
      contact +
      "</div>" +
      (d.website ? '<div class="web">' + d.website + "</div>" : "") +
      "</div></header>";
  const summary = section(
    kind === "round" ? "Summary" : "Professional summary",
    d.summary ? "<p>" + d.summary + "</p>" : "",
  );
  const experience = section(
    /^Course project/i.test(d.experience)
      ? "Project and volunteer experience"
      : "Work experience",
    entries(d.experience, linear),
  );
  const projects = section("Projects", entries(d.projects, linear));
  const page =
    banner +
    summary +
    section(linear ? "Skills" : "Key skills", skills(d.skills, linear)) +
    (kind === "band" ? projects + experience : experience + projects) +
    section("Education", d.education ? "<p>" + d.education + "</p>" : "") +
    section(
      "Certifications &amp; training",
      d.training ? "<p>" + d.training + "</p>" : "",
    ) +
    section("Languages", d.languages ? "<p>" + d.languages + "</p>" : "");
  const base =
    "@page{size:A4;margin:12mm 14mm}*{box-sizing:border-box}body{--ink:" +
    color +
    ";--navy:color-mix(in srgb,var(--ink) 65%,#0b1222);--teal:color-mix(in srgb,var(--ink) 35%,#009d95);margin:0;background:white;font:15px/1.38 Arial,sans-serif;color:#171d23;overflow-wrap:anywhere;print-color-adjust:exact}@media screen{body{padding:12mm 14mm}}";
  const rules =
    "header{display:flex;align-items:center;gap:22px;break-inside:avoid}.portrait{display:block;width:120px;height:120px;flex:none;object-fit:cover;background-image:url(/resume-portraits.webp);background-size:400% 300%}img.portrait{background-image:none}.identity{flex:1;min-width:0}h1,h2,p,ul{margin:0}h1{font-size:33px;line-height:1.09;text-transform:uppercase;letter-spacing:-.8px;color:var(--navy)}.role{font-size:18px;margin:6px 0;color:var(--ink)}.contact,.web{font-size:13px}.contact{display:flex;gap:3px 13px;flex-wrap:wrap}.web,.org{color:var(--ink);margin-top:3px}section{margin-top:20px}h2{font-size:15px;letter-spacing:.35px;color:var(--navy);text-transform:uppercase;border-bottom:1.6px solid var(--ink);padding-bottom:4px;margin-bottom:7px;break-after:avoid}p{white-space:pre-line;orphans:2;widows:2}.entry+.entry,p+p{margin-top:12px}.title{display:flex;justify-content:space-between;gap:10px;break-after:avoid}.title span{flex:none;color:#515b67;font-size:14px}.org{font-weight:bold;break-after:avoid}ul{padding:3px 0 0 21px}li{margin-top:2px;break-inside:avoid}.skills>div{display:flex;gap:10px;padding:2px 0;break-inside:avoid}.skills strong{width:155px;flex:none;color:var(--navy)}";
  const treatment = {
    ats: `
      .identity { break-inside:avoid } body>.portrait{float:right;margin:0 0 10px 16px;width:78px;height:78px;border-radius:50%}
      h1 { font-size:32px; letter-spacing:-.7px; text-transform:none }
      .role { font-size:18px; line-height:1.15; margin:3px 0 6px; font-weight:bold }
      .contact { display:block; font-size:14px }
      .skills>div,.title { display:block }
      .skills strong { width:auto }
      .title { font-size:14.5px }
      h2 { letter-spacing:.7px }
    `,
    portrait:
      "header{padding-bottom:16px;border-bottom:3px solid var(--navy);text-align:center}.contact{justify-content:center}.contact span+span{border-left:1px solid #a4abb4;padding-left:12px}.role{color:var(--ink)}",
    round:
      'header{gap:20px}h1{font-size:32px}.role{letter-spacing:1px}.portrait{border-radius:50%;width:126px;height:126px}h2{border:none;display:flex;align-items:center;gap:12px;padding:0;font-size:16px}h2:after{content:"";flex:1;border-bottom:1.4px solid}.skills>div:before{content:"•"}.web{text-decoration:underline}section{margin-top:17px}',
    band: "header{background:var(--navy);color:white;border-bottom:5px solid var(--teal);padding:25px 30px}h1{color:white;font-size:31px}.role{color:#baedef;font-size:17px;margin-bottom:12px}.web{color:white}.skills>div{padding:4px 8px}.skills>div:nth-child(odd){background:color-mix(in srgb,var(--teal) 12%,white)}h2{border-color:var(--teal)}.title span{color:#17757a;font-style:italic}section{margin-top:16px}",
  }[kind];
  const compact = !linear && d.experience.length + d.projects.length > 1150;
  const spacing =
    linear || compact
      ? `
    @page { margin:11mm 12mm }
    @media screen { body { padding:11mm 12mm } }
    body { font-size:14px; line-height:1.27 }
    section { margin-top:13px }
    h2 { font-size:15px; padding-bottom:2px; margin-bottom:5px }
    .skills>div { padding:1px 0 }
    .entry+.entry,p+p { margin-top:10px }
    ul { padding:0 0 0 20px }
    li { margin-top:3px; padding-left:1px }
  `
      : "";
  const density = !compact
    ? ""
    : `
    body { font-size:13.6px }
    .portrait { width:94px; height:94px }
    header { padding:${kind === "band" ? "12px 20px" : "0 0 8px"} }
    h1 { font-size:28px }
    .role { margin:3px 0 }
    section { margin-top:10px }
    .skills strong { width:155px }
    .skills>div { padding:1px 4px }
    .title .org { display:inline; font-size:inherit; font-weight:400; color:var(--ink) }
    .title .org:before { content:"  /  " }
    .entry+.entry { margin-top:8px }
  `;
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><style>' +
    base +
    rules +
    treatment +
    ".title .org{display:block;color:var(--ink);font-size:inherit;font-style:normal;margin:0}" +
    spacing +
    density +
    "</style><body>" +
    page +
    "</body></html>"
  );
}
