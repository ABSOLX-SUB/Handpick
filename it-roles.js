// Each specialty supplies the questions for the later steps. Role-specific
// skills appear first. Suggestions never become resume text until selected.
const role = (title, aliases = [], skills = "") => ({ title, aliases, skills });
export const itSpecialties = [
  {
    name: "Software development",
    roles: [
      role("Software Engineer", ["SE", "Software Engineering", "SWE"]),
      role("Software Developer"),
      role("Associate Software Engineer", ["ASE"]),
      role("Senior Software Engineer", ["SSE"]),
      role("Principal Software Engineer"),
      role("Software Architect"),
      role("Application Developer"),
      role("Java Developer", [], "Java, Spring Boot, Maven"),
      role("Python Developer", [], "Python, Django, FastAPI"),
      role(
        ".NET Developer",
        ["Dotnet Developer", "C# Developer"],
        "C#, .NET, ASP.NET Core",
      ),
      role("C++ Developer", [], "C++, CMake, C"),
      role("Go Developer", ["Golang Developer"], "Go, gRPC"),
      role("Rust Developer", [], "Rust, Cargo"),
      role("Software Engineering Intern", [
        "Software Engineer Intern",
        "Software Developer Intern",
      ]),
    ],
    skills:
      "Python, SQL, Java, JavaScript, TypeScript, Git, REST APIs, Unit testing, Linux, Docker, Code review",
    skillQuestion: "Which languages, platforms and tools do you use?",
    work: "Which feature or service did you build, and how did you test it?",
    result:
      "Describe your code changes, test conditions and the effect on users or system performance.",
    project: "Which application or service shows your development work?",
    projectHint:
      "Name the stack, explain your contribution and link to a demo or repository if public.",
  },
  {
    name: "Web development",
    roles: [
      role(
        "Frontend Developer",
        ["Front-End Engineer", "Frontend Engineer", "UI Developer"],
        "HTML, CSS, React, TypeScript, Accessibility",
      ),
      role(
        "Backend Developer",
        ["Back-End Engineer", "Backend Engineer"],
        "REST APIs, SQL, Node.js, PostgreSQL, Redis",
      ),
      role(
        "Full Stack Developer",
        ["Full-Stack Engineer", "Full Stack Software Engineer"],
        "React, Node.js, SQL",
      ),
      role("Web Developer"),
      role("React Developer", ["React.js Developer"], "React, Redux, Next.js"),
      role("Angular Developer", [], "Angular, RxJS"),
      role("Vue.js Developer", ["Vue Developer"], "Vue.js, Nuxt"),
      role(
        "Node.js Developer",
        ["Node Developer"],
        "Node.js, Express, MongoDB",
      ),
      role("PHP Developer", [], "PHP, Laravel, MySQL"),
      role("WordPress Developer", [], "WordPress, PHP, WooCommerce"),
      role("Shopify Developer", [], "Shopify, Liquid"),
      role("MERN Stack Developer", [], "MongoDB, Express, React, Node.js"),
      role("Web Development Intern", ["Web Developer Intern"]),
    ],
    skills:
      "JavaScript, TypeScript, Git, API integration, HTML, CSS, Testing, Web performance, Responsive design",
    skillQuestion: "Which web technologies do you build and test with?",
    work: "Which pages, APIs or user journeys did you improve?",
    result:
      "Describe your implementation and a change you measured in load time, reliability or completion rates.",
    project: "Which website or web application can you demonstrate?",
    projectHint:
      "Explain which parts you implemented and include a public link if available.",
  },
  {
    name: "Mobile development",
    roles: [
      role("Mobile App Developer", ["Mobile Engineer", "Mobile Developer"]),
      role(
        "Android Developer",
        ["Android Engineer"],
        "Kotlin, Jetpack Compose, Java, Android Studio",
      ),
      role(
        "iOS Developer",
        ["iPhone Developer", "iOS Engineer"],
        "Swift, SwiftUI, UIKit, Xcode",
      ),
      role("Flutter Developer", [], "Flutter, Dart"),
      role("React Native Developer", [], "React Native, TypeScript, Expo"),
      role("Mobile Development Intern"),
    ],
    skills:
      "Mobile UI, API integration, Firebase, Push notifications, Offline storage, App testing, Git, Crash reporting, App releases",
    skillQuestion:
      "Which mobile platforms, languages and frameworks do you use?",
    work: "What app feature did you ship and how did it perform on different devices?",
    result:
      "Mention the platform, your part in the release and any change in crashes, start time or user adoption.",
    project: "Which mobile app did you build or publish?",
    projectHint:
      "Describe the platform, a technical challenge and how you tested it. Include a store link if available.",
  },
  {
    name: "Data & analytics",
    roles: [
      role("Data Analyst", ["Data Analytics"]),
      role("Business Intelligence Analyst", ["BI Analyst"]),
      role(
        "Power BI Developer",
        ["BI Developer"],
        "Power BI, DAX, Power Query",
      ),
      role("Tableau Developer", [], "Tableau, SQL"),
      role("Reporting Analyst", ["MIS Analyst"]),
      role("Product Analyst", [], "A/B testing, Funnel analysis"),
      role("Data Visualisation Specialist", ["Data Visualization Specialist"]),
      role("Data Quality Analyst", [], "Data profiling, Data validation"),
      role("Data Governance Analyst", [], "Data catalogues, Data lineage"),
      role("Data Analyst Intern", ["Data Analytics Intern"]),
    ],
    skills:
      "SQL, Excel, Power BI, Python, Tableau, pandas, Data cleaning, Data visualisation, Statistics, Dashboard design, DAX",
    skillQuestion: "Which tools do you use to analyse and report data?",
    work: "What question did you investigate and what decision followed?",
    result:
      "Describe your data sources, how you checked the figures and what someone did with your analysis.",
    project: "Which analysis or dashboard helped someone make a decision?",
    projectHint:
      "Give the dataset size, method, finding and limitations. Share only public or anonymised examples.",
    course: "BSc in Statistics or Data Analytics",
    training: "Analytics, SQL or business intelligence training",
  },
  {
    name: "Data engineering & databases",
    roles: [
      role("Data Engineer", [], "Apache Spark, Airflow, Kafka"),
      role("Analytics Engineer", [], "dbt, Data modelling"),
      role(
        "Database Administrator",
        ["DBA"],
        "Database backups, Query optimisation, Replication",
      ),
      role("SQL Developer", [], "SQL, Stored procedures"),
      role("Database Developer"),
      role("Data Architect"),
      role("ETL Developer", ["ETL Engineer"], "ETL, Data validation"),
      role("Data Warehouse Engineer", [], "Snowflake, BigQuery, Redshift"),
      role("Big Data Engineer", [], "Hadoop, Apache Spark"),
    ],
    skills:
      "SQL, Python, PostgreSQL, MySQL, Data modelling, ETL, Data quality, Data warehousing, Monitoring, Azure Data Factory",
    skillQuestion:
      "Which databases, pipelines and data platforms do you work with?",
    work: "What data pipeline or database did you build or maintain?",
    result:
      "Explain the scale, how you handled data quality and any change in processing time or reliability.",
    project: "Which dataset or migration did you manage?",
    projectHint:
      "Explain the sources, transformations, validation and how downstream users received the data.",
  },
  {
    name: "AI & machine learning",
    roles: [
      role(
        "AI Engineer",
        ["Artificial Intelligence Engineer"],
        "Python, Model evaluation",
      ),
      role(
        "Machine Learning Engineer",
        ["ML Engineer"],
        "PyTorch, TensorFlow, Model deployment",
      ),
      role(
        "Data Scientist",
        ["Data Science"],
        "Statistics, pandas, scikit-learn",
      ),
      role(
        "Generative AI Engineer",
        ["GenAI Engineer", "LLM Engineer"],
        "LLMs, Retrieval augmented generation, Evaluation",
      ),
      role(
        "NLP Engineer",
        ["Natural Language Processing Engineer"],
        "NLP, Transformers",
      ),
      role(
        "Computer Vision Engineer",
        ["CV Engineer"],
        "OpenCV, Image classification",
      ),
      role("MLOps Engineer", [], "MLflow, Kubernetes, Model monitoring"),
      role("AI Research Scientist"),
      role("Prompt Engineer", [], "Prompt design, Evaluation, LLMs"),
      role("Data Science Intern"),
      role("Machine Learning Intern", ["AI Intern"]),
    ],
    skills:
      "Python, SQL, Machine learning, scikit-learn, Model evaluation, Feature engineering, pandas, PyTorch, Statistics, Git",
    skillQuestion:
      "Which models, frameworks and evaluation methods do you use?",
    work: "What prediction or automation problem did you tackle?",
    result:
      "Explain your model choice, the baseline you compared it with and how you measured performance.",
    project: "Which model or experiment best demonstrates your work?",
    projectHint:
      "Describe the dataset, validation method, results on unseen data and any limitations.",
    course: "BSc in Data Science or Artificial Intelligence",
    training: "Machine learning, data science or model deployment courses",
  },
  {
    name: "Cloud & DevOps",
    roles: [
      role(
        "DevOps Engineer",
        ["Dev Ops Engineer", "CI/CD Engineer"],
        "CI/CD, Docker, Kubernetes, Terraform",
      ),
      role(
        "Site Reliability Engineer",
        ["SRE"],
        "Observability, Incident response, Prometheus, Grafana",
      ),
      role("Cloud Engineer"),
      role("AWS Cloud Engineer", ["AWS Engineer"], "AWS, EC2, CloudFormation"),
      role("Azure Cloud Engineer", ["Azure Engineer"], "Azure, Bicep"),
      role("Google Cloud Engineer", ["GCP Engineer"], "Google Cloud, GKE"),
      role("Platform Engineer"),
      role("Cloud Architect", ["Cloud Solutions Architect"]),
      role("Cloud Support Engineer"),
      role("Release Engineer", ["Build Engineer"]),
      role("DevSecOps Engineer", [], "Security automation, Policy as code"),
      role("DevOps Intern"),
    ],
    skills:
      "Linux, Docker, Kubernetes, Terraform, CI/CD, AWS, Azure, GitHub Actions, Python, Monitoring, Incident response",
    skillQuestion: "Which cloud platforms and deployment tools do you use?",
    work: "How did you improve deployment speed, uptime or infrastructure cost?",
    result:
      "Describe the environment, your automation or reliability work and a before-and-after measure.",
    project: "Which infrastructure or delivery project did you own?",
    projectHint:
      "Explain what you automated, how the team validated changes and the effect on deployments.",
    training: "Cloud platforms, Kubernetes or infrastructure certifications",
  },
  {
    name: "Cybersecurity",
    roles: [
      role("Cybersecurity Analyst", [
        "Cyber Security Analyst",
        "Information Security Analyst",
      ]),
      role(
        "SOC Analyst",
        ["Security Operations Analyst"],
        "SIEM, Alert triage, Microsoft Sentinel",
      ),
      role("Security Engineer"),
      role(
        "Cloud Security Engineer",
        [],
        "Cloud security, IAM, Policy management",
      ),
      role(
        "Application Security Engineer",
        ["AppSec Engineer"],
        "Secure code review, Threat modelling",
      ),
      role("Information Security Officer"),
      role("Security Architect"),
      role("Incident Response Analyst", ["Incident Responder"]),
      role(
        "Identity and Access Management Analyst",
        ["IAM Analyst"],
        "Access reviews, Single sign-on, IAM",
      ),
      role(
        "GRC Analyst",
        ["Governance Risk and Compliance Analyst"],
        "Risk assessment, ISO 27001, Audit preparation",
      ),
      role("IT Auditor", ["Information Systems Auditor"]),
      role("Penetration Tester", ["Ethical Hacker"]),
      role("Cybersecurity Intern"),
    ],
    skills:
      "Incident response, Security monitoring, SIEM, Risk assessment, Access control, Log analysis, Security policies, Compliance, Linux, Networking",
    skillQuestion:
      "Which security tools, controls and frameworks have you used?",
    work: "What security risk did you help reduce and how did you verify the improvement?",
    result:
      "Describe your responsibility and the outcome without sharing private incident details or system identifiers.",
    project: "What security improvement did you help deliver?",
    projectHint:
      "Explain the goal, your contribution and how the team verified the result.",
    course: "BSc in Cybersecurity",
    training: "Information security, risk or compliance certifications",
  },
  {
    name: "QA & testing",
    roles: [
      role("QA Engineer", [
        "Quality Assurance Engineer",
        "Software Quality Engineer",
        "QA",
      ]),
      role("Software Tester", ["Test Engineer"]),
      role(
        "Manual QA Tester",
        ["Manual Tester"],
        "Manual testing, Exploratory testing",
      ),
      role(
        "QA Automation Engineer",
        ["Automation Test Engineer", "Test Automation Engineer"],
        "Selenium, Playwright, Cypress, CI/CD",
      ),
      role("Software Development Engineer in Test", ["SDET"]),
      role(
        "Performance Test Engineer",
        ["Performance Tester"],
        "JMeter, k6, Load testing",
      ),
      role("Mobile QA Engineer", [], "Appium, Device testing"),
      role("QA Lead", ["Test Lead"]),
      role("QA Analyst"),
      role("QA Intern", ["Quality Assurance Intern"]),
    ],
    skills:
      "Test planning, Regression testing, Test cases, Jira, API testing, Postman, SQL, Selenium, Playwright, Defect reporting",
    skillQuestion: "Which testing methods, tools and frameworks do you use?",
    work: "Which release did you test and what defects or risks did you identify?",
    result:
      "Describe the test coverage, how you reproduced issues and the effect on release quality.",
    project: "Which test suite or quality improvement did you deliver?",
    projectHint:
      "Give the number of scenarios, the tools you used and any change in testing time or escaped defects.",
    training: "Software testing, automation or ISTQB qualifications",
  },
  {
    name: "Networking & infrastructure",
    roles: [
      role("Network Engineer"),
      role("Network Administrator"),
      role("Network Support Engineer"),
      role("NOC Engineer", [
        "Network Operations Center Engineer",
        "NOC Analyst",
      ]),
      role("Infrastructure Engineer"),
      role(
        "Systems Administrator",
        ["System Administrator", "Sysadmin"],
        "Active Directory, Windows Server, Linux",
      ),
      role("Systems Engineer", ["System Engineer"]),
      role("Linux Administrator", [], "Linux, Bash, Ansible"),
      role(
        "Windows Server Administrator",
        [],
        "Windows Server, PowerShell, Active Directory",
      ),
      role("Data Centre Technician", ["Data Center Technician"]),
      role("Telecommunications Engineer", ["Telecom Engineer"]),
      role("Network Architect"),
      role("Network Engineering Intern"),
    ],
    skills:
      "TCP/IP, Routing, Switching, DNS, DHCP, VPN, Network monitoring, Cisco, Linux, Virtualisation, Troubleshooting",
    skillQuestion:
      "Which network technologies and operating systems do you manage?",
    work: "Which sites, networks or systems did you support?",
    result:
      "Describe the scale, your part in a change or recovery and its impact on availability or response time.",
    project: "Which network or infrastructure upgrade did you deliver?",
    projectHint:
      "Explain the scope, your responsibilities and how you checked service continuity.",
    training: "Networking, systems administration or vendor certifications",
  },
  {
    name: "IT support & services",
    roles: [
      role("IT Support Specialist", [
        "IT Support",
        "ICT Officer",
        "IT Officer",
      ]),
      role("IT Support Engineer", ["ICT Support Engineer"]),
      role("Help Desk Technician", ["Helpdesk Analyst", "Help Desk Support"]),
      role("Service Desk Analyst"),
      role("Desktop Support Engineer"),
      role("Application Support Engineer"),
      role("Technical Support Engineer"),
      role("IT Technician", ["Computer Technician", "Hardware Technician"]),
      role("IT Executive", ["IT Assistant", "ICT Executive"]),
      role("IT Service Manager", ["ITSM Manager"]),
      role("IT Support Intern", ["IT Intern"]),
    ],
    skills:
      "Troubleshooting, Windows, Microsoft 365, Active Directory, ServiceNow, Ticket management, Hardware support, Remote support, ITIL, Customer service",
    skillQuestion:
      "Which devices, applications and support systems do you know?",
    work: "Who did you support and which issues did you resolve?",
    result:
      "Mention ticket volume, the tools you used and a result such as faster resolution or fewer repeat requests.",
    project: "Which support process did you improve?",
    projectHint:
      "Explain how an onboarding guide, device rollout or help article made work easier for users.",
    training:
      "IT service management, desktop support or hardware certifications",
  },
  {
    name: "UX, UI & design",
    roles: [
      role("UI/UX Designer", ["UX/UI Designer", "UI UX Engineer"]),
      role("UX Designer", ["User Experience Designer"]),
      role("UI Designer", ["User Interface Designer"]),
      role("Product Designer"),
      role("UX Researcher"),
      role("Interaction Designer"),
      role("UX Writer", ["Content Designer"]),
      role("Design Systems Engineer"),
      role("UI/UX Design Intern"),
    ],
    skills:
      "Figma, Prototyping, Wireframing, User research, Usability testing, Accessibility, Design systems, Journey mapping, Information architecture",
    skillQuestion: "Which design and research methods do you use?",
    work: "Which user problem did you identify and how did you test your design?",
    result:
      "Describe the research, what you changed and what happened when users tried the new version.",
    project: "Which portfolio case study best shows your decisions?",
    projectHint:
      "Include the problem, your contribution, feedback, revisions and a portfolio link.",
    course: "Degree or diploma in Interaction Design",
    training: "Design, accessibility or user research courses",
  },
  {
    name: "Product, business & delivery",
    roles: [
      role(
        "Business Analyst",
        ["IT Business Analyst", "BA"],
        "Requirements gathering, Process mapping, SQL",
      ),
      role("Business Systems Analyst", ["Systems Analyst"]),
      role(
        "Product Manager",
        ["Technical Product Manager"],
        "Product strategy, Roadmaps, Product analytics",
      ),
      role("Product Owner", [], "Backlog management, User stories"),
      role("IT Project Manager", [
        "Technical Project Manager",
        "Project Manager",
        "Remote Project Manager",
      ]),
      role("Technical Program Manager", ["TPM"]),
      role("Scrum Master", [], "Scrum, Sprint planning, Facilitation"),
      role("Agile Coach"),
      role("Delivery Manager", ["Service Delivery Manager"]),
      role("Project Coordinator"),
      role("PMO Analyst"),
      role("Business Analyst Intern"),
    ],
    skills:
      "Stakeholder management, Agile, Scrum, Jira, Confluence, User stories, Requirements analysis, Prioritisation, Risk management, Acceptance testing",
    skillQuestion:
      "How do you turn business needs into work a team can deliver?",
    work: "Which stakeholder problem, product decision or release did you own?",
    result:
      "Describe how you gathered requirements, managed competing priorities and measured the business result.",
    project: "Which product or business change did you deliver?",
    projectHint:
      "Explain the scope, how you coordinated the team and what the customer gained.",
    course: "Degree in Information Systems or Business Management",
    training:
      "Product, business analysis, Agile or project management training",
  },
  {
    name: "Business applications & automation",
    roles: [
      role("ERP Consultant", ["ERP Functional Consultant"]),
      role("SAP Consultant", [], "SAP S/4HANA, SAP configuration"),
      role("SAP ABAP Developer", [], "ABAP, SAP"),
      role("Salesforce Developer", [], "Apex, Lightning Web Components"),
      role("Salesforce Administrator", [], "Salesforce, Flow Builder"),
      role("CRM Consultant"),
      role("Microsoft Dynamics 365 Consultant", [], "Dynamics 365"),
      role("ServiceNow Developer", [], "ServiceNow, JavaScript"),
      role("Power Platform Developer", [], "Power Apps, Power Automate"),
      role(
        "RPA Developer",
        ["Robotic Process Automation Developer"],
        "UiPath, Process automation",
      ),
      role("Integration Engineer", ["Integration Developer"]),
      role("Implementation Consultant"),
    ],
    skills:
      "Workflow automation, Process mapping, Requirements analysis, System configuration, SQL, Data migration, API integration, User acceptance testing, Training",
    skillQuestion:
      "Which business applications or workflows have you configured?",
    work: "Which business process did you automate, integrate or simplify?",
    result:
      "Name the platform, the department using it and how you measured time saved or errors reduced.",
    project: "Which implementation or migration did you support?",
    projectHint:
      "Explain your role from gathering requirements to testing and user training.",
    training: "Vendor qualifications for your ERP, CRM or automation platform",
  },
  {
    name: "Hardware, embedded & IoT",
    roles: [
      role("Embedded Software Engineer", ["Embedded Systems Engineer"]),
      role("Firmware Engineer", ["Firmware Developer"]),
      role("IoT Engineer", ["Internet of Things Engineer"]),
      role("Hardware Engineer"),
      role("Robotics Software Engineer", [], "ROS, Python"),
      role("FPGA Engineer", [], "VHDL, Verilog"),
      role("Embedded Systems Intern"),
    ],
    skills:
      "C, C++, Microcontrollers, Embedded Linux, RTOS, Python, Sensor integration, UART, SPI, Debugging, Hardware testing",
    skillQuestion: "Which boards, languages and interfaces do you work with?",
    work: "What device or firmware feature did you design and test?",
    result:
      "Explain the hardware constraints, your contribution and changes in power use, latency or reliability.",
    project: "Which prototype or connected device did you build?",
    projectHint:
      "Describe the hardware, software, test setup and what you learned from measurements.",
    course: "BEng in Computer Engineering",
    training: "Embedded systems, electronics or industrial automation training",
  },
  {
    name: "Games & immersive technology",
    roles: [
      role("Game Developer", ["Gameplay Programmer"]),
      role("Unity Developer", [], "Unity, C#"),
      role("Unreal Engine Developer", [], "Unreal Engine, C++, Blueprints"),
      role("AR/VR Developer", ["XR Developer", "VR Developer", "AR Developer"]),
      role("Technical Artist", [], "Blender, Maya, Shaders"),
      role("Game Designer"),
    ],
    skills:
      "Game engines, 3D maths, Animation, Physics, Profiling, Version control, Playtesting, Performance optimisation",
    skillQuestion: "Which game engines, tools and platforms have you used?",
    work: "What mechanic, scene or interactive feature did you create?",
    result:
      "Explain your part in the team and how testing affected playability or performance.",
    project: "Which playable build or technical demo can you share?",
    projectHint:
      "Describe your work, the target platform, feedback and a demo link.",
  },
  {
    name: "IT leadership & consulting",
    roles: [
      role("Technical Lead", ["Tech Lead", "Software Engineering Lead"]),
      role("Engineering Manager", ["Software Engineering Manager"]),
      role("IT Manager", ["IT Director"]),
      role("Head of IT"),
      role("Chief Technology Officer", ["CTO"]),
      role("Chief Information Officer", ["CIO"]),
      role("Chief Information Security Officer", ["CISO"]),
      role("Solutions Architect", ["Solution Architect"]),
      role("Enterprise Architect"),
      role("IT Consultant", ["Technology Consultant"]),
      role("Solutions Engineer", ["Pre-Sales Engineer", "Sales Engineer"]),
      role("Technical Account Manager"),
    ],
    skills:
      "Technical strategy, Solution design, Stakeholder management, Vendor management, Architecture, Team leadership, Budget planning, Risk management, Mentoring",
    skillQuestion:
      "Which technical and business responsibilities do you handle?",
    work: "Which decision or recommendation did you own and who benefited?",
    result:
      "Describe your remit, alternatives considered and the change in cost, delivery, quality or adoption.",
    project: "Which initiative shows your technical judgement?",
    projectHint:
      "Explain the constraints, stakeholders, trade-offs and how you evaluated the result.",
    training: "Architecture, technology strategy or leadership qualifications",
  },
  {
    name: "Technical writing & training",
    roles: [
      role(
        "Technical Writer",
        ["Documentation Specialist"],
        "API documentation, Markdown, Docs as code",
      ),
      role("Developer Advocate", ["Developer Relations Engineer", "DevRel"]),
      role("IT Trainer", ["ICT Trainer", "Technical Trainer"]),
      role("ICT Teacher", ["IT Teacher"]),
      role("Instructional Designer"),
      role("Developer Educator"),
    ],
    skills:
      "Technical writing, Documentation, Git, Markdown, Training delivery, Curriculum design, Tutorials, Learning management systems, User feedback",
    skillQuestion:
      "Which topics do you teach or document, and what tools do you use?",
    work: "What did your readers or learners need to accomplish?",
    result:
      "Describe your audience, the material you created and how you evaluated understanding or adoption.",
    project:
      "Which tutorial, course or documentation project best shows your work?",
    projectHint:
      "Name the audience, your role, and how you used feedback to improve the material.",
  },
];

export const quickRoles = [
  "Software Engineer",
  "Data Analyst",
  "QA Engineer",
  "IT Support Specialist",
  "Frontend Developer",
  "DevOps Engineer",
  "Network Engineer",
  "Cybersecurity Analyst",
];

const normal = (value) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9+#]+/g, " ")
    .trim();
const compact = (value) => normal(value).replaceAll(" ", "");
const catalogue = itSpecialties.flatMap((group) =>
  group.roles.map((job) => ({
    ...job,
    group,
    names: [job.title, ...job.aliases].map(normal),
    specialty: normal(group.name),
    terms: normal(job.skills),
  })),
);

export const roleCount = catalogue.length;
const titles = new Map();
for (const entry of catalogue) {
  for (const name of entry.names) titles.set(compact(name), entry);
}

const withoutLevel = (value) =>
  value.replace(
    /^(?:(?:junior|jr|senior|sr|lead|principal|associate|trainee|entry level|mid level|graduate|staff) )+/,
    "",
  );

export function resolveITRole(title = "") {
  const value = normal(title);
  const base = withoutLevel(value);
  return (
    titles.get(compact(value)) ||
    titles.get(compact(base)) ||
    titles.get(
      compact(base.replace(/ (intern|internship|trainee|i|ii|iii|iv)$/, "")),
    )
  );
}

export function searchITRoles(query = "", specialty = "") {
  const text = normal(query).replace(/\binternships?\b/g, "intern");
  const key = compact(text);
  const words = text.split(" ");
  const ranked = [];
  // Prefer titles and common abbreviations over specialty and technology matches.
  for (const item of catalogue) {
    if (specialty && item.group.name !== specialty) continue;
    if (words.includes("intern") && !item.title.endsWith(" Intern")) continue;
    let rank = Infinity;
    if (!text) rank = 0;
    else if (item.names.some((n) => compact(n) === key)) rank = 0;
    else if (item.names.some((n) => compact(n).startsWith(key))) rank = 1;
    else if (
      item.names.some((n) =>
        words.every((w) => n.split(" ").some((t) => t.startsWith(w))),
      )
    )
      rank = 2;
    else if (item.names.some((n) => compact(n).includes(key)) && key.length > 2)
      rank = 3;
    else if (
      words.every((w) =>
        [item.specialty, item.terms, ...item.names].some((n) =>
          n.split(" ").some((t) => t.startsWith(w)),
        ),
      )
    )
      rank = 4;
    if (Number.isFinite(rank))
      ranked.push({ title: item.title, specialty: item.group.name, rank });
  }
  // Keep the user's full title in the input when suggesting less specific matches.
  const base = withoutLevel(text);
  if (!ranked.length && base !== text) return searchITRoles(base, specialty);
  return ranked.sort((a, b) => a.rank - b.rank);
}

const examples = new Map([
  ["Software Engineer", 0],
  ["Data Analyst", 1],
  ["Product Designer", 2],
  ["Data Analyst Intern", 8],
]);
export function itQuestions(title, fallback) {
  if (!title?.trim()) return fallback;
  const match = resolveITRole(title);
  if (!match) return { ...fallback, example: undefined };
  const { roles, name, skills, ...questions } = match.group;
  return {
    ...fallback,
    ...questions,
    example: examples.get(match.title),
    skills: [
      ...new Set([match.skills, skills].filter(Boolean).join(", ").split(", ")),
    ]
      .slice(0, 12)
      .join(", "),
  };
}
