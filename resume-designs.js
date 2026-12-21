// Local, self-contained designs shared by the preview and the offline PDF renderer.
// Each entry specifies a reading order, a type treatment and its suggested palette.
const serif = "font-family:Georgia,serif";
const ruled = "h2{padding-bottom:5px;border-bottom:1px solid}";
const split =
  "header{display:flex;justify-content:space-between;gap:22px}header .contact{display:block;max-width:40%;text-align:right;align-self:center}header .contact span{display:block}";
const initials =
  ".monogram{display:grid;place-items:center;width:80px;height:80px;background:var(--ink);color:white;font:34px Georgia;letter-spacing:-2px;flex:none}";
const steps =
  ".experience .job{border-left:1px solid var(--ink);padding:0 0 22px 19px;position:relative;margin:0}.experience .job:before{content:'';position:absolute;left:-5px;top:6px;border-radius:50%;background:var(--ink);height:9px;width:9px}";
const tags =
  ".skill{background:var(--wash);padding:5px 9px;border-radius:4px;display:inline-block;margin:0 5px 7px 0;font-size:14px}.skill+.skill:before{content:none}";
const banner =
  "header{padding:32px;background:var(--ink);color:white}header h1,header .role{color:white}";
const lineTitle =
  "h2{display:flex;gap:15px;align-items:center}h2:after{content:'';height:1px;background:currentColor;flex:1}";
const numbers =
  "body{counter-reset:section}h2:before{counter-increment:section;content:counter(section,decimal-leading-zero)' / ';opacity:.7}";
const darkRail =
  "aside{background:var(--ink);color:white;padding:29px 20px}aside h2{color:white;border-bottom:1px solid #ffffff70;padding-bottom:9px}aside .contact{color:white}article{padding:22px 0}.columns{min-height:975px}";
const normalHead =
  "h2{text-transform:none;letter-spacing:-.4px;font-size:21px}";
const rows =
  "section{display:grid;grid-template-columns:145px 1fr;gap:22px;border-top:1px solid #bbb;padding-top:17px}h2{margin:0}";
import { referenceStyles } from "./reference-resume.js";
export const newDesigns = [
  [
    "Atlas",
    "Professional",
    "rail",
    4,
    darkRail +
      initials +
      " .monogram{border:1px solid #ffffff94;border-radius:50%;margin:3px auto 35px;width:108px;height:108px;font:44px Georgia}h1{font-size:52px}header{border-bottom:3px solid var(--ink);padding-bottom:24px}.role{letter-spacing:2px;font-size:17px}",
  ],
  [
    "Folio",
    "Simple",
    "plain",
    0,
    "body{" +
      serif +
      "}header{text-align:center;border-top:4px double;border-bottom:1px solid;padding:24px 10px 20px}.contact{justify-content:center}h1{font-size:58px;font-weight:400;letter-spacing:-2px}.role{font:14px Arial;letter-spacing:4px;text-transform:uppercase}h2{text-align:center;letter-spacing:3px}" +
      lineTitle +
      "h2:before{content:'';height:1px;flex:1;background:currentColor}",
  ],
  [
    "Muse",
    "Creative",
    "left",
    3,
    initials +
      "header{display:flex;flex-wrap:wrap;align-items:center;padding:30px;background:var(--wash);gap:20px}header .contact{margin-top:4px;flex-basis:100%}.monogram{border-radius:50% 50% 0 50%}h1{font:48px Georgia;letter-spacing:-2px}h2{font:italic 23px Georgia;text-transform:none;letter-spacing:0}aside{padding-right:24px;border-right:1px solid var(--ink)}",
  ],
  [
    "Meridian",
    "Modern",
    "plain",
    2,
    split +
      steps +
      tags +
      "header{border-left:10px solid var(--ink);padding:10px 0 10px 22px}.role{letter-spacing:1px}.summary{background:var(--wash);padding:20px}h2{letter-spacing:2px}",
  ],
  [
    "Harbor",
    "Professional",
    "columns",
    0,
    banner +
      "header{border-radius:0 48px 0 0}h1{font-size:48px}aside{background:var(--wash);padding:0 21px 25px}" +
      normalHead,
  ],
  [
    "Breeze",
    "Modern",
    "left",
    4,
    split +
      "h1{font-weight:400}header{border-bottom:6px solid var(--ink);padding-bottom:24px}.columns{gap:44px}aside h2{background:var(--ink);color:white;padding:7px 11px}.job b{color:var(--ink)}",
  ],
  [
    "Ledger",
    "Simple",
    "plain",
    0,
    rows +
      split +
      "header{align-items:center}h1{font:42px Georgia}.role{font-size:16px}section{margin-top:21px}h2{font-size:13px;letter-spacing:1px}",
  ],
  [
    "Petal",
    "Creative",
    "columns",
    1,
    initials +
      lineTitle +
      "header{text-align:center;padding:17px;background:var(--wash);border-radius:145px 145px 0 0}.monogram{border-radius:100%;margin:-10px auto 6px;width:60px;height:60px;font-size:25px}.contact{justify-content:center}h1{font:italic 43px Georgia}.role{font-size:17px}aside h2{letter-spacing:0}",
  ],
  [
    "Pillar",
    "Professional",
    "rail-right",
    2,
    darkRail +
      "header{border-top:8px solid var(--ink);padding-top:21px}h1{font:50px Georgia}.columns{grid-template-columns:2fr 1fr}aside{padding-top:40px}h2{letter-spacing:2px}",
  ],
  [
    "Baseline",
    "Simple",
    "focus",
    4,
    ruled +
      "h1{font-weight:600;font-size:37px;letter-spacing:-1px}.role{font-size:18px}.contact{margin-top:14px}h2{font-size:15px;letter-spacing:1px}p{line-height:1.45}",
  ],
  [
    "Signal",
    "Modern",
    "columns",
    1,
    initials +
      tags +
      "header{display:grid;grid-template-columns:94px 1fr;gap:6px 16px;border-bottom:2px solid var(--ink);padding-bottom:22px}.monogram{grid-row:span 2;width:94px;height:94px;border-radius:20px}.contact{margin-top:6px}h1{font-size:41px}aside{border-left:1px solid #ccc;padding-left:20px}",
  ],
  [
    "Edition",
    "Creative",
    "plain",
    3,
    numbers +
      rows +
      "header{padding-bottom:8px}h1{font:62px Georgia;letter-spacing:-3px}.role{text-transform:uppercase;letter-spacing:4px;font-size:15px}h2{font:italic 18px Georgia;text-transform:none;letter-spacing:0}.job b{color:var(--ink)}",
  ],
  [
    "Keystone",
    "Professional",
    "left",
    4,
    ruled +
      "header{border-top:10px solid var(--ink);background:var(--wash);padding:24px}h1{font-size:40px;letter-spacing:0}aside{padding-right:12px}aside .skill{border-bottom:1px dotted #ccc;padding:5px 0}",
  ],
  [
    "Metro",
    "Modern",
    "focus",
    0,
    banner +
      split +
      tags +
      "header{padding:25px}h1{font-size:36px}header .contact{font-size:13px}.role{font-size:18px}h2{border-left:4px solid;padding-left:9px}",
  ],
  [
    "Archive",
    "Simple",
    "plain",
    2,
    split +
      lineTitle +
      "body{" +
      serif +
      "}header{padding:16px 0;border-bottom:1px solid}h1{font-size:41px;font-weight:400}.role{font-style:italic}h2{font:600 14px Arial;letter-spacing:1px}",
  ],
  [
    "Canvas",
    "Creative",
    "rail",
    3,
    initials +
      "aside{padding:22px 18px;background:var(--wash);border-radius:90px 90px 0 0}.monogram{border-radius:50%;margin:0 auto 27px;width:132px;height:132px;font-size:50px}article{padding-top:12px}h1{font:italic 52px Georgia}h2{text-transform:none;letter-spacing:-.5px;font:22px Georgia}",
  ],
  [
    "Summit",
    "Professional",
    "plain",
    4,
    split +
      normalHead +
      "header{border-top:2px solid var(--ink);border-bottom:5px solid var(--ink);padding:19px 0}h1{font:43px Georgia}h2{border-bottom:1px solid #ccc;padding-bottom:6px}.role{font-size:17px}",
  ],
  [
    "Circuit",
    "Modern",
    "left",
    2,
    numbers +
      tags +
      "header{padding:24px 0;border-top:4px solid var(--ink);border-bottom:1px dashed var(--ink)}.role,h2{font-family:'Courier New',monospace}h1{letter-spacing:-2px;font-size:50px}aside h2{font-size:13px;letter-spacing:0}",
  ],
  [
    "Paper",
    "Simple",
    "plain",
    0,
    "body{font-size:15px}h1{font-weight:400;letter-spacing:1px;font-size:37px}.role{font-size:16px}header{padding:0 0 17px;border-bottom:1px solid #aaa}h2{font-size:16px;text-transform:none;letter-spacing:0;margin-bottom:8px}section{margin-top:22px}",
  ],
  [
    "Opal",
    "Creative",
    "rail-right",
    1,
    steps +
      "aside{background:var(--wash);padding:20px 18px;border-top:9px solid var(--ink)}header{padding:25px 0}h1{font:46px Georgia;font-style:italic}h2{font-size:13px}article h2{font:italic 24px Georgia;text-transform:none;letter-spacing:0}",
  ],
  [
    "Regent",
    "Professional",
    "focus",
    3,
    ruled +
      "body{" +
      serif +
      "}header{padding:24px;text-align:center;background:var(--wash);border-top:3px solid var(--ink);border-bottom:3px solid var(--ink)}h1{font-weight:400;font-size:43px}.contact{justify-content:center}.role{font-size:18px}h2{font-size:16px}",
  ],
  [
    "Axis",
    "Modern",
    "plain",
    4,
    numbers +
      split +
      "header{padding:22px 0}.role{font-size:18px}h1{font-weight:800;text-transform:uppercase;font-size:36px}h2{background:var(--wash);padding:8px 14px;border-radius:30px}.job{padding-left:14px}",
  ],
  [
    "Index",
    "Simple",
    "focus",
    0,
    rows +
      "h1{font-size:40px;letter-spacing:0}.role{font-style:italic}header{border-left:4px solid var(--ink);padding-left:20px}h2{font-size:14px;font-weight:400;text-transform:none;letter-spacing:0}section{grid-template-columns:110px 1fr}",
  ],
  [
    "Mosaic",
    "Creative",
    "columns",
    2,
    banner +
      "header{border-left:16px solid #0003;padding:26px}h1{font:46px Georgia}h2{font-size:14px}aside section{border:1px solid var(--ink);padding:18px}article h2{padding:7px 11px;background:var(--wash)}",
  ],
  ...referenceStyles,
];

// Values in d have already been escaped. Do not interpolate raw form data.
export function renderDesign(design, color, d, monogram) {
  const [, , pattern, , treatment] = design;
  const contact = [d.email, d.phone, d.location]
    .filter(Boolean)
    .map((v) => "<span>" + v + "</span>")
    .join("");
  const address = contact ? '<div class="contact">' + contact + "</div>" : "";
  const mark =
    d.portrait ||
    (monogram
      ? '<div class="monogram" aria-hidden="true">' + monogram + "</div>"
      : "");
  const rail = pattern === "rail" || pattern === "rail-right";
  const header =
    "<header>" +
    (rail ? "" : mark) +
    '<div class="identity"><h1>' +
    d.name +
    '</h1><div class="role">' +
    d.role +
    "</div></div>" +
    (rail ? "" : address) +
    "</header>";
  const block = (key, title, html) =>
    d[key].trim()
      ? '<section class="' +
        key +
        '"><h2>' +
        title +
        "</h2><div>" +
        html +
        "</div></section>"
      : "";
  const summary = block("summary", "Profile", "<p>" + d.summary + "</p>");
  const skills = block(
    "skills",
    "Skills",
    d.skills
      .split(/[,\n]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => '<span class="skill">' + s + "</span>")
      .join(""),
  );
  const education = block(
    "education",
    "Education",
    "<p>" + d.education + "</p>",
  );
  const experience = block(
    "experience",
    "Experience",
    d.experience
      .trim()
      .split(/\n\s*\n/)
      .map((job) => {
        const [first, ...rest] = job.split("\n");
        return (
          '<div class="job">' +
          (rest.length && first.length < 115 && !/^[-•]/.test(first)
            ? "<b>" + first + "</b><p>" + rest.join("\n") + "</p>"
            : "<p>" + job + "</p>") +
          "</div>"
        );
      })
      .join(""),
  );
  const side =
    "<aside>" + (rail ? mark + address : "") + skills + education + "</aside>";
  const article =
    "<article>" + (rail ? header : "") + summary + experience + "</article>";
  const left = pattern === "rail" || pattern === "left";
  const content =
    pattern === "plain"
      ? header + summary + experience + skills + education
      : pattern === "focus"
        ? header + summary + skills + experience + education
        : (rail ? "" : header) +
          '<main class="columns ' +
          (left ? "left" : "right") +
          '">' +
          (left ? side + article : article + side) +
          "</main>";
  const css =
    "@page{size:A4;margin:13mm}*{box-sizing:border-box}body{margin:0;--ink:" +
    color +
    ";--wash:color-mix(in srgb,var(--ink) 10%,white);font:16px/1.5 Arial,sans-serif;color:#20272c;background:white;overflow-wrap:anywhere;print-color-adjust:exact}";
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><style>' +
    css +
    'body{padding:0}h1,h2,p{margin:0}h1{font:bold 46px/1.1 Arial;letter-spacing:-1.6px;color:var(--ink)}.role{font-size:20px;color:var(--ink);margin-top:5px}header{break-inside:avoid}.contact{font-size:14px;display:flex;flex-wrap:wrap;gap:3px 18px;margin-top:16px}.columns{display:grid;gap:32px;grid-template-columns:minmax(0,2.05fr) minmax(0,1fr)}.columns.left{grid-template-columns:minmax(0,1fr) minmax(0,2.05fr)}main>*{min-width:0}aside .contact{display:grid;gap:11px;font-size:14px}section{margin-top:28px}p{white-space:pre-line;orphans:2;widows:2}h2{font-size:15px;line-height:1.3;text-transform:uppercase;letter-spacing:1.7px;margin-bottom:12px;color:var(--ink);break-after:avoid}.job+.job{margin-top:20px}.job b{display:block;margin-bottom:5px;break-after:avoid}.skill+.skill:before{content:"  •  ";white-space:pre}aside .skill{display:block;margin:4px 0}aside .skill+.skill:before{content:none}.monogram{display:none}' +
    treatment +
    ".portrait{object-fit:cover;border-radius:50%;width:100px;height:100px;display:block;flex:none}aside .portrait{margin:0 auto 18px}header:has(.portrait){display:grid;grid-template-columns:104px minmax(0,1fr);gap:8px 20px;align-items:center}header .portrait{grid-column:1;grid-row:1/3}header:has(.portrait) :is(.identity,.contact){grid-column:2;min-width:0;max-width:100%;margin:0;text-align:left;justify-content:start}header:has(.portrait) h1{font-size:37px}" +
    "@media screen{body{padding:13mm}}@media print{body{padding:0}}</style><body>" +
    content +
    "</body></html>"
  );
}
