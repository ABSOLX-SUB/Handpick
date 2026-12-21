import { linkedinProfile } from "./profile-details.js";
import {
  referenceHTML,
  firstReference,
  validPhoto,
} from "./reference-resume.js";
import { newDesigns, renderDesign } from "./resume-designs.js";
export const pdfPriceUSD = 2;
// Keep the IDs of previously purchased PDFs stable.
const styles = [
  "Studio",
  "Classic",
  "Column",
  "Executive",
  "Outline",
  "Journal",
  "Banner",
  "Mono",
  "Modern",
  "Ribbon",
  "Editorial",
  "Minimal",
  ...newDesigns.map(([name]) => name),
];
export const palettes = ["Ink", "Iris", "Forest", "Sienna", "Ocean"];
export const templates = styles.flatMap((s, i) =>
  palettes.map((p, j) => ({
    name: s + " · " + p,
    layout: i,
    color: ["#24282f", "#5d409c", "#176357", "#934029", "#165581"][j],
  })),
);
const categories = [
  "Simple",
  "Professional",
  "Modern",
  "Professional",
  "Simple",
  "Creative",
  "Professional",
  "Creative",
  "Modern",
  "Creative",
  "Creative",
  "Simple",
];
const featured = [
  40, 41, 42, 43, 39, 12, 13, 36, 37, 38, 14, 15, 18, 19, 16, 17, 20, 21, 23,
  22, 0, 1, 2, 3, 24, 25, 26, 27, 4, 5, 6, 7, 28, 29, 30, 31, 8, 9, 10, 11, 32,
  33, 34, 35,
];
export const layouts = featured.map((id) => ({
  id,
  name: styles[id],
  category: newDesigns[id - 12]?.[1] || categories[id],
  preferred:
    id * palettes.length +
    (newDesigns[id - 12]?.[3] ?? [0, 0, 4, 2, 0, 3, 4, 0, 2, 4, 0, 0][id]),
}));
export const example = {
  name: "Olivia Bennett",
  role: "Product Designer",
  email: "olivia@example.com",
  phone: "+1 415 555 0136",
  location: "San Francisco, CA",
  summary:
    "Product designer focused on accessible, intuitive tools for creative teams. Experienced in design systems, user research and bringing digital products from concept to launch.",
  experience:
    "Senior Product Designer  /  Studio North     2023 – Present\nLed a team of four designers in launching a collaborative workspace for independent studios. Reduced setup time by 30% through usability testing.\n\nProduct Designer  /  Field Office     2020 – 2023\nBuilt a shared library of accessible components for three products. Worked with engineering to simplify the customer onboarding journey.",
  education: "BA, Interaction Design\nCalifornia College of the Arts  /  2020",
  skills: "Figma, User research, Prototyping, Design systems, Accessibility",
};
const esc = (x) =>
  String(x || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
export const resumeFonts = [
  "Arial",
  "Calibri",
  "Georgia",
  "Times New Roman",
  "Verdana",
];
export const resumeSizes = { Small: 10, Standard: 11, Large: 12 };
export const resumeSpacing = { Compact: 1.18, Standard: 1.32, Relaxed: 1.5 };
// The questionnaire and UI state stay in this tab. Persist only fields used in the exports.
export function resumeSnapshot(data) {
  const fields = [
    ...Object.keys(example),
    "website",
    "projects",
    "languages",
    "training",
    "photo",
  ];
  const snapshot = { template: data.template };
  for (const key of fields)
    if (typeof data[key] === "string") snapshot[key] = data[key];
  const legacy =
    /linkedin\.com\/in\//i.test(snapshot.website) &&
    linkedinProfile(snapshot.website);
  const account = linkedinProfile(data.linkedin) || legacy;
  if (account) snapshot.linkedin = account.url;
  if (legacy && legacy.url === account?.url) delete snapshot.website;
  if (resumeFonts.includes(data.font)) snapshot.font = data.font;
  if (typeof data.size === "string" && Object.hasOwn(resumeSizes, data.size))
    snapshot.size = data.size;
  if (
    typeof data.spacing === "string" &&
    Object.hasOwn(resumeSpacing, data.spacing)
  )
    snapshot.spacing = data.spacing;
  return snapshot;
}
export function resumeHTML(data, sampleIndex, watermark = false) {
  const draft = resumeSnapshot(data);
  const html = documentHTML(draft, sampleIndex);
  const overrides = [
    "a{color:inherit;text-underline-offset:2px;text-decoration-thickness:1px;overflow-wrap:anywhere}",
    draft.font &&
      'body,h1,h2,p,li,span,b,strong,div,section{font-family:"' +
        draft.font +
        '",sans-serif!important}',
    draft.size &&
      "body,p,li,.skills,.job,.entry,.title,.contact,.web,.skill{font-size:" +
        resumeSizes[draft.size] +
        "pt!important}",
    draft.spacing &&
      "body,li,p,.entry,.skills,.job{line-height:" +
        resumeSpacing[draft.spacing] +
        "!important}",
    watermark &&
      'body:after{content:"Handpick";position:fixed;inset:0;display:grid;place-items:center;font:700 112px/1 Arial;letter-spacing:-5px;color:rgba(187,20,41,.14);transform:rotate(-32deg);pointer-events:none;z-index:1000}',
  ]
    .filter(Boolean)
    .join("");
  return overrides ? html.replace("</style>", overrides + "</style>") : html;
}
function documentHTML(data, sampleIndex) {
  const { layout: i, color } = templates[data.template] || templates[0];
  const d = Object.fromEntries(
    [
      ...Object.keys(example),
      "website",
      "projects",
      "training",
      "languages",
    ].map((k) => [k, esc(data[k])]),
  );
  const social = linkedinProfile(data.linkedin);
  d.linkedin = social
    ? '<a href="' +
      social.url +
      '">linkedin.com/in/' +
      esc(social.username) +
      "</a>"
    : "";
  if (i >= firstReference)
    return referenceHTML(i, color, d, data.photo, sampleIndex);
  // Keep optional sections visible when switching back to a classic design.
  d.portrait = validPhoto(data.photo)
    ? '<img alt="" class="portrait" src="' + data.photo + '">'
    : "";
  if (d.website || d.linkedin)
    d.location = [d.location, d.website, d.linkedin]
      .filter(Boolean)
      .join(" · ");
  if (d.projects)
    d.experience = [d.experience, "Projects\n" + d.projects]
      .filter(Boolean)
      .join("\n\n");
  if (d.training)
    d.education = [d.education, "Training\n" + d.training]
      .filter(Boolean)
      .join("\n\n");
  if (d.languages)
    d.skills = [d.skills, d.languages].filter(Boolean).join(", ");
  d.skills = d.skills.replaceAll(" | ", " · ");
  if (i >= 12) {
    const initials = String(data.name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0])
      .join("")
      .toUpperCase();
    return renderDesign(newDesigns[i - 12], color, d, esc(initials));
  }
  const css = [
    "header{border-bottom:5px solid var(--ink)}h2{letter-spacing:3px}",
    "body{font-family:Georgia}header{text-align:center}h2{border-bottom:1px solid;padding-bottom:6px}",
    "header{background:var(--ink);color:white;padding:34px}h1{color:white} main{display:grid;grid-template-columns:2fr 1fr;gap:36px}aside{padding-left:20px;border-left:1px solid var(--ink)}",
    "h1{font-family:Georgia;font-size:54px}header{border-top:8px solid var(--ink);padding-top:22px}section{display:grid;grid-template-columns:165px 1fr;padding-top:25px;border-bottom:1px solid #ddd}h2,p{margin:0 0 22px}",
    "header{border:2px solid var(--ink);padding:28px;text-align:center}h2{border-left:6px solid;padding-left:12px}",
    "body{font-family:Georgia}h1{font-style:italic} main{display:grid;grid-template-columns:1fr 2fr;gap:30px}aside{grid-area:1 / 1}h2{border-top:1px solid;padding-top:10px}",
    "header{background:var(--ink);padding:40px;text-align:center;color:white}h1{color:white;text-transform:uppercase;font-size:38px}h2{letter-spacing:4px}",
    'body{font-family:Courier New, monospace;font-size:15px}header{border-bottom:2px dashed var(--ink)}h2:before{content:"/ "}',
    "header{border-left:10px solid var(--ink);padding:10px 22px}h1{letter-spacing:-2px}h2{text-transform:none;font-size:23px;letter-spacing:0}",
    "h1{font-family:Georgia}h2{background:var(--ink);color:white;padding:8px 14px}",
    "header{text-align:center;border-bottom:3px double var(--ink)}h1{font:56px Georgia}h2{font:italic 24px Georgia;text-transform:none}main{display:grid;grid-template-columns:1.8fr 1fr;gap:36px}",
    "h1{font-size:34px;font-weight:400;letter-spacing:4px;text-transform:uppercase}header{text-align:right}section{border-top:1px solid #ddd}h2{margin-top:18px}p{margin-bottom:28px}",
  ][i];
  const block = (key, title) =>
    d[key]
      ? "<section><h2>" + title + "</h2><p>" + d[key] + "</p></section>"
      : "";
  return `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><style>@page{size:A4;margin:16mm}*{box-sizing:border-box}body{--ink:${color};margin:0;color:#20232b;font:16px/1.55 Arial,sans-serif;overflow-wrap:anywhere}header{padding-bottom:24px;font-size:14px}h1{font-size:46px;line-height:1.12;color:var(--ink);margin:0 0 8px}strong{display:block;font-size:21px;font-weight:400;margin-bottom:14px}h2{font-size:14px;letter-spacing:1.6px;text-transform:uppercase;color:var(--ink);margin:30px 0 10px;break-after:avoid}p{white-space:pre-line;margin:0} ${css} header:has(img){display:flex;align-items:center;gap:22px}header img{border-radius:50%;width:108px;height:108px;object-fit:cover;flex:none}header>div{min-width:0;flex:1} @media screen{body{padding:16mm;background:white}}</style><body><header>${d.portrait}<div><h1>${d.name}</h1><strong>${d.role}</strong>${[d.email, d.phone, d.location].filter(Boolean).join(" &nbsp; • &nbsp; ")}</div></header><main><article>${block("summary", "Profile")}${block("experience", "Experience")}</article><aside>${block("skills", "Skills")}${block("education", "Education")}</aside></main></body></html>`;
}
