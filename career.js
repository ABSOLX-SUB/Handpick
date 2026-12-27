export const options = {
  field: [
    "IT",
    "Management",
    "Engineering",
    "Finance",
    "Marketing",
    "Design",
    "Healthcare",
    "Hospitality",
    "Other",
  ],
  stage: [
    "Student",
    "Graduate",
    "Entry level",
    "Mid-level",
    "Senior",
    "Team lead",
    "Manager",
    "Director",
    "Executive",
  ],
  availability: [
    "Immediately",
    "Within 2 weeks",
    "Within a month",
    "In 1–3 months",
    "Flexible",
  ],
  qualification: [
    "High school",
    "Certificate",
    "Diploma",
    "Bachelor’s degree",
    "Master’s degree",
    "Doctorate",
    "Professional qualification",
    "Other",
  ],
  modes: ["Remote", "Hybrid", "On-site"],
  types: ["Full-time", "Part-time", "Contract", "Freelance", "Internship"],
};
export const textLimits = {
  summary: 600,
  education: 650,
  projects: 850,
  training: 400,
  languages: 200,
};
export function careerOf(person) {
  return typeof person.career === "string"
    ? JSON.parse(person.career)
    : person.career || {};
}
export function validateCareer(value, check) {
  const error = "Check your resume details and selections.";
  check(!!value && typeof value === "object" && !Array.isArray(value), error);
  const career = {};
  for (const [name, max] of Object.entries(textLimits)) {
    const v = value[name] ?? "";
    check(typeof v === "string" && v.length <= max, error);
    if (v.trim()) career[name] = v.trim();
  }
  for (const [name, choices] of Object.entries(options)) {
    const v = value[name];
    if (v === undefined || v === "") continue;
    if (name === "types" || name === "modes") {
      check(
        Array.isArray(v) &&
          v.length <= choices.length &&
          v.every((item) => choices.includes(item)),
        error,
      );
      if (v.length) career[name] = [...new Set(v)];
    } else {
      check(choices.includes(v), error);
      career[name] = v;
    }
  }
  return JSON.stringify(career);
}
