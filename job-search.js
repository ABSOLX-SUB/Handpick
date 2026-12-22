import { resolveITRole } from "./it-roles.js";

// A sector query must not become an FTS prefix across every column (e.g. Italy).
const itQuery = /\b(?:it|i\.\s*t|ict|information\s+technology)\b\.?/gi;

export function jobQuery(value) {
  const text = String(value || "").slice(0, 140);
  const rest = text.replace(itQuery, " ");
  if (rest === text) return { keywords: text };

  const remote = /\bremote\b/i.test(rest);
  const keywords = rest
    .replace(
      /\b(?:jobs?|roles?|positions?|vacanc(?:y|ies)|openings?|remote)\b/gi,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(?:^| )in$/i, "");
  const place = keywords.match(/^(?:(.*?) )?in (.+)$/i);
  return {
    it: true,
    remote,
    keywords: place ? place[1] || "" : keywords,
    location: place?.[2],
  };
}

// Imported skills are function · department · industry. An employer's industry
// alone says nothing about the job (e.g. an accountant at a software company).
const technicalTitles = [
  /\b(?:it|ict|information technology|information systems|chief (?:information|technology) officer|help ?desk|service desk|desktop support|sysadmin|systems? admin(?:istrator)?|network(?:ing)? (?:engineer|admin|architect|support|technician))\b/,
  /\b(?:software|programmer|front ?end|back ?end|full ?stack|web (?:design|develop|engineer)\w*|android|ios|mobile app|ui ux|ux (?:design\w*|research\w*)|ui designer|sdet|test automation)\b/,
  /\b(?:cloud|devops|devsecops|sre|site reliability|kubernetes|linux|aws|azure|platform engineer|solutions? architect|forward deployed engineer|firmware|embedded systems?)\b/,
  /\b(?:cyber ?security|infosec|information security|application security|network security|penetration tester|soc analyst|iam engineer)\b/,
  /\b(?:data (?:engineer\w*|analyst|architect|scien\w*|warehouse)|database|analytics engineer|business intelligence|machine learning|artificial intelligence|mlops|ai (?:engineer\w*|developer|solutions?|consultant))\b/,
  /\b(?:java|python|javascript|typescript|react|angular|php|sql|servicenow|sap|salesforce|erp|game|mobile) (?:\w+ )?(?:developer|engineer|architect|consultant|administrator|support)\b/,
  /\b(?:application (?:support|developer)|business systems analyst|net developer|api developer|security incident response)\b/,
];
const nonTechnical =
  /\b(?:sales|recruit\w*|talent acquisition|account executive|marketing|sourcing|purchasing|procurement|business development|accountant|business developer|physical security|revenue strategy|partner manager|alliance manager)\b/;
const technicalCategory =
  /^(?:it|ict|information technology|software engineering|devops & infrastructure|cybersecurity|web, ui & ux design)$/i;
const technicalContext =
  /\b(?:computer software|information technology and services|qa & testing|technical support|javascript|python|typescript|react|sql|linux|java|php|node\.js|data science & analytics)\b/i;

// In the resume catalogue a generic "Project Manager" can choose IT as
// their field. For jobs, use only specialties with unambiguous role names.
const specificRoles = new Set([
  "Software development",
  "Web development",
  "Mobile development",
  "Data engineering & databases",
  "AI & machine learning",
  "Cloud & DevOps",
  "Cybersecurity",
  "QA & testing",
  "Networking & infrastructure",
  "IT support & services",
  "Hardware, embedded & IoT",
]);

export function isITJob(title, skills) {
  const role = String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (!role || nonTechnical.test(role)) return false;
  if (technicalTitles.some((pattern) => pattern.test(role))) return true;

  const tags = String(skills || "");
  const category = tags.split("·", 1)[0].trim();
  if (
    /\b(?:construction|civil engineering|mechanical or industrial engineering)\b/i.test(
      tags,
    )
  )
    return false;
  if (
    technicalCategory.test(category) &&
    /\b(?:engineer\w*|developer|architect|administrator|programmer|consultant|technician|intern|tech(?:nical)? lead|scrum master|support specialist|security|business analyst)\b/.test(
      role,
    )
  )
    return true;
  if (specificRoles.has(resolveITRole(title || "")?.group.name)) return true;
  return (
    technicalContext.test(tags) &&
    /\b(?:developer|qa engineer|integration engineer|systems? engineer|technical support|support engineer|technical lead|scrum master)\b/.test(
      role,
    )
  );
}
