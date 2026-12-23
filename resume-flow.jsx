import React, { useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Code2,
  BriefcaseBusiness,
  Cog,
  ChartNoAxesCombined,
  Megaphone,
  Palette,
  Stethoscope,
  Hotel,
  Shapes,
  Layers,
  LockKeyhole,
  Plus,
  Sparkles,
  Trash2,
  Download,
  Maximize2,
  FileText,
  Pencil,
} from "lucide-react";
import {
  layouts,
  templates,
  resumeFonts,
  resumeSizes,
  resumeSpacing,
  pdfPriceUSD,
} from "./resume.js";
import { linkedinProfile, linkedinHint } from "./profile-details.js";
import { LinkedInField, LinkedInLink } from "./profile-details.jsx";
import { DesignOptions, demoFor } from "./resume-studio.jsx";
import { exampleDraft, resumeExamples } from "./resume-examples.js";
import { scrollBehavior } from "./motion.jsx";
import { ITRolePicker } from "./it-role-picker.jsx";
import { itQuestions } from "./it-roles.js";
import "./resume-flow.css";

// Questions are guidance. Only answers the candidate enters go into their resume.
const fields = {
  IT: {
    icon: Code2,
    subtitle: "Software, data & networks",
    example: 0,
    skills:
      "Python, JavaScript, SQL, React, Java, TypeScript, AWS, Git, Linux, Power BI, Network support, API testing",
    skillQuestion: "Which languages, platforms and tools do you use?",
    work: "What did you build or fix? How did you test the change?",
    result:
      "Describe the service, your technical contribution and its impact on speed, reliability or users.",
    project: "Which app, dashboard or system did you build?",
    projectHint:
      "Include your tech stack, the problem it solves and a repository or demo link.",
    course: "BSc in Computer Science",
    training: "Cloud, networking or software certifications",
  },
  Management: {
    icon: BriefcaseBusiness,
    subtitle: "Business, people & operations",
    example: 9,
    roles: [
      "Project Manager",
      "Operations Manager",
      "HR Executive",
      "Business Analyst",
    ],
    skills:
      "Team leadership, Budgeting, Project planning, Operations, Recruitment, Risk management, Excel, Jira, Negotiation, Forecasting",
    skillQuestion: "How do you plan work and lead teams?",
    work: "What team, budget or business process did you manage?",
    result:
      "Describe your decision, the size of the team or budget and the impact on cost, delivery or staff.",
    project: "Which initiative did you lead?",
    projectHint:
      "Name the stakeholders, what you changed and the business outcome.",
    course: "BBA in Business Management",
    training: "Project management, leadership or HR qualifications",
  },
  Engineering: {
    icon: Cog,
    subtitle: "Civil, mechanical & electrical",
    roles: [
      "Civil Engineer",
      "Mechanical Engineer",
      "Electrical Engineer",
      "Site Engineer",
    ],
    skills:
      "AutoCAD, SolidWorks, Revit, MATLAB, BIM, Site supervision, PLC programming, Quality control, Project estimation, Maintenance",
    skillQuestion: "Which engineering tools and methods do you use?",
    work: "What did you design, calculate, install or inspect?",
    result:
      "Describe the equipment, engineering standard and a measurable effect on cost, quality or downtime.",
    project: "Which design, site or prototype did you work on?",
    projectHint:
      "Name the design constraint, tools, calculations and test results.",
    course: "BEng in Mechanical Engineering",
    training: "Engineering registrations, CAD training or safety certificates",
  },
  Finance: {
    icon: ChartNoAxesCombined,
    subtitle: "Accounting, audit & banking",
    example: 4,
    roles: [
      "Accountant",
      "Financial Analyst",
      "Audit Associate",
      "Banking Officer",
    ],
    skills:
      "Excel, Financial reporting, Reconciliation, QuickBooks, Audit, IFRS, SAP, Payroll, Accounts payable, Financial modelling",
    skillQuestion: "Which financial systems and reporting methods do you use?",
    work: "What accounts, controls or reporting cycles did you own?",
    result:
      "Explain the volume of transactions, your checks and the errors or processing time you reduced.",
    project: "Which report or financial control did you improve?",
    projectHint:
      "Explain your method and what it helped the team decide. Omit confidential figures.",
    course: "BSc in Accounting and Finance",
    training: "Accounting qualifications, exam stages or finance courses",
  },
  Marketing: {
    icon: Megaphone,
    subtitle: "Marketing, sales & media",
    example: 3,
    roles: [
      "Digital Marketing Executive",
      "Sales Executive",
      "Content Strategist",
      "Brand Manager",
    ],
    skills:
      "SEO, Google Ads, GA4, Social media, Copywriting, Email marketing, HubSpot, Lead generation, Meta Ads, B2B sales, Negotiation",
    skillQuestion: "Which channels and sales tools do you work with?",
    work: "Which audience did you reach and what changed?",
    result:
      "Name the campaign, your actions, the period and the impact on leads, conversions or sales.",
    project: "Which campaign or account best shows your work?",
    projectHint:
      "Describe the audience, channel, spend and a result you measured.",
    course: "Diploma in Marketing",
    training: "Advertising, sales or analytics certificates",
  },
  Design: {
    icon: Palette,
    subtitle: "UX, graphics & creative work",
    example: 2,
    roles: [
      "Product Designer",
      "Graphic Designer",
      "UX Researcher",
      "Motion Designer",
    ],
    skills:
      "Figma, Photoshop, Illustrator, User interviews, Prototyping, Design systems, Accessibility, InDesign, After Effects, Usability testing",
    skillQuestion: "Which design tools and research methods do you use?",
    work: "Which user or client problem did your design solve?",
    result:
      "Explain your design choices, how you gathered feedback and what changed after release.",
    project: "Which case study should a recruiter see?",
    projectHint:
      "Include your role, key design decisions, feedback and a portfolio link.",
    course: "BA in Visual Communication",
    training: "Design, accessibility or research courses",
  },
  Healthcare: {
    icon: Stethoscope,
    subtitle: "Clinical care & allied health",
    roles: [
      "Registered Nurse",
      "Pharmacist",
      "Physiotherapist",
      "Medical Laboratory Technologist",
    ],
    skills:
      "Patient education, Care planning, Clinical documentation, Electronic health records, Infection control, Laboratory testing, Triage, Team handovers",
    skillQuestion: "Which clinical skills and record systems do you use?",
    work: "What was your area of care and how did you support the team?",
    result:
      "Describe responsibilities, service volume and care improvements. Leave out all patient identifiers.",
    project: "Which quality improvement or placement stands out?",
    projectHint:
      "Describe your contribution and the team outcome without revealing patient details.",
    course: "BSc in Nursing",
    training: "Professional registrations and clinical training",
  },
  Hospitality: {
    icon: Hotel,
    subtitle: "Tourism, hotels & service",
    example: 6,
    roles: [
      "Hotel Receptionist",
      "Chef de Partie",
      "Front Office Supervisor",
      "Guest Relations Officer",
    ],
    skills:
      "OPERA PMS, Guest relations, Reservations, Food service, Housekeeping, Cash handling, Customer support, Event planning, Complaint resolution",
    skillQuestion: "Which guest services and booking systems do you know?",
    work: "How many guests did you serve, and what requests did you handle?",
    result:
      "Describe a busy shift, the teams you coordinated with and the outcome for guests.",
    project: "Which event or service improvement did you organise?",
    projectHint:
      "Include guest numbers, your responsibility and how you measured success.",
    course: "Diploma in Hospitality Management",
    training: "Food safety, guest service or hotel systems training",
  },
  Other: {
    icon: Shapes,
    subtitle: "Choose your own field",
    roles: [],
    skills:
      "Research, Communication, Planning, Data analysis, Customer service, Excel, Reporting, Teamwork",
    skillQuestion: "Which skills and tools matter in your field?",
    work: "What did you do and what changed as a result?",
    result: "Describe your responsibility, a specific action and the outcome.",
    project: "Which project best demonstrates your experience?",
    projectHint: "Explain the challenge, your contribution and who benefited.",
    course: "Degree, diploma or course name",
    training: "Relevant training, licences and certifications",
  },
};
const steps = [
  "Major",
  "Profile",
  "Skills",
  "Experience",
  "Education",
  "Review",
];
export const lastStep = steps.length - 1;
export function exampleField(role) {
  if (/designer/i.test(role)) return "Design";
  if (/software|data analyst/i.test(role)) return "IT";
  if (/manager|operations/i.test(role)) return "Management";
  if (/account|finance/i.test(role)) return "Finance";
  if (/marketing|sales/i.test(role)) return "Marketing";
  if (/hotel/i.test(role)) return "Hospitality";
  return "Other";
}

function Entries({
  d,
  change,
  field,
  labels,
  hint,
  prompt,
  addLabel,
  limit,
  Field,
}) {
  const key = field + "Rows";
  const raw = d[field] || "";
  const rows = d[key] || [{}];
  function update(next) {
    const text = next
      .map((r) =>
        [[r.title, r.org, r.dates].filter(Boolean).join(" · "), r.notes]
          .filter(Boolean)
          .join("\n"),
      )
      .filter(Boolean)
      .join("\n\n");
    change({ [key]: next, [field]: text });
  }
  if (raw && !d[key])
    return (
      <Field
        label={prompt}
        name={field}
        area={field === "experience" ? 10 : 5}
        value={raw}
        maxLength={limit}
        onChange={(e) => change({ [field]: e.target.value })}
        span
      />
    );
  return (
    <div className="rf-entries full">
      {rows.map((r, i) => {
        const bind = (k) => ({
          name: field + "-" + i + "-" + k,
          value: r[k] || "",
          onChange: (e) =>
            update(
              rows.map((row, j) =>
                i === j ? { ...r, [k]: e.target.value } : row,
              ),
            ),
        });
        return (
          <div className="gridform rf-entry" key={i}>
            {rows.length > 1 && (
              <div className="row full rf-rowtitle">
                <b>
                  {labels[0]} {i + 1}
                </b>
                <button
                  type="button"
                  onClick={() => update(rows.filter((_, j) => i !== j))}
                >
                  <Trash2 size={15} /> Remove
                </button>
              </div>
            )}
            <Field
              label={labels[0]}
              placeholder={labels[3]}
              span
              {...bind("title")}
            />
            <Field label={labels[1]} {...bind("org")} />
            <Field
              label={labels[2]}
              placeholder={
                field === "experience" ? "Jan 2024 – Present" : "2025"
              }
              {...bind("dates")}
            />
            <Field
              label={prompt}
              placeholder={hint}
              area={field === "education" ? 2 : 4}
              span
              maxLength={limit}
              {...bind("notes")}
            />
          </div>
        );
      })}
      <div className="rf-add">
        <button type="button" onClick={() => update([...rows, {}])}>
          <Plus size={15} />
          {addLabel}
        </button>
        {raw.length > limit * 0.8 && (
          <span className={raw.length > limit ? "rf-error" : ""}>
            {raw.length} / {limit} characters
          </span>
        )}
      </div>
    </div>
  );
}

export function ResumeFlow({
  c,
  d,
  change,
  loadExample,
  clear,
  write,
  checkout,
  Field,
  Preview,
  ResumePhoto,
  Modal,
  complete,
}) {
  const step =
    d.major && Object.hasOwn(fields, d.major) && steps[d.stage] ? d.stage : 0;
  const area =
    d.major === "IT"
      ? itQuestions(d.role, fields.IT)
      : fields[d.major] || fields.Other;
  const [zoom, show] = React.useState(false);
  const [problem, warn] = React.useState("");
  const root = useRef(null);
  const moved = useRef(false);
  const layout = layouts.find((l) => l.id === templates[d.template].layout);
  const major = d.major === "Other" ? d.specialty : d.major;
  const fieldProps = (k) => ({
    name: k,
    value: d[k] || "",
    onChange: (e) => change({ [k]: e.target.value }),
  });
  function move(stage) {
    warn("");
    change({ stage, reached: Math.max(stage, step, d.reached || 0) });
    root.current?.scrollIntoView({
      behavior: scrollBehavior(),
      block: "start",
    });
    moved.current = true;
  }
  // Focus with the new step on screen, never a frame later while someone types.
  React.useLayoutEffect(() => {
    if (moved.current)
      root.current?.querySelector("h2")?.focus({ preventScroll: true });
    moved.current = false;
  }, [step]);
  function issue(n) {
    const missing = (k) => !d[k]?.trim();
    if (n === 0 && !major?.trim()) return "Choose your major to continue.";
    if (
      n === 1 &&
      (missing("name") ||
        missing("email") ||
        missing("role") ||
        !/^[^\s@]+@[^\s@]+$/.test(d.email))
    )
      return "Add your full name, email address and target job title.";
    if (n === 1 && d.linkedin?.trim() && !linkedinProfile(d.linkedin))
      return linkedinHint;
    if (n === 2 && missing("skills")) return "Add at least one relevant skill.";
    if (n === 3 && missing("experience") && missing("projects"))
      return "Add work, volunteering or a project. Coursework counts too.";
    if (n === 3 && (d.experience?.length > 4000 || d.projects?.length > 1800))
      return "Shorten your experience to 4,000 characters and projects to 1,800.";
    if (n === 4 && d.education?.length > 1700)
      return "Shorten your education to 1,700 characters.";
  }
  function submit(e) {
    e.preventDefault();
    const message = issue(step);
    if (message) {
      warn(message);
      return;
    }
    move(step + 1);
  }
  const common = { d, change, Field };
  const suggested = area.skills.split(", ");
  const selected = (d.skills || "")
    .split(/[,\n|]+/)
    .map((x) => x.trim().toLowerCase());
  const canLoad = step === 0 || area.example !== undefined;
  function toggleSkill(skill) {
    const current = d.skills || "";
    const text = selected.includes(skill.toLowerCase())
      ? current
          .split("\n")
          .map((row) => {
            const parts = row.split(" | ");
            const items = parts
              .pop()
              .split(",")
              .map((item) => item.trim())
              .filter((x) => x && x.toLowerCase() !== skill.toLowerCase());
            return items.length ? [...parts, items.join(", ")].join(" | ") : "";
          })
          .filter(Boolean)
          .join("\n")
      : current.trim() + (current.trim() ? ", " : "") + skill;
    if (text.length <= 600) change({ skills: text });
    else warn("Keep your skills within 600 characters.");
  }
  const headings = [
    [
      "What’s your ",
      "major?",
      "Choose your field of study or work. We’ll tailor the next questions to it.",
    ],
    [
      "Which " + (d.major === "Other" ? "" : major + " ") + "role ",
      "fits you?",
      d.major === "IT"
        ? "Search by title or specialty, or enter your own. Your choice shapes the next questions."
        : "Choose a target role or enter your own. Add the contact details employers should use.",
    ],
    ["Show your ", "skills.", area.skillQuestion],
    [
      "What have you ",
      "done?",
      d.level === "Student or graduate"
        ? "Include internships, coursework, volunteer roles and personal projects."
        : "Start with your latest role. Give each achievement its own line.",
    ],
    [
      "Add your ",
      "qualifications.",
      "Include current studies, training and languages, then write a short introduction.",
    ],
    [
      "Review your ",
      "resume.",
      "Customize the layout and check your details before downloading.",
    ],
  ][step];
  const review = step === lastStep;
  const templateLink = () => c.go("builder");
  const draftExample = () =>
    loadExample(
      d.major && area.example !== undefined
        ? exampleDraft(resumeExamples[area.example])
        : demoFor(d.template),
    );

  return (
    <div className={"rf " + (review ? "rf-review" : "")} ref={root}>
      <div className="rf-tools">
        <button
          type="button"
          onClick={templateLink}
          aria-label="Back to templates"
        >
          <ArrowLeft size={16} />
          <Layers size={16} />
          {layout.name}
          <span> template</span>
        </button>
        <div>
          {canLoad && (
            <button type="button" onClick={draftExample}>
              Load example
            </button>
          )}
          <button type="button" onClick={clear}>
            Clear draft
          </button>
        </div>
      </div>
      <div role="group" className="rf-progress" aria-label="Resume steps">
        {steps.map((label, i) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            aria-current={step === i ? "step" : undefined}
            disabled={i > Math.max(step, d.reached || 0)}
            onClick={() => {
              if (i > step && issue(step)) return warn(issue(step));
              move(i);
            }}
            className={i < step ? "rf-done" : ""}
          >
            <span>{i < step ? <Check size={14} /> : i + 1}</span>
            <b>{label}</b>
          </button>
        ))}
      </div>
      <div className="rf-title">
        <h2 tabIndex={-1}>
          {headings[0]}
          <em>{headings[1]}</em>
        </h2>
        <p>{headings[2]}</p>
      </div>
      {!review ? (
        <form
          key={step}
          className={"rf-form" + (step === 0 ? " rf-first" : "")}
          onSubmit={submit}
          onChange={() => warn("")}
        >
          {step === 0 && (
            <>
              <div className="rf-majors" role="group" aria-label="Major">
                {Object.entries(fields).map(
                  ([name, { icon: Icon, subtitle }]) => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={name === d.major}
                      aria-label={name}
                      onClick={() => {
                        change({ major: name });
                        warn("");
                      }}
                    >
                      <span className="rf-icon">
                        <Icon size={22} strokeWidth={1.8} />
                      </span>
                      <span>
                        <b>{name}</b>
                        <small>{subtitle}</small>
                      </span>
                      <i>
                        {name === d.major && (
                          <Check size={13} strokeWidth={3} />
                        )}
                      </i>
                    </button>
                  ),
                )}
              </div>
              {d.major === "Other" && (
                <Field
                  label="Your field of study or work"
                  placeholder="For example, law or education"
                  required
                  {...fieldProps("specialty")}
                />
              )}
            </>
          )}
          {step === 1 && (
            <div className="gridform">
              {d.major === "IT" ? (
                <ITRolePicker
                  value={d.role || ""}
                  onSelect={(role) => {
                    change({ role });
                    warn("");
                  }}
                  Modal={Modal}
                />
              ) : (
                <div className="full">
                  <Field
                    label="Target job title"
                    placeholder={"e.g. " + (area.roles[0] || "Teacher")}
                    required
                    {...fieldProps("role")}
                  />
                  <div className="rf-chips">
                    {area.roles.map((role) => (
                      <button
                        type="button"
                        key={role}
                        aria-pressed={role === d.role}
                        onClick={() => change({ role })}
                      >
                        {role}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <ResumePhoto
                Modal={Modal}
                saved={c.u}
                photo={d.photo}
                onChange={(photo) => change({ photo })}
              />
              <Field
                label="Career stage"
                list={[
                  "Choose your experience level",
                  "Student or graduate",
                  "Early career",
                  "Experienced professional",
                  "Manager or executive",
                ]}
                span
                {...fieldProps("level")}
              />
              <Field
                label="Full name"
                autoComplete="name"
                required
                {...fieldProps("name")}
              />
              <Field
                label="Email"
                type="email"
                autoComplete="email"
                required
                {...fieldProps("email")}
              />
              <Field
                label="Phone"
                type="tel"
                autoComplete="tel"
                {...fieldProps("phone")}
              />
              <Field
                label="City and country"
                placeholder="Colombo, Sri Lanka"
                {...fieldProps("location")}
              />
              <LinkedInField
                value={d.linkedin}
                change={(linkedin) => change({ linkedin })}
                saved={c.u?.linkedin}
              />
              <Field
                label={
                  d.major === "IT"
                    ? "GitHub or portfolio"
                    : "Website or portfolio"
                }
                placeholder="https://"
                span
                {...fieldProps("website")}
              />
            </div>
          )}
          {step === 2 && (
            <>
              <h3>{d.role}</h3>
              <div className="rf-chips rf-skills">
                {suggested.map((skill) => {
                  const active = selected.includes(skill.toLowerCase());
                  return (
                    <button
                      key={skill}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSkill(skill)}
                    >
                      {active ? <Check size={14} /> : <Plus size={14} />}
                      {skill}
                    </button>
                  );
                })}
              </div>
              <Field
                label="Your skills"
                placeholder="Select above or add your own, separated by commas."
                area={4}
                required
                maxLength={600}
                {...fieldProps("skills")}
              />
              <small>
                Choose skills you can demonstrate. To group them, use a line
                like “Tools | Excel, Power BI”.
              </small>
            </>
          )}
          {step === 3 && (
            <>
              <h3>
                {d.level === "Student or graduate"
                  ? "Internships and volunteering"
                  : "Work experience"}
              </h3>
              <Entries
                {...common}
                field="experience"
                labels={[
                  "Job title",
                  "Employer or organisation",
                  "Dates",
                  d.role,
                ]}
                addLabel="Add another role"
                prompt={area.work}
                hint={area.result}
                limit={4000}
              />
              <h3>Projects</h3>
              <Entries
                {...common}
                field="projects"
                labels={[
                  "Project name",
                  "Organisation or course",
                  "Year",
                  "Project or case study",
                ]}
                addLabel="Add another project"
                prompt={area.project}
                hint={area.projectHint}
                limit={1800}
              />
            </>
          )}
          {step === 4 && (
            <>
              <h3>Education</h3>
              <Entries
                {...common}
                field="education"
                labels={[
                  "Qualification",
                  "School or university",
                  "Graduation or expected year",
                  area.course,
                ]}
                addLabel="Add another qualification"
                prompt="Relevant coursework or honours"
                hint={"Include subjects or awards related to " + d.role}
                limit={1700}
              />
              <div className="gridform">
                <Field
                  label="Certifications and training"
                  placeholder={area.training}
                  area={2}
                  maxLength={1000}
                  span
                  {...fieldProps("training")}
                />
                <Field
                  label="Languages and proficiency"
                  placeholder="English · Fluent"
                  span
                  {...fieldProps("languages")}
                />
                <Field
                  label="Professional summary"
                  area={4}
                  maxLength={1200}
                  placeholder={
                    "Summarise your " +
                    major +
                    " background, key skills and strongest result in two or three sentences."
                  }
                  span
                  {...fieldProps("summary")}
                />
              </div>
              {(c.info.ai || c.info.demo) && (
                <div className="rf-ai">
                  <button
                    type="button"
                    className="btn assist"
                    disabled={c.busy}
                    onClick={() => write(false)}
                  >
                    <Sparkles size={16} />
                    {c.info.ai ? "Write with AI" : "Generate sample summary"}
                  </button>
                  <button
                    type="button"
                    className="btn outline"
                    disabled={c.busy}
                    onClick={() => write(true)}
                  >
                    {c.info.ai
                      ? "Draft resume with AI"
                      : "Generate sample resume"}
                  </button>
                  <small>
                    {c.info.ai
                      ? "Sends your job title, skills and work or project notes to OpenAI. A full draft rewrites your summary, skills and work notes."
                      : "Sample mode uses your answers to write an introduction and keeps your original work notes. It runs without AI."}{" "}
                    Check the result before continuing.
                  </small>
                </div>
              )}
            </>
          )}
          {problem && (
            <p className="rf-error" role="alert">
              {problem}
            </p>
          )}
          <div className="rf-actions">
            <button
              type="button"
              className="btn outline"
              onClick={() => (step ? move(step - 1) : templateLink)}
            >
              <ArrowLeft size={16} />
              {step ? "Back" : "Templates"}
            </button>
            <small>
              Step {step + 1} of {steps.length}
            </small>
            <button
              type="submit"
              className="btn primary"
              disabled={c.busy || (!step && !major?.trim())}
            >
              {step === 4 ? "Review resume" : "Continue"}{" "}
              <ArrowRight size={17} />
            </button>
          </div>
        </form>
      ) : null}

      {review && (
        <div className="builder">
          <div className="rf-options">
            <div className="rf-box">
              <DesignOptions draft={d} change={change} browse={templateLink} />
              <div className="gridform">
                <Field
                  label="Font"
                  list={["Template default", ...resumeFonts]}
                  span
                  {...fieldProps("font")}
                />
                <Field
                  label="Text size"
                  list={["Template default", ...Object.keys(resumeSizes)]}
                  {...fieldProps("size")}
                />
                <Field
                  label="Line spacing"
                  list={["Template default", ...Object.keys(resumeSpacing)]}
                  {...fieldProps("spacing")}
                />
                <ResumePhoto
                  Modal={Modal}
                  saved={c.u}
                  photo={d.photo}
                  onChange={(photo) => change({ photo })}
                />
                {d.linkedin && (
                  <div className="full">
                    <LinkedInLink value={d.linkedin} />
                  </div>
                )}
              </div>
            </div>
            <div className="rf-box rf-files">
              <h3>
                {c.info.freeResumes ? (
                  <Download size={19} />
                ) : (
                  <LockKeyhole size={19} />
                )}{" "}
                Get both files
              </h3>
              <p>
                {c.info.freeResumes
                  ? "Free for now, with no card and no watermark."
                  : "One payment removes the Handpick watermark from this version."}{" "}
                Choose which file to download first.
              </p>
              <div className="rf-formats">
                {["pdf", "docx"].map((type, i) => (
                  <button
                    key={type}
                    aria-pressed={(d.format || "pdf") === type}
                    onClick={() => change({ format: type })}
                  >
                    <FileText size={18} />
                    {i ? "Word (.docx)" : "PDF"}
                    <Check size={16} />
                  </button>
                ))}
              </div>
              <small>
                PDF keeps your layout. Word uses an editable single column. Both
                stay in your account.
              </small>
              <button
                className="btn primary"
                disabled={c.busy}
                onClick={() => {
                  for (let i = 0; i < lastStep; i++) {
                    const error = issue(i);
                    if (error) {
                      move(i);
                      warn(error);
                      return;
                    }
                  }
                  checkout();
                }}
              >
                <Download size={17} />
                {c.info.freeResumes
                  ? "Download PDF & Word · Free"
                  : complete
                    ? "Unlock PDF & Word · $" + pdfPriceUSD
                    : "Continue to download"}
              </button>
            </div>
            <button className="rf-edit" onClick={() => move(1)}>
              <Pencil size={15} />
              Edit resume details
            </button>
          </div>
          <div className="canvas">
            <div className="rf-proof">
              <b>Resume preview</b>
              <button onClick={() => show(true)}>
                <Maximize2 size={15} />
                Enlarge
              </button>
            </div>
            <Preview draft={d} watermark />
          </div>
          {zoom && (
            <Modal close={() => show(false)}>
              <div className="cg-zoom">
                <div className="cg-zoom-bar">
                  <b>Resume preview</b>
                </div>
                <div className="cg-zoom-page">
                  <Preview draft={d} watermark />
                </div>
              </div>
            </Modal>
          )}
        </div>
      )}
    </div>
  );
}
