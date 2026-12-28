import React, { useState } from "react";
import {
  Check,
  Bookmark,
  BriefcaseBusiness,
  Database,
  Plus,
  LayoutDashboard,
  Mail,
  Menu,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  jobAllowance,
  PlatformCredit,
  site,
  TalentBrand,
} from "../web-common.jsx";
import { candidates, roles } from "../company-sample.js";
import { WhyHandpick, HiringGuide } from "./story.jsx";
import { InterviewSection } from "./interviews.jsx";
import { scrollBehavior } from "../motion.jsx";
import { examples, Spotlight, MatchPreview, SampleFace } from "./showcase.jsx";
import "./landing.css";

const tools = [
  {
    tab: "ai",
    icon: Sparkles,
    label: "Review resumes",
    title: "See why a candidate fits.",
    text: "AI checks each resume against the skills in your job post. See the evidence, spot gaps and compare experience, salary expectations and location before you decide who to interview.",
    link: "Open AI resume review",
  },
  {
    tab: "talent",
    icon: Users,
    label: "Headhunting",
    title: "Look beyond your applicants.",
    text: "Find people who are open to offers, even if they haven’t applied. Search by skill, experience or city. Choose a job to see the strongest matches and save candidates to your shortlist.",
    link: "Search for talent",
  },
  {
    tab: "sent",
    icon: Mail,
    label: "Reach out",
    title: "Start with a question about their work.",
    text: "Connect Gmail or Outlook to send a tailored message with the job link. Review the draft, add a question and send it from the same dashboard where you found the candidate.",
    link: "View invitations",
  },
  {
    tab: "jobs",
    icon: BriefcaseBusiness,
    label: "Post jobs",
    title: "Track every role in one place.",
    text: "Publish a job and Handpick drafts a LinkedIn post with the application link, ready to edit and copy. Follow applications and shortlists by role.",
    link: "Explore job posts",
  },
];
const questions = (days, demo, plans) => [
  [
    "Where is Handpick based?",
    "Handpick is an HR technology company based in the United Arab Emirates. We built Handpick Talent for employers and recruiters who want to find, contact and interview candidates in one place.",
  ],
  [
    "How does AI suggest a match?",
    "Handpick looks for the skills you request in each profile and readable CV. Direct matches come first. When candidates have the same number of matches, Handpick compares your experience, pay and location preferences, then related skills. You can check the evidence and decide who to contact.",
  ],
  [
    "Can I headhunt people who haven’t applied?",
    "Yes. Search candidates who have made their profiles discoverable to recruiters. Use a role, skill or location to start, then compare against an open position and invite the people you want to meet.",
  ],
  [
    "Can I contact candidates from the dashboard?",
    "Yes. Send a Handpick invitation or connect Gmail or Outlook to start an email. Check the recipient, personalize the message and choose when to send it. Reviewing a CV doesn’t send an email.",
  ],
  [
    "Can candidates complete an interview on their own?",
    "Yes. Create a voice interview from a job brief or import a FoloUp plan. Edit the questions and follow-up limits, then share the link. Candidates can speak or type and review their answers before submitting. Your dashboard shows the responses and evidence for each question.",
  ],
  [
    "How does behavioral interview feedback work?",
    "Choose teamwork, ownership or problem solving. With permission, paste a short, anonymized answer in English. A local AI model highlights a relevant passage. Wording checks look for a personal action and a result, then suggest a follow-up. A missing detail is a reason to ask a question. Your team decides what the answer means.",
  ],
  [
    "How do I connect Google Meet, Zoom or Teams?",
    "Join a one-to-one interview in a separate Chrome tab. After everyone agrees, open AI interviews, then First interview and Live call. Share the meeting tab with audio and allow microphone access. For desktop apps or browsers without tab audio, paste a transcript with speaker labels.",
  ],
  [
    "What does the live interview mark mean?",
    "Across three topics, Handpick checks whether you asked a relevant question and whether the answer describes a personal action and a result. Each check adds one mark, up to nine. Use gaps to plan follow-ups. Handpick does not judge tone, appearance or personality, or rank people by their interview answers.",
  ],
  [
    "Can I try the dashboard before subscribing?",
    demo
      ? "Yes. Open the dashboard to explore fictional roles and profiles. Try posting a job, searching for candidates or creating a shortlist. In the local demo, interview links and submissions expire after 24 hours."
      : "Yes. The free trial opens the full dashboard. Post your own jobs, search candidates who chose to be found, and create a shortlist.",
  ],
  [
    "How much does Handpick Talent cost?",
    "New recruiters start with a free trial" +
      (days ? " of " + days + " days" : "") +
      ". After that, a paid plan is optional." +
      plans
        .map(
          (p) =>
            " " +
            p.name +
            " is $" +
            p.monthlyUSD +
            " a month with " +
            (p.jobs === null ? "unlimited" : "up to " + p.jobs) +
            " active job" +
            (p.jobs === 1 ? "." : "s."),
        )
        .join(""),
  ],
  [
    "Do I need a card for the free trial?",
    "No. We never ask for card or payment details to start it. The trial ends by itself, so there is nothing to cancel and nothing is charged. Each account gets one trial.",
  ],
  [
    "Can I review resumes we already have?",
    "Yes. Upload PDF, DOCX or text files. You can also use Google Drive or a company database when those connections are configured. Only import resumes you have permission to use.",
  ],
  [
    "How long does a job stay open?",
    "A job stays on Handpick for up to 30 days. You can close it earlier. When it expires, Handpick removes the listing, its application records and its share link.",
  ],
];

function ToolDemo({ tab, example, contact, write, demo }) {
  const match = tab === "ai",
    outreach = tab === "sent",
    jobs = tab === "jobs";
  if (match)
    return (
      <div className="ht-sample">
        <MatchPreview example={example} demo={demo} write={write} />
      </div>
    );
  return (
    <div className="ht-sample" aria-label="Fictional product example">
      <div className="ht-sample-head">
        <strong>
          {
            {
              jobs: "Job posts",
              talent: "Talent directory",
              sent: "Invitation preview",
            }[tab]
          }
        </strong>
        <small>Sample</small>
      </div>
      {jobs ? (
        roles.slice(0, 3).map((job) => (
          <div className="ht-sample-row" key={job.id}>
            <BriefcaseBusiness size={19} />
            <div>
              <b>{job.title}</b>
              <small>Colombo · {job.mode}</small>
            </div>
            <span className="ht-active">Active</span>
          </div>
        ))
      ) : outreach ? (
        <>
          <div className="ht-sample-row">
            <SampleFace
              index={candidates.findIndex((p) => p.id === contact.id)}
            />
            <div>
              <b>{contact.name}</b>
              <small>{contact.role}</small>
            </div>
            <Mail size={18} />
          </div>
          <p>Hi {contact.name.split(" ")[0]},</p>
          <p>
            We’re hiring for a {example.job.title} role.{" "}
            {contact.id === example.person.id
              ? example.question
              : "Could you tell me about a recent project where you used " +
                contact.skills.split(",")[0] +
                "?"}
          </p>
          <p>Would you be open to a short call this week?</p>
        </>
      ) : (
        <>
          <div className="ht-query">
            <Search size={16} />
            Figma · 3+ years
          </div>
          {[0, 3, 9].map((index) => (
            <div className="ht-sample-row" key={index}>
              <SampleFace index={index} />
              <div>
                <b>{candidates[index].name}</b>
                <small>
                  {candidates[index].role} · {candidates[index].years} years
                </small>
              </div>
              <Bookmark size={17} />
            </div>
          ))}
        </>
      )}
    </div>
  );
}

const moves = [
  "Find new candidates, anywhere",
  "Screen every CV with AI",
  "Headhunt people open to offers",
  "Email the best fit in one click",
  "Hire remote or on-site",
  "Interview with smart follow-ups",
  "Fully automated, start to finish",
  "Build your company around great people",
];

export default function Landing({ user, demo, trial, trialLength, plans = [] }) {
  const [feature, select] = useState(0);
  const [index, setIndex] = useState(0);
  const [recipient, setRecipient] = useState(null);
  const example = examples[index];
  function choose(i) {
    setRecipient(null);
    setIndex(i);
    select(0);
  }
  function write(person) {
    setRecipient(person);
    select(tools.findIndex((t) => t.tab === "sent"));
  }
  const [menu, toggle] = useState(false);
  const tool = tools[feature];
  const start = user?.pro ? "#post" : user ? site.jobs + "#talent" : "#signin";
  const needsPlan = !demo && !user?.pro;
  const offer = trial > 0 && !user?.pro;
  const action = user?.pro
    ? "Post a job"
    : user?.recruiter
      ? "See plans"
      : "Start hiring";
  const cta = offer ? "Start free trial" : action;
  const dashboard = (demo || user?.pro) && (
    <a className="btn outline" href="#company">
      <LayoutDashboard size={17} />
      {user?.pro ? "My dashboard" : "Explore demo"}
    </a>
  );
  function jump(id) {
    toggle(false);
    document.getElementById(id)?.scrollIntoView({ behavior: scrollBehavior() });
  }
  return (
    <div
      className="ht-site"
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      <header className="ht-header ht-width">
        <TalentBrand />
        <div
          className={"ht-links" + (menu ? " ht-open" : "")}
          id="talent-links"
          role="navigation"
          aria-label="Employer site"
        >
          <button onClick={() => jump("why")}>Why Handpick</button>
          <button
            onClick={() => {
              select(0);
              jump("features");
            }}
          >
            AI review
          </button>
          <button
            onClick={() => {
              select(1);
              jump("features");
            }}
          >
            Headhunting
          </button>
          <button onClick={() => jump("process")}>How it works</button>
          <button onClick={() => jump("interviews")}>Interviews</button>
          <button onClick={() => jump("pricing")}>Pricing</button>
          <button onClick={() => jump("faq")}>FAQs</button>
        </div>
        <div className="ht-buttons">
          <a
            className={"btn" + (user?.pro ? "" : " outline")}
            href={user?.pro ? "#company" : "#signin"}
            onClick={() => toggle(false)}
          >
            {user?.pro ? "Dashboard" : "Sign in"}
          </a>
          {!user?.pro && (
            <a
              className="btn primary ht-start"
              href={start}
              onClick={() => toggle(false)}
            >
              {cta}
            </a>
          )}
          <button
            className="ht-menu"
            aria-label="Menu"
            aria-controls="talent-links"
            aria-expanded={menu}
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main>
        <section className="ht-hero ht-width">
          <div className="ht-copy">
            <div className="ht-eyebrow">
              <span>
                {[7, 4, 3].map((i) => (
                  <SampleFace key={i} index={i} />
                ))}
              </span>
              For hiring teams
            </div>
            <h1>
              <span>
                <em>Handpick</em> your
              </span>
              <br />
              <span>
                next hire <em>with AI.</em>
              </span>
            </h1>
            <div className="ht-ticker" aria-hidden="true">
              <Sparkles size={19} />
              <ul>
                {[...moves, moves[0]].map((text, i) => (
                  <li key={i}>{text}</li>
                ))}
              </ul>
            </div>
            <p>
              Search for people open to offers, let AI screen every CV and reach
              the best fit by email in a click. Remote or on-site, all from one
              fully automated hiring dashboard.
            </p>
            <div className="ht-buttons">
              <a className="btn primary" href={start}>
                {cta}
              </a>
              {dashboard}
            </div>
            {offer && (
              <small className="ht-terms">
                <Check size={15} /> {trial} days free
                <Check size={15} /> No card needed
              </small>
            )}
            <div className="ht-integrations">
              <span>Connect your tools</span>
              <div>
                <span>
                  <svg viewBox="0 0 24 20" aria-hidden="true">
                    <path fill="#4285f4" d="M0 4h5v15H2q-2 0-2-2z" />
                    <path fill="#34a853" d="M19 4h5v13q0 2-2 2h-3z" />
                    <path
                      fill="#ea4335"
                      d="M0 3Q0 -1 4 1l8 6 8-6q4-2 4 2v4l-12 9L0 7z"
                    />
                  </svg>
                  Gmail
                </span>
                <span>
                  <span className="outlook-logo" aria-hidden="true" />
                  Outlook
                </span>
                <span>
                  <svg viewBox="0 0 24 22" aria-hidden="true">
                    <path fill="#0f9d58" d="M0 14 8 0h8L4 21z" />
                    <path fill="#fbbc04" d="M8 0h8l8 14-4 7z" />
                    <path fill="#4285f4" d="M8 14h16l-4 7H4z" />
                  </svg>
                  Google Drive
                </span>
                <span>
                  <Database size={18} />
                  Database
                </span>
              </div>
            </div>
          </div>
          <Spotlight
            index={index}
            choose={choose}
            advance={setIndex}
            review={() => {
              choose(index);
              jump("features");
            }}
          />
        </section>
        <WhyHandpick next={() => jump("process")} />
        <section id="features" className="ht-tools">
          <div className="ht-width">
            <h2>
              One dashboard. <em>Every hire.</em>
            </h2>
            <div
              className="ht-switch"
              role="group"
              aria-label="Hiring features"
            >
              {tools.map(({ label, icon: Icon }, i) => (
                <button
                  key={label}
                  aria-pressed={i === feature}
                  onClick={() => select(i)}
                >
                  <Icon size={18} />
                  {label}
                </button>
              ))}
            </div>
            <div key={tool.tab} className="ht-demo" aria-live="polite">
              <div>
                <h3>{tool.title}</h3>
                <p>{tool.text}</p>
                {tool.tab === "ai" && (
                  <label className="ht-role-picker">
                    Try a sample role
                    <select
                      value={index}
                      onChange={(e) => choose(Number(e.target.value))}
                    >
                      {examples.map(({ job }, i) => (
                        <option value={i} key={job.id}>
                          {job.title}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <a
                  className="ht-text-link"
                  href={
                    needsPlan
                      ? start
                      : "#company?tab=" +
                        tool.tab +
                        (tool.tab === "ai" && !user?.pro
                          ? "&job=" + example.job.id
                          : "")
                  }
                >
                  {needsPlan ? cta : tool.link}
                </a>
              </div>
              <ToolDemo
                key={index}
                tab={tool.tab}
                example={example}
                demo={demo}
                write={write}
                contact={recipient || example.person}
              />
            </div>
          </div>
        </section>
        <HiringGuide
          index={index}
          choose={choose}
          review={() => {
            choose(index);
            jump("features");
          }}
        />
        <InterviewSection />
        {!!plans.length && (
          <section id="pricing" className="ht-width ht-section ht-pricing">
            <h2>
              Plans for <em>every team</em>
            </h2>
            <p>
              Every plan includes all recruiter tools. Bigger plans keep more
              jobs open at once.
              {offer && " Try it free for " + trial + " days first, no card needed."}
            </p>
            <div className="plans">
              {plans.map((plan) => (
                <article className="plan" key={plan.id}>
                  <h3>{plan.name}</h3>
                  <h2>{"$" + plan.monthlyUSD.toLocaleString("en-US")}</h2>
                  <p>USD per month</p>
                  <hr />
                  <div className="row benefit">
                    <Check size={18} />
                    {jobAllowance(plan.jobs)}
                  </div>
                </article>
              ))}
            </div>
            <a
              className="btn primary"
              href={user?.pro ? site.jobs + "#plans" : start}
            >
              {user?.pro ? "See my plan" : cta}
            </a>
          </section>
        )}
        <section className="ht-width ht-cta">
          <div>
            <h2>
              See who Handpick finds <em>for your opening.</em>
            </h2>
            <p>
              {offer
                ? "Post a role, let AI screen every CV and invite the best fit. Free for " +
                  trial +
                  " days, no card needed."
                : "Post a role, let AI screen every CV and invite the best fit."}
            </p>
          </div>
          <div className="ht-buttons">
            <a className="btn primary" href={start}>
              {cta}
            </a>
            {dashboard}
          </div>
        </section>
        <section id="faq" className="ht-width ht-section ht-faq">
          <h2>
            Hiring <em>FAQs</em>
          </h2>
          <div>
            {questions(trialLength, demo, plans).map(([question, answer]) => (
              <details key={question} name="hiring">
                <summary>
                  {question}
                  <Plus size={20} />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="ht-bottom ht-width">
          <div className="ht-offer">
            {offer && (
              <span className="ht-trial">
                <Sparkles size={15} /> {trial}-day free trial
              </span>
            )}
            <h2>
              {offer ? (
                <>
                  Meet your next hire, <em>free for {trial} days.</em>
                </>
              ) : (
                <>
                  Ready to <em>meet your next hire?</em>
                </>
              )}
            </h2>
            <p>
              {offer
                ? "Full access from the first minute: candidate search, AI screening, email outreach and interviews. No card details, and nothing to cancel."
                : "Search for people open to offers, let AI screen every CV and reach the best fit by email."}
            </p>
            <div className="ht-buttons">
              <a className="btn primary" href={start}>
                {cta}
              </a>
              {dashboard}
            </div>
            {offer && (
              <small>
                No card needed · Ends by itself · One trial per account
              </small>
            )}
          </div>
          {offer && (
            <ol className="ht-days" aria-label="How the free trial works">
              <li>
                <b>Today</b>
                <span>Create your hiring profile. No card needed</span>
                <em>$0</em>
              </li>
              <li>
                <b>Days 1 to {trial}</b>
                <span>Find, screen and invite candidates</span>
                <em>Free</em>
              </li>
              <li>
                <b>After day {trial}</b>
                <span>The trial ends. Subscribe only if you want to</span>
                <em>No charge</em>
              </li>
            </ol>
          )}
        </section>
      </main>
      <footer>
        <div className="ht-width row">
          <span>
            © {new Date().getFullYear()} Handpick Talent
            <PlatformCredit />
          </span>

          <a href={site.jobs + "#privacy"}>Privacy policy</a>
          <a href={site.jobs + "#cookies"}>Cookies</a>
          <a href={site.jobs + "#terms"}>Terms</a>
          <a href={site.jobs + "#refunds"}>Refunds</a>
          {demo && <small>Local demo</small>}
        </div>
      </footer>
    </div>
  );
}
