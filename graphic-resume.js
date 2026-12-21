// All content stays selectable. Only the small decorative icons are paths.
const paths = {
  profile: "M17 8a5 5 0 1 1-10 0 5 5 0 0 1 10 0M3 22a9 7 0 1 1 18 0",
  work: "M3 7h18v13H3zM8 7V4h8v3M3 12h18M12 11v3",
  education: "M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v9",
  project: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  email: "M2 5h20v14H2zM2 6l10 8 10-8",
  phone: "M5 3l4 1 1 5-2 2q1 3 5 5l2-2 5 1 1 4q-2 4-9-1Q6 15 4 9 2 5 5 3z",
  location:
    "M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  website:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q9 10 0 20-9-10 0-20",
  linkedin: "M5 9v11M5 4v1M10 9v11M10 13q1-5 5-4t4 5v6",
};
const icon = (name) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
const styles = `
@page{size:A4;margin:10mm}
*{box-sizing:border-box}
body{margin:0;background:white;color:#27313e;--dark:color-mix(in srgb,var(--ink) 72%,#455c80);--tint:color-mix(in srgb,var(--ink) 8%,white);font:14px/1.37 Arial,sans-serif;overflow-wrap:anywhere;print-color-adjust:exact}
@media screen{body{padding:10mm}}
h1,h2,p,ul{margin:0}
h1{font-size:38px;line-height:1.08;letter-spacing:-1.2px;color:var(--ink)}
h2{font-size:15px;line-height:1.22;letter-spacing:1.35px;color:var(--ink);text-transform:uppercase;border-bottom:1.5px solid;padding-bottom:5px;margin-bottom:9px;break-after:avoid}
header{display:flex;align-items:center;gap:20px;break-inside:avoid}
.role{font-size:18px;color:var(--ink);line-height:1.22;margin-top:7px}
p{white-space:pre-line;orphans:2;widows:2}
section+section{margin-top:21px}
.title{display:flex;gap:8px;justify-content:space-between;break-after:avoid}
.title b{font-size:1.09em;color:#182536}
.title>span{font-size:12px;color:#465368;flex:none;max-width:39%;text-align:right}
.org{display:block;line-height:1.25;font-weight:600;color:var(--ink);margin:2px 0}
.entry+.entry{margin-top:14px}
ul{padding-left:17px}
li{padding-left:2px;margin-top:4px;break-inside:avoid}
li::marker{color:var(--ink)}
svg{height:15px;width:15px;flex:none;color:var(--ink)}
.contact{display:flex;flex-wrap:wrap;gap:6px 13px;font-size:12px;line-height:1.3;margin-top:12px}
.contact>div{display:flex;align-items:flex-start;gap:6px;min-width:0}
.contact span,.name,aside,article,header>div{min-width:0}
.contact svg{margin-top:1px}
.portrait{display:block;width:112px;height:112px;object-fit:cover;border-radius:50%;flex:none}
div.portrait{background-image:url(/resume-portraits.webp);background-size:400% 300%}
.columns{display:grid;grid-template-columns:31.5% 68.5%}
aside{font-size:13px}
aside .contact{display:grid;gap:10px;margin:0}
aside section+section{margin-top:22px}
.skills strong{display:block;color:var(--ink)}
.skills>div+div{margin-top:9px}
.skills>div{break-inside:avoid}
.skillset .skill{display:block;margin:5px 0}
.skillset .skill:before{content:"•";color:var(--ink);padding-right:7px}
article h2 i{display:none}
@media screen{.paper{min-height:1047px}}
.dense{font-size:13px;line-height:1.28}
.dense section+section{margin-top:13px}.dense .entry+.entry{margin-top:10px}
.dense h2{margin-bottom:6px}.dense li{margin-top:3px}
`;
const theme = {
  horizon: `
 @page{margin:0 0 9mm}
 @media screen{body{padding:0}.paper{min-height:1122px}}
 @media print{.paper{min-height:287mm}}
 .dense article{line-height:1.34}.dense aside{line-height:1.4}.dense section+section{margin-top:18px}
 .paper{background:linear-gradient(to right,#ebedf0 31.5%,white 31.5%)}
 header{background:var(--dark);min-height:157px;padding:36px 36px 36px 35.5%;position:relative}
 header:has(.portrait){padding-left:35.5%}
 header:not(:has(.portrait)){padding-left:35px}
 h1{font-size:36px;color:white;text-transform:uppercase;letter-spacing:0}
 .role{color:white;letter-spacing:.5px;font-weight:400;font-size:19px}
 .portrait{position:absolute;left:5%;width:21.5%;height:auto;aspect-ratio:1;top:calc(100% - 98px);border:6px solid white;background-color:white}
 aside{padding:29px 20px 23px 24px}
 .paper:has(.portrait) aside{padding-top:104px}
 article{padding:30px 32px 15px 55px}
 h2{letter-spacing:2px;color:var(--dark);font-size:16px}
 aside h2{font-size:14px}
 article section{position:relative}
 article section:before{content:"";position:absolute;left:-27px;top:11px;bottom:2px;border-left:1px solid var(--dark)}
 article h2{position:relative}
 article h2 i{display:grid;place-items:center;position:absolute;left:-40px;top:-3px;width:27px;height:27px;border-radius:50%;background:var(--dark)}
 article h2 svg{color:white}
 .entry{position:relative}
 .entry:before{content:"";position:absolute;left:-30px;top:6px;width:6px;height:6px;border-radius:50%;background:white;border:1px solid var(--dark)}
 `,
  sterling: `
 header{padding-bottom:21px;justify-content:space-between}
 .portrait{border:4px solid var(--tint)}.dense aside{line-height:1.55;font-size:14px}.dense aside section+section{margin-top:25px}
 h1{font-size:40px;text-transform:uppercase;letter-spacing:-1px}
 .role{font-weight:bold;margin:7px 0}
 .columns{grid-template-columns:64% 32%;gap:4%}
 .contact{font-weight:500}
 h2{font-size:17px;color:#202b32;letter-spacing:.35px;border-bottom:2.7px solid var(--ink)}
 .org{color:var(--ink);margin-top:4px}
 .entry+.entry{border-top:1px dashed #bfc6cc;padding-top:12px}
 .skills strong{margin-bottom:3px}
 aside section{padding-bottom:2px}aside .title{display:block}aside .title>span{font-size:12px}
 aside p{line-height:1.56}
 .skillset .skill{display:inline-block;margin:0 4px 6px 0;background:var(--tint);color:var(--ink);padding:4px 7px;border-radius:5px}
 .skillset .skill:before{display:none}
 `,
  northwell: `
 @page{margin:0 0 9mm}
 @media screen{body{padding:0}.paper{min-height:1122px}}
 @media print{.paper{min-height:287mm}}
 .dense article{line-height:1.34}.dense aside{line-height:1.4}.dense section+section{margin-top:18px}
 .columns{min-height:inherit;grid-template-columns:34% 66%;background:linear-gradient(to right,var(--tint) 34%,white 34%);border-top:8px solid var(--ink)}
 aside{padding:29px 22px 20px 26px}.dense article{line-height:1.4;font-size:13.5px}
 article{padding:32px 31px 18px}
 h1{font:normal 39px/1 Georgia;letter-spacing:-1px}
 .role{font-size:16px;margin:10px 0 3px}
 .portrait{border-radius:85px 85px 6px 6px;width:162px;height:162px}
 header{display:block;margin-bottom:22px}aside>.contact{margin-bottom:21px}
 .name{margin-top:18px}
 h2{font-size:14px;color:var(--ink);border-bottom:1.5px solid}
 article h2{font:normal 22px Georgia;text-transform:none;letter-spacing:-.3px}
 .skills strong{margin-bottom:4px}
 `,
  clarity: `
 h1{font-size:35px;letter-spacing:-.65px}
 header{margin-bottom:19px;justify-content:space-between}
 .portrait{width:100px;height:100px;border-radius:12px}
 .contact{margin-top:9px;display:block;font-size:13px}.contact div{display:inline}
 .contact svg{display:none}.contact div+div:before{content:"  |  ";color:#8292a0;white-space:pre}
 h2{text-transform:none;letter-spacing:0px;padding:5px 10px;background:var(--tint);border:0;border-left:3px solid var(--ink);font-size:16px}
 .role{font-size:17px}
 .skills strong,.org{display:inline}
 .skills strong:after{content:" — "}
 .org:before{content:" · "}
 .skills>div+div{margin-top:4px}
 section+section{margin-top:16px}
 `,
};
export function graphicHTML({ kind, color, d, picture, entries, skills }) {
  const section = (name, body, key) =>
    body
      ? `<section><h2>${key ? "<i>" + icon(key) + "</i>" : ""}${name}</h2>${body}</section>`
      : "";
  const para = (x) => (x ? "<p>" + x + "</p>" : "");
  const name = `<div class="name"><h1>${d.name}</h1><div class="role">${d.role}</div></div>`;
  const contact = `<div class="contact">${[
    "phone",
    "email",
    "location",
    "linkedin",
    "website",
  ]
    .filter((k) => d[k])
    .map(
      (k) =>
        "<div>" +
        icon(k) +
        "<span>" +
        d[k].replace(/^Portfolio · /, "") +
        "</span></div>",
    )
    .join("")}</div>`;
  const header = `<header><div>${name}${contact}</div>${picture}</header>`;
  const summary = section(
    kind === "horizon" ? "Profile" : "Summary",
    para(d.summary),
    "profile",
  );
  const work = section("Work experience", entries(d.experience, false), "work");
  const projects = section("Projects", entries(d.projects, false), "project");
  const ed = section("Education", para(d.education), "education");
  const training = section("Certifications", para(d.training));
  const languages = section("Languages", para(d.languages));
  const skill = section(
    "Skills",
    !d.skills || kind === "clarity" || d.skills.includes(" | ")
      ? skills(d.skills, false)
      : '<div class="skillset">' +
          d.skills
            .split(/[,\n]+/)
            .filter((s) => s.trim())
            .map((v) => '<span class="skill">' + v.trim() + "</span>")
            .join("") +
          "</div>",
  );
  const main =
    "<article>" +
    summary +
    work +
    (kind === "sterling" ? "" : projects) +
    ed +
    "</article>";
  const aside =
    "<aside>" +
    section("Contact", contact) +
    skill +
    training +
    languages +
    "</aside>";
  const body =
    kind === "horizon"
      ? `<header>${picture}${name}</header><div class="columns">${aside}${main}</div>`
      : kind === "sterling"
        ? `${header}<div class="columns">${main}<aside>${skill}${projects}${languages}${training}</aside></div>`
        : kind === "northwell"
          ? `<div class="columns"><aside><header>${picture}${name}</header>${contact}${skill}${training}${languages}</aside>${main}</div>`
          : header +
            summary +
            skill +
            work +
            projects +
            ed +
            training +
            languages;
  const dense = d.experience.length + d.projects.length > 1300;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><style>body{--ink:${color}}${styles}${theme[kind]}</style><body class="${dense ? "dense" : ""}"><div class="paper">${body}</div></body></html>`;
}
