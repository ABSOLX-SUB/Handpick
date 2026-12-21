export const demoCompany = {
  company: "Serendib Studio",
  location: "Colombo, Sri Lanka",
};
export const roles = [
  [
    "Product Designer",
    "Figma, Prototyping, User research, Design systems",
    "Hybrid",
    "Design accessible interfaces and test prototypes with users.",
  ],
  [
    "Frontend Engineer",
    "React, TypeScript, CSS, Testing",
    "Remote",
    "Build and maintain accessible web applications.",
  ],
  [
    "Digital Marketing Executive",
    "SEO, Analytics, Social media, Copywriting",
    "On-site",
    "Run search and social campaigns and report results.",
  ],
  [
    "Data Analyst",
    "SQL, Python, Tableau, Excel",
    "Hybrid",
    "Build dashboards and analyze customer behavior.",
  ],
].map(([title, skills, mode, description], i) => ({
  id: i + 1,
  minYears: [4, 3, 2, 3][i],
  budget: [300000, 390000, 190000, 260000][i],
  currency: "LKR",
  radius: mode === "Remote" ? null : 40,
  title,
  skills,
  mode,
  description,
  active: 1,
  location: "Colombo",
  type: "Full-time",
  company: demoCompany.company,
}));
export const candidates = [
  [
    "Amaya Silva",
    "Product Designer",
    "Figma, Prototyping, User research, Design systems",
    "Designed a booking flow and tested prototypes with customers.",
  ],
  [
    "Ravi Perera",
    "Frontend Engineer",
    "React, TypeScript, CSS, Testing",
    "Developed a component library and automated UI tests.",
  ],
  [
    "Nisha Fernando",
    "Marketing Specialist",
    "Social media, Analytics, SEO",
    "Planned campaigns across three channels and tracked conversions.",
  ],
  [
    "Yasmin Rahman",
    "UX Designer",
    "Figma, User interviews, Wireframing, UI design",
    "Interviewed customers and mapped checkout journeys.",
  ],
  [
    "Tharindu Jayasuriya",
    "Data Analyst",
    "SQL, Python, Tableau, Excel",
    "Created dashboards for retail inventory and sales.",
  ],
  [
    "Maya Nathan",
    "Visual Designer",
    "Figma, Illustrator, Branding",
    "Created and documented brand guidelines.",
  ],
  [
    "Anil Kumar",
    "Web Developer",
    "JavaScript, HTML, CSS, React",
    "Delivered mobile-friendly landing pages.",
  ],
  [
    "Tara Wijesinghe",
    "Content Strategist",
    "SEO, Copywriting, Social media",
    "Built editorial calendars for online stores.",
  ],
  [
    "Dev Senanayake",
    "Business Analyst",
    "Excel, SQL, Power BI",
    "Prepared monthly performance dashboards.",
  ],
  [
    "Priya Fernando",
    "Product Designer",
    "Figma, Prototyping, Accessibility",
    "Led accessibility checks for mobile prototypes.",
  ],
  [
    "Zain Ali",
    "Software Engineer",
    "TypeScript, Node.js, Testing",
    "Built integrations and wrote unit tests.",
  ],
  [
    "Kavya Dias",
    "UX Researcher",
    "User research, Figma, Usability testing",
    "Planned moderated usability tests.",
  ],
].map(([name, role, skills, experience], i) => ({
  name,
  role,
  skills,
  experience,
  years: [6, 5, 4, 3, 5, 7, 2, 3, 2, 4, 4, 3][i],
  expected:
    [265, 360, 180, 210, 250, 330, 240, 195, 210, 290, 330, 240][i] * 1000,
  currency: "LKR",
  id: "sample" + i,
  location: ["Colombo", "Kandy", "Galle", "Negombo"][i % 4] + ", Sri Lanka",
  job: [1, 2, 3, 1, 4, 1, 2, 3, 4, 0, 0, 0][i],
}));
export const initial = {
  posted: roles,
  shortlist: [candidates[0], candidates[4]],
  sent: [
    {
      target: candidates[10].id,
      name: candidates[10].name,
      message: "Would you like to discuss our frontend role?",
      created: Date.now() - 86400000,
    },
  ],
};
