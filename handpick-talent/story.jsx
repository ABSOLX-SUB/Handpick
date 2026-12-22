import React from "react";
import {
  ArrowRight,
  Search,
  MessagesSquare,
  ListChecks,
  Mail,
} from "lucide-react";
import { reveal } from "../motion.jsx";
import { SampleFace, examples } from "./showcase.jsx";
import "./story.css";

const benefits = [
  [
    Search,
    "Reach people who haven’t applied",
    "Candidates choose to be found. Search their profiles by skill, city or experience and invite someone whose work fits your opening.",
  ],
  [
    ListChecks,
    "See the work behind a job title",
    "AI pulls out relevant skills from CVs and flags gaps to check. Your team can see why a person made the shortlist and what to ask in the interview.",
  ],
  [
    MessagesSquare,
    "Make the first message personal",
    "Use a specific project from the profile to start a conversation. Keep job posts, applicants, shortlists and Handpick invitations together.",
  ],
];

function Skyline() {
  return (
    <svg
      className="ht-sky"
      aria-hidden="true"
      viewBox="0 0 600 168"
      fill="none"
    >
      <defs>
        <linearGradient id="ht-sunset" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#ff887d" />
          <stop offset="1" stopColor="#ffcdaf" />
        </linearGradient>
      </defs>
      <circle cx="401" cy="140" r="87" fill="url(#ht-sunset)" />
      <g
        stroke="#c94e46"
        strokeWidth="1.3"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M-4 136h26v-11h19v-17h19v33h11v-15h12v-18h14v32h12v-22h5v-10h18v12h21v-9h12v23h32v-11h16v-17h16v32h8v-13h28v-7h17v21h18v-27h16v6h32v-16h13v20h25v13h92v-18h52v15h20v-16h12v-13h18v29h22"
          strokeOpacity=".45"
        />
        <path
          fill="#ffe3da"
          d="M-5 154h78q55 0 88-8c50-13 90 4 157 5h286v18H-5z"
        />
        <path
          fill="#ffe4d9"
          d="M79 150q17-17 46-17t47 17zM116 134q-4-37-21-68 40 17 49 69z"
        />
        <path d="M95 66q56 37 49 69M112 84l24 3m-24 6 14 3m-11 6 16 2m-14 6 17 2m-15 6 17 2m-16 6 17 2m-23-75 8 76M196 144v-42l18-15v57m-12 0v-40l12-10m13 50V91l18 14v42m-12-3V102l12 10" />
        <path
          fill="#ffe6db"
          d="M329 148v-19h6v-19h4V93h4V77h4V59h3V45h3V30h3v15h2v23h4v16h3v15h4v21h5v13h6v15z"
        />
        <path d="M355 30V3m0 45v99m-5-88v88m-6-54v54m17-61v61m5-37v37m-28-17v17M278 148V96h30v53m-25-1v-46h20v46" />
        <path
          fill="#ffe4d9"
          d="M417 150v-28h10v-16h9V92h4v14h8v16h7v28m12 0v-31l24-16v47m14 0v-46h6V94h10v10h5v46m12 0v-20h29v20"
        />
        <path d="M-2 156h606m-424 6h73m17 0h117m32 1h64M247 60q6-3 11 2 3-7 11-7m-57 10q4-2 8 2 1-5 8-5" />
      </g>
    </svg>
  );
}

export function WhyHandpick({ next }) {
  return (
    <section className="ht-width ht-story ht-section" id="why">
      <div className="ht-origin" ref={reveal}>
        <span>
          <i aria-hidden="true" /> Based in the United Arab Emirates
        </span>
        <h2>
          Why we built <em>Handpick.</em>
        </h2>
        <p>
          Some of the best people for a role never see the job post. And a great
          CV can get lost in a crowded inbox.
        </p>
        <p>
          We’re an HR technology company based in the UAE. We built Handpick
          Talent to help hiring teams spot relevant work, reach people open to a
          move and give each conversation a clear purpose.
        </p>
        <Skyline />
      </div>
      <div className="ht-benefits" ref={reveal}>
        {benefits.map(([Icon, title, text]) => (
          <article key={title}>
            <span>
              <Icon size={22} />
            </span>
            <div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </article>
        ))}
        <button className="ht-text-link" onClick={next}>
          See how hiring works <ArrowRight size={17} />
        </button>
      </div>
    </section>
  );
}

const steps = [
  [
    "Define success for the role",
    "Create your company profile, then describe what the hire needs to deliver. Separate essential skills from those you can teach.",
  ],
  [
    "Build a pool of candidates",
    "Post and share your job link. Compare applicants with people who opted into discovery, or import CVs you have permission to review.",
  ],
  [
    "Check the evidence together",
    "Look for examples of the work you need. Check practical details like pay expectations and location. Treat missing details as questions to ask.",
  ],
  [
    "Invite someone to talk",
    "Save your shortlist, open a profile and send a Handpick invitation. You can also connect Gmail or Outlook, review your message and include the job link.",
  ],
];

const outreach = [
  ["booking flow and customer tests", "simplify the way guests book a stay"],
  ["component library and automated UI tests", "build an accessible checkout"],
  [
    "work tracking conversions across three channels",
    "plan a new product launch",
  ],
];

export function HiringGuide({ index, choose, review }) {
  const { person, job } = examples[index];
  const [work, goal] = outreach[index];
  return (
    <section id="process" className="ht-width ht-section ht-guide">
      <div>
        <span className="ht-overline">How it works</span>
        <h2>
          From a job brief to a <em>first conversation.</em>
        </h2>
        <ol>
          {steps.map(([title, text], i) => (
            <li key={title} ref={reveal}>
              <span aria-hidden="true">0{i + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="ht-note" ref={reveal}>
        <div className="ht-note-top">
          <Mail size={20} /> First message <small>Example</small>
        </div>
        <label>
          Choose an example role
          <select
            value={index}
            onChange={(e) => choose(Number(e.target.value))}
          >
            {examples.map(({ job }, i) => (
              <option key={job.id} value={i}>
                {job.title}
              </option>
            ))}
          </select>
        </label>
        <div aria-live="polite">
          <div className="ht-note-to">
            <SampleFace index={index} />
            <div>
              <b>{person.name}</b>
              <small>{person.role}</small>
            </div>
          </div>
          <p>Hi {person.name.split(" ")[0]},</p>
          <p>
            Your {work} caught my eye. We’re looking for a {job.title} to help
            us {goal}.
          </p>
          <p>
            Would you be open to a 15-minute call this week? I’d love to hear
            how you approached that project and share what our team is working
            on.
          </p>
          <p>
            Thanks,
            <br />
            Sam
          </p>
        </div>
        <button className="ht-text-link" onClick={review}>
          See why this person fits <ArrowRight size={16} />
        </button>
        <a href="#company?tab=talent" className="btn">
          Search the directory
        </a>
      </div>
    </section>
  );
}
