import React, { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  BookOpen,
  CircleCheck,
  CircleX,
  ChevronDown,
  FileText,
  GraduationCap,
  Layers,
  Laptop,
  Globe2,
  Building2,
  Maximize2,
  TrendingUp,
} from "lucide-react";
import { scrollBehavior } from "./motion.jsx";
import { resumeExamples, exampleDraft } from "./resume-examples.js";

import { countries } from "./regions.js";
import { layouts } from "./resume.js";
import { firstReference, hasPhoto } from "./reference-resume.js";

const topics = {
  examples: { label: "Resume examples", icon: FileText },
  write: {
    label: "How to write a CV",
    icon: BookOpen,
    title: "Write a CV for one specific job",
    intro:
      "Keep a master copy of your experience. For each application, pick the work that best answers the job description.",
    paragraphs: [
      [
        "Start with the job description",
        "Underline three things the employer needs. For a hotel receptionist, that might be group bookings, guest check-in and shift handovers. Write down a real example of each from work, training or volunteering.",
      ],
      [
        "Write a clear heading and summary",
        "Include your name, phone, professional email, city and a relevant portfolio link. Add the role you’re targeting, then use two lines to explain your experience and strongest relevant skill. A recent graduate can lead with a project.",
      ],
      [
        "Turn responsibilities into evidence",
        "List your most recent role first with the employer and dates. Start each bullet with an action, explain how you did the work and give the outcome. If you don’t have numbers, say who used your work or what improved.",
      ],
      [
        "Choose skills and education that fit",
        "List tools and skills you can demonstrate in an interview. Include the qualification, school and graduation year, or an expected completion date. If you’re a student, move a relevant course project near the top.",
      ],
      [
        "Prepare for an applicant tracking system (ATS)",
        "Use ATS Classic for a single column with standard headings. Keep your contact details in the main text and skip photos and charts. Use terms from the job description where they describe your actual work. For example, pair “SQL” with the report you built and the decision it helped someone make.",
      ],
      [
        "Check your CV before you send it",
        "Use a simple single-column template for online forms. Follow the employer’s file instructions. Check links, dates, contact details and spelling. Copy the PDF into plain text to check the reading order. Give the file a clear name such as James-Carter-Engineer.pdf.",
      ],
    ],
    sample: [
      "Example rewrite",
      "Accountant",
      "“Responsible for invoices” gives a task. Add detail a hiring manager can check.",
      "I matched 250 invoices a month to purchase orders in QuickBooks and flagged duplicates before each payment run.",
    ],
    role: "Accountant",
    sources: [
      [
        "Harvard career guide",
        "https://careerservices.fas.harvard.edu/resources/create-a-strong-resume/",
      ],
      [
        "CareerOneStop formatting guide",
        "https://www.careeronestop.org/JobSearch/Resumes/ResumeGuide/formatting.aspx",
      ],
      [
        "Greenhouse resume parsing guide",
        "https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse",
      ],
    ],
  },
  jobs: {
    label: "Find a job",
    icon: BriefcaseBusiness,
    title: "How to find your next job",
    intro:
      "Choose one role you want and one related title. A focused search gives you a useful set of job descriptions to work from.",
    paragraphs: [
      [
        "Search by title and skill",
        "Try “Data Analyst” and “Reporting Analyst” in separate searches, then search for SQL. Set a location or use Remote only. Read the location requirements on remote listings before you apply.",
      ],
      [
        "Build a shortlist",
        "Save three openings. Check each company’s careers page for the deadline, working hours and application instructions. Keep a note of the skills they ask for and any questions about pay or travel.",
      ],
      [
        "Tailor your resume and apply",
        "Match two or three requirements to work you have done. Put your strongest example near the top, add a relevant work sample if requested and follow the application link in the listing. Save a copy of what you sent.",
      ],
      [
        "Make it easy for recruiters to find you",
        "Update your Handpick profile with a target role, location, current skills and recent experience. Turn on recruiter discovery only if you want to receive invitations.",
      ],
      [
        "Follow up and prepare for interviews",
        "Record the date, contact and next step for each application. If a stated response date has passed and the employer welcomes questions, send one short follow-up. Prepare two examples of a problem you solved and how you checked the result.",
      ],
    ],
    sample: [
      "Example follow-up",
      "After applying",
      "Adapt this note to the actual role and the person you’re contacting.",
      "Hi Claire, I applied for the Data Analyst role last week. I built a stock report similar to the one your team described. Would a short, anonymized sample be useful as you review applications?",
    ],
    action: ["Browse open jobs", "#jobs"],
    role: "Data Analyst",
  },
  internships: {
    label: "Find an internship",
    icon: GraduationCap,
    title: "How to find your first internship",
    intro:
      "Start with a skill you want to practice and the dates you can commit to. Coursework, a club or volunteer work can supply your first example.",
    paragraphs: [
      [
        "Look beyond a single job title",
        "Start with Handpick’s Internship filter and add a field such as marketing or data. Also try “trainee” or “placement” with All job types selected. Ask your campus career office and check the careers pages of employers you like.",
      ],
      [
        "Check the practical details",
        "Confirm student eligibility, start date, duration, hours, location and pay. Look for a named supervisor and clear learning goals. Ask what you’ll be working on and how you’ll get feedback.",
      ],
      [
        "Write a CV without paid experience",
        "Use your degree, expected graduation date and one project. Explain what the team set out to do, which part you owned and who used the result. Label coursework as a project. Add a link to a sample you have permission to share.",
      ],
      [
        "Introduce yourself to the team",
        "Mention the field you study, your availability and one relevant project. Ask a specific question about the placement. If the company has an application form, submit it first and follow its instructions.",
      ],
      [
        "Prepare a short project walkthrough",
        "Practice explaining one project in a minute. Describe the question, the method you chose, a difficulty you faced and one thing you would change. Bring a question about how interns work with their mentor.",
      ],
    ],
    sample: [
      "Example introduction",
      "Ask about a placement",
      "Use your own dates, subject and project when you write to an employer.",
      "Hi Lucy, I’m a statistics student available from June to August. I used Excel to analyze 180 campus bus survey responses. Does your data team take interns who want to work on customer research?",
    ],
    action: ["Browse internships", "#jobs?type=Internship"],
    role: "Data Analyst Intern",
  },
  remote: {
    label: "Remote jobs",
    icon: Laptop,
    title: "Find remote work you can do from home",
    intro:
      "Start by checking where the employer hires. A remote team may still need everyone to live in one country or work the same hours.",
    paragraphs: [
      [
        "Choose a search that fits your location",
        "Start with all remote roles. Choose Work from anywhere for listings marked worldwide, then read the description for any time zone or location limits.",
      ],
      [
        "Work out your overlap",
        "Ask which hours are fixed and which are flexible. Convert the team’s normal meeting times to your local time and check whether seasonal clock changes affect them.",
      ],
      [
        "Show how you work independently",
        "Describe a project you owned, how you reported progress and what you handed over. Include a short example of written work you can share, such as a release note or anonymized status update.",
      ],
      [
        "Prepare for a remote interview",
        "Test your microphone and screen sharing. Practice explaining a decision that you made without a manager in the room. Ask how the team documents decisions and handles urgent requests.",
      ],
      [
        "Clarify the offer",
        "Check the employer’s own careers page. Ask about working hours, equipment, employment arrangement, payment currency and how the first week will work.",
      ],
    ],
    sample: [
      "Example application",
      "Show how you collaborate",
      "State your base and the hours you can genuinely cover. Add evidence that your work travels well between time zones.",
      "I’m based in Edinburgh and can meet from 13:00 to 16:00 UTC on weekdays. On my last team, I wrote daily handovers so colleagues in Toronto could start work without waiting for a meeting.",
    ],
    search: "Remote availability",
    options: [
      ["All remote jobs", "#jobs?mode=Remote"],
      ["Work from anywhere", "#jobs?mode=Remote&scope=worldwide"],
    ],
    action: ["Browse remote jobs", "#jobs?mode=Remote"],
    role: "Remote Project Manager",
  },
  overseas: {
    label: "Overseas jobs",
    icon: Globe2,
    title: "Find a job overseas",
    intro:
      "Choose a destination and a role before you start applying. Handpick’s location filter shows where jobs are based. It does not confirm relocation support.",
    paragraphs: [
      [
        "Compare roles in your destination",
        "Pick a market in the search box. Check a few listings for local job titles, required qualifications, language expectations and whether there is an on-site requirement.",
      ],
      [
        "Check if you can apply from abroad",
        "Look for an explicit statement about international applicants. If a listing is unclear, ask the employer about sponsorship and relocation before committing time to a lengthy assessment. Check official government guidance for the destination.",
      ],
      [
        "Adapt your CV for a new market",
        "Use an international phone prefix and your current city. Explain unfamiliar qualifications or regional job titles in plain English. Follow the application instructions on photos and file formats. Leave out passport numbers and banking details.",
      ],
      [
        "Compare the whole offer",
        "Ask for the pay currency, work location, hours and relocation support in writing. List housing, transport and moving costs so you can compare offers on the same basis.",
      ],
      [
        "Plan the move",
        "Confirm the start date, who coordinates each step and what happens if the timeline changes. Verify contact details through the employer’s own website before sharing documents.",
      ],
    ],
    sample: [
      "Example enquiry",
      "Ask about relocation",
      "Make your current location and availability clear in your first message.",
      "I’m based in Bristol and have coordinated monthly shipments to Dubai and Doha. I can relocate with eight weeks’ notice. Is this vacancy open to applicants who would need sponsorship?",
    ],
    search: "Destination",
    options: [
      ["Gulf countries", "#jobs?region=gulf"],
      ...Object.entries(countries).map(([code, name]) => [
        name,
        "#jobs?region=" + code,
      ]),
    ],
    action: ["Search by destination", "#jobs?region=gulf"],
    role: "International Logistics Coordinator",
  },
  executive: {
    label: "Executive roles",
    icon: Building2,
    title: "Move into an executive role",
    intro:
      "Start with the decisions the company needs a leader to make. A director, vice president or chief officer may have very different responsibilities across employers.",
    paragraphs: [
      [
        "Define your next step",
        "Choose a function and a business problem, such as expanding a distribution network. Compare reporting lines, budget authority, team size and the first-year goals in three job descriptions.",
      ],
      [
        "Show where you have led at scale",
        "Open your CV with the size of your remit. Describe a decision you owned, the alternatives you weighed, how you brought others on board and what changed. Use only figures you can share.",
      ],
      [
        "Build evidence before you apply",
        "If you have not owned a full department yet, volunteer to lead a cross-team project, prepare an investment case or mentor a future manager. Record the decisions and outcomes you can discuss later.",
      ],
      [
        "Have a focused conversation",
        "Identify employers facing a problem you have solved. Ask a former colleague or a specialist recruiter for an introduction. Explain the business challenge you can address in two or three sentences.",
      ],
      [
        "Prepare for the leadership interview",
        "Bring one example of growth and one of a difficult trade-off. Sketch your first 90 days around listening, validating assumptions and deciding what to measure. Ask how the board will judge success.",
      ],
    ],
    sample: [
      "Executive CV example",
      "Put a decision in context",
      "Give the reader a sense of scale, the decision you made and a result that matters to the business.",
      "I led six sites with a £12m budget. After securing board approval for a shared dispatch network, we reduced annual freight costs by £640,000 and raised on-time delivery from 92% to 97%.",
    ],
    search: "Search by title",
    options: [
      ["Director", "#jobs?q=director"],
      ["Vice President", "#jobs?q=vice+president"],
      ["Chief Officer", "#jobs?q=chief+officer"],
      ["Head of Operations", "#jobs?q=head+of+operations"],
    ],
    action: ["Search leadership jobs", "#jobs?q=director"],
    role: "Director of Operations",
  },
  employers: {
    label: "What employers want",
    role: "Product Designer",
    sample: [
      "From a job ad",
      "Show your process",
      "If the ad asks for user research, show one decision you made after observing users.",
      "I watched five customers struggle to change a booking date. I tested a new calendar with five more customers, and four changed dates without help.",
    ],
    icon: Layers,
    title: "Make it easy to see why you fit",
    paragraphs: [
      [
        "Evidence of the skills in the ad",
        "For a role asking for SQL, explain which data you queried and which business decision it informed. Give the reader enough detail to understand your contribution.",
      ],
      [
        "Good judgment with technology",
        "If you use AI at work, name the task and how you checked the result. For example, describe how you verified an AI summary against the original survey responses.",
      ],
      [
        "Communication across teams",
        "Show how you worked with people outside your team. For remote roles, mention how you documented decisions, handled handovers or coordinated across time zones.",
      ],
      [
        "A relevant work sample",
        "Add a portfolio or project link if the role calls for one. Check sharing permissions and remove customer details and confidential information first.",
      ],
    ],
    sources: [
      [
        "LinkedIn Skills on the Rise 2026",
        "https://news.linkedin.com/2026/Skills-on-the-rise-2026",
      ],
      [
        "Harvard resume tips",
        "https://careerservices.fas.harvard.edu/resources/create-a-strong-resume/",
      ],
    ],
  },
  skills: {
    label: "Trending skills",
    role: "Data Analyst",
    sample: [
      "Portfolio idea",
      "Show your data skills",
      "Choose a public dataset and write a short question you can answer with it. After you do the work, describe the result in your own words.",
      "I compared weekday wait times across six bus routes in Excel. I made a chart of the two busiest stops and listed where the data was incomplete.",
    ],
    icon: TrendingUp,
    title: "Skills to build and demonstrate",
    intro:
      "These are broad hiring trends from LinkedIn’s 2026 research and the World Economic Forum’s 2025–2030 outlook. Start with the skills your target roles actually ask for.",
    paragraphs: [
      [
        "AI and data analysis",
        "Use a public dataset to answer a question with Excel, SQL or Python. If you use AI, check the results and explain which conclusions you reached yourself.",
      ],
      [
        "Cybersecurity and digital literacy",
        "Document how you protected shared files, reviewed access or taught colleagues to handle sensitive information safely.",
      ],
      [
        "Collaboration and mentoring",
        "Explain how you brought teams together, coached a new teammate or helped a project move forward after a disagreement.",
      ],
      [
        "Creative problem-solving",
        "Show an idea you tested, what you learned and how you adapted. A project that changed direction can show more than a list of tools.",
      ],
    ],
    sources: [
      [
        "LinkedIn Skills on the Rise 2026",
        "https://news.linkedin.com/2026/Skills-on-the-rise-2026",
      ],
      [
        "World Economic Forum skills outlook",
        "https://www.weforum.org/publications/the-future-of-jobs-report-2025/3-skills-outlook",
      ],
    ],
  },
};

export const isGuide = (name) => Object.hasOwn(topics, name);
const exampleStyles = layouts.filter((item) => item.id >= firstReference);

// A readable text version of the example, independent of page size and zoom.
function ExampleText({ draft }) {
  const entries = (field) =>
    field
      .split("\n\n")
      .map((block) => {
        const [title, ...points] = block.split("\n");
        return [title, ...points.map((point) => "- " + point)].join("\n");
      })
      .join("\n\n");
  return (
    <pre className="cg-text">
      {[
        [
          draft.name,
          draft.role,
          draft.location,
          draft.phone,
          draft.email,
          draft.website,
        ].join("\n"),
        "PROFESSIONAL SUMMARY\n" + draft.summary,
        "SKILLS\n" + draft.skills,
        (/^Course project/i.test(draft.experience)
          ? "PROJECT AND VOLUNTEER EXPERIENCE"
          : "WORK EXPERIENCE") +
          "\n" +
          entries(draft.experience),
        "PROJECTS\n" + entries(draft.projects),
        "EDUCATION\n" + draft.education,
        "CERTIFICATIONS & TRAINING\n" + draft.training,
        "LANGUAGES\n" + draft.languages,
      ].join("\n\n")}
    </pre>
  );
}

function Compare({ sample, setRole, useExample, Preview, Modal }) {
  const [style, setStyle] = useState(
    exampleStyles.find((l) => l.name === "ATS Classic").id,
  );
  const [expanded, open] = useState(null);
  const [plain, setPlain] = useState(false);
  const design = exampleStyles.find((item) => item.id === style);
  const photo = resumeExamples.indexOf(sample);
  const draft = (strong) => ({
    ...exampleDraft(sample, strong),
    template: design.preferred,
  });
  function preview(strong, large = false) {
    return (
      <Preview
        draft={draft(strong)}
        sampleIndex={photo}
        label={
          (strong ? "Strong" : "Weak") +
          " " +
          sample.role +
          " resume" +
          (large ? " enlarged" : "")
        }
      />
    );
  }
  return (
    <section aria-labelledby="cg-compare">
      <div className="cg-intro">
        <div>
          <h3 id="cg-compare">{sample.role} resume examples</h3>
          <p aria-live="polite">{sample.focus}</p>
        </div>
        <div className="cg-pickers">
          <label>
            Choose a role
            <select
              value={sample.role}
              onChange={(e) => setRole(e.target.value)}
            >
              {resumeExamples.map((x) => (
                <option key={x.role}>{x.role}</option>
              ))}
            </select>
          </label>
          <label>
            CV layout
            <select
              value={style}
              onChange={(e) => setStyle(Number(e.target.value))}
            >
              {exampleStyles.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="cg-pair">
        {[false, true].map((strong) => {
          const Icon = strong ? CircleCheck : CircleX;
          const title = strong ? "Strong resume" : "Weak resume";
          return (
            <article
              key={title}
              className={"cg-document " + (strong ? "cg-good" : "cg-weak")}
            >
              <button
                className="cg-expand"
                aria-label={"Enlarge " + title.toLowerCase()}
                onClick={() => {
                  setPlain(window.matchMedia("(max-width: 640px)").matches);
                  open(strong);
                }}
              >
                <span className="cg-status">
                  <Icon size={20} />
                  {title}
                  {strong && design.name === "ATS Classic" && (
                    <small>ATS-friendly</small>
                  )}
                  <Maximize2 size={17} />
                </span>
                <div className="cg-paper" aria-hidden="true">
                  {preview(strong)}
                </div>
              </button>
              <p className="cg-note">
                <strong>{strong ? "Why it works" : "What’s missing"}</strong>
                {(strong ? sample.strong : sample.weak).note}
              </p>
            </article>
          );
        })}
      </div>
      <div className="cg-actions">
        <small>
          These CVs are fictional. Replace all names, experience and results
          with your own.
          {hasPhoto(style) && " Sample portraits are for preview only."}
        </small>
        <button className="btn" onClick={() => useExample(draft(true))}>
          Try the strong example <ArrowRight />
        </button>
      </div>
      {expanded !== null && (
        <Modal close={() => open(null)}>
          <div className="cg-zoom">
            <div className="cg-zoom-bar">
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  aria-pressed={expanded === v}
                  onClick={() => open(v)}
                >
                  {v ? "Strong resume" : "Weak resume"}
                </button>
              ))}
              <button
                className="cg-read"
                aria-pressed={plain}
                onClick={() => setPlain(!plain)}
              >
                Plain text
              </button>
            </div>
            <div className="cg-zoom-page" key={String(expanded) + plain}>
              {plain ? (
                <ExampleText draft={draft(expanded)} />
              ) : (
                preview(expanded, true)
              )}
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}

function Advice({ topic, compare }) {
  const [label, title, description, quote] = topic.sample;
  const [target, setTarget] = useState(topic.action?.[1]);
  return (
    <div className="rs-learn-grid">
      <article className="rs-guide">
        <h3>{topic.title}</h3>
        {topic.intro && <p>{topic.intro}</p>}
        {topic.paragraphs.map(([heading, copy], i) => (
          <details key={heading} open={!i}>
            <summary>
              {heading}
              <ChevronDown size={18} />
            </summary>
            <p>{copy}</p>
          </details>
        ))}
        {topic.sources && (
          <div className="rs-sources">
            Further reading
            {topic.sources.map(([name, url]) => (
              <a
                key={name}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {name}
                <ArrowUpRight size={13} />
              </a>
            ))}
          </div>
        )}
      </article>
      <aside className="cg-aside">
        <span className="rs-kicker">{label}</span>
        <h3>{title}</h3>
        <p>{description}</p>
        <blockquote>“{quote}”</blockquote>
        {topic.options && (
          <label>
            {topic.search}
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              {topic.options.map(([choice, url]) => (
                <option key={url} value={url}>
                  {choice}
                </option>
              ))}
            </select>
          </label>
        )}
        {topic.action && (
          <a className="btn" href={target}>
            {topic.action[0]}
            <ArrowRight />
          </a>
        )}
        <button
          className={topic.action ? "rs-link" : "btn"}
          onClick={() => compare(topic.role)}
        >
          See {topic.role} CV <ArrowRight size={16} />
        </button>
      </aside>
    </div>
  );
}

export function CareerGuide({ current, study, useExample, Preview, Modal }) {
  const [role, setRole] = useState(resumeExamples[0].role);
  const sample = resumeExamples.find((x) => x.role === role);
  return (
    <section
      id="resume-guidance"
      className="cv-learning"
      aria-labelledby="cg-title"
    >
      <div className="row heading">
        <h2 id="cg-title">Career guide</h2>
        <button
          className="rs-link"
          onClick={() =>
            document
              .querySelector(".rs-studio")
              .scrollIntoView({ behavior: scrollBehavior() })
          }
        >
          Back to builder ↑
        </button>
      </div>
      <div className="rs-guides" role="group" aria-label="Choose a guide">
        {Object.entries(topics).map(([id, { label, icon: Icon }]) => (
          <button
            key={id}
            aria-pressed={current === id}
            onClick={() => study(id)}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>
      {current === "examples" ? (
        <Compare
          Preview={Preview}
          Modal={Modal}
          sample={sample}
          setRole={setRole}
          useExample={useExample}
        />
      ) : (
        <Advice
          key={current}
          topic={topics[current]}
          compare={(job) => {
            setRole(job);
            study("examples");
          }}
        />
      )}
    </section>
  );
}
