import React, { useEffect, useState } from "react";
import { Globe2, Search, Plus } from "lucide-react";
import { api, site } from "./web-common.jsx";
import { allCountries, regionCode } from "./regions.js";
import "./discover.css";

function Join({ c }) {
  return (
    <button className="btn primary" onClick={c.join}>
      {c.u?.role ? "Edit my profile" : "Create a free profile"}
    </button>
  );
}

export function About({ c }) {
  return (
    <article className="discover-page">
      <header className="story-hero">
        <div>
          <span>About us</span>
          <h1>
            Who’s looking <br />
            <em>for you?</em>
          </h1>
          <p>
            Most job searches start with you looking for a company. We built
            Handpick so a company can start the conversation, too.
          </p>
          <a className="btn" href="#how-it-works">
            How it works
          </a>
        </div>
        <img src="/seeker.webp" alt="" />
      </header>
      <section className="story-block">
        <h2>
          Why we built <em>Handpick.</em>
        </h2>
        <div>
          <p>
            A job title rarely tells the whole story. A support specialist who
            built a reporting dashboard might be ready for a first role in data.
            We want recruiters to see that project, even if the title on the CV
            hasn’t caught up.
          </p>
          <p>
            Based in the UAE, we bring job seekers and recruitment teams
            together across borders. You can explore jobs around the world,
            build a digital resume and decide when to let recruiters find you.
          </p>
          <a href="#locations">Explore jobs by country</a>
        </div>
      </section>
      <section className="story-block">
        <h2>
          How we use <em>AI.</em>
        </h2>
        <div>
          <p>
            On Handpick Talent, recruiters can use AI to compare the skills in a
            profile or CV with the requirements of an open role. They can check
            the original resume, ask follow-up questions and invite a candidate
            to interview.
          </p>
          <p>
            You decide whether to make your profile discoverable and which
            invitations to answer. Hiring decisions stay with the people doing
            the hiring.
          </p>
          <a href={site.talent}>Meet Handpick Talent</a>
        </div>
      </section>
      <div className="story-cta">
        <h2>
          Ready to get <em>handpicked?</em>
        </h2>
        <Join c={c} />
      </div>
    </article>
  );
}

const steps = [
  [
    "Create your digital resume",
    "Choose the role you want, add your experience and describe a project you’re proud of. A PDF is optional. You can edit your profile anytime.",
  ],
  [
    "See jobs that fit",
    "Save your profile to see jobs related to your target role and skills. Your location and work preferences help order the results. You can also search by company, country or work arrangement.",
  ],
  [
    "Choose who can find you",
    "Turn on “Let recruiters find me” if you want subscribed recruiters to see your details, contact you and download your attached CV. Leave it off to keep your profile private while you search.",
  ],
  [
    "Start a conversation",
    "Apply to roles you like or check your account for invitations. Review the company and the role before replying. Some jobs take you to the employer’s website to finish your application.",
  ],
];
const questions = [
  [
    "Can I look for work for free?",
    (free) =>
      "Yes. Your profile, job search and digital resume are free. " +
      (free
        ? "PDF and Word downloads from the resume builder are free for now too."
        : "The separate resume builder offers paid PDF and Word downloads."),
  ],
  [
    "Do I have to make my profile visible?",
    "No. Private profiles still get job suggestions after saving. When you apply through Handpick, that employer can see your application details and any CV you share.",
  ],
  [
    "Can I get job alerts by email?",
    "Yes. Choose “Email me matching jobs” in your profile to receive up to five recent matches a day. You can unsubscribe or change the setting at any time.",
  ],
  [
    "Can I work remotely from another country?",
    "Some remote openings are limited to specific countries. Use “Work from anywhere” to find openings listed as worldwide, then check the employer’s location and work authorization requirements.",
  ],
];
export function HowItWorks({ c }) {
  return (
    <article className="discover-page">
      <header className="story-hero process-hero">
        <div>
          <span>How it works</span>
          <h1>
            One profile.
            <br />
            <em>Two ways in.</em>
          </h1>
          <p>
            Find a job you love, or let a recruiter find you. Start with a free
            profile and choose what happens next.
          </p>
          <Join c={c} />
        </div>
        <img
          src="/interview-invite.svg"
          alt="Example of an interview invitation on Handpick"
        />
      </header>
      <section className="story-block">
        <h2>
          Getting <em>started.</em>
        </h2>
        <ol>
          {steps.map(([title, copy]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{copy}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="story-block">
        <h2>
          Common <em>questions.</em>
        </h2>
        <div>
          {questions.map(([title, copy]) => (
            <details key={title}>
              <summary>
                {title}
                <Plus size={19} />
              </summary>
              <p>{copy.call ? copy(c.info.freeResumes) : copy}</p>
            </details>
          ))}
          <a href="#privacy">Read the privacy policy</a>
        </div>
      </section>
      <div className="story-cta">
        <h2>
          Where do you want to <em>work?</em>
        </h2>
        <a className="btn" href="#locations">
          Jobs by location
        </a>
      </div>
    </article>
  );
}
export function Locations() {
  const [counts, setCounts] = useState(null),
    [keyword, search] = useState(""),
    [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    api("job-locations")
      .then((result) => {
        if (active) setCounts(result);
      })
      .catch(() => {
        if (active) setCounts(false);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  const q = keyword.trim().toLowerCase();
  const choices = Object.entries(allCountries).filter(
    ([code, name]) =>
      counts?.[code] &&
      (name.toLowerCase().includes(q) || code === q || code === regionCode(q)),
  );
  return (
    <article className="discover-page">
      <header className="location-intro">
        <span>
          <Globe2 size={17} /> Jobs by location
        </span>
        <h1>
          Where <em>next?</em>
        </h1>
        <p>Explore current openings by country or territory.</p>
        <label>
          <Search size={21} />
          <input
            type="search"
            aria-label="Search countries"
            value={keyword}
            onChange={(e) => search(e.target.value)}
            placeholder="Search countries and territories"
          />
        </label>
        <a href="#jobs?mode=Remote&scope=worldwide">Work from anywhere</a>
      </header>
      {counts === false ? (
        <button
          className="btn"
          onClick={() => {
            setCounts(null);
            retry(attempt + 1);
          }}
        >
          Reload locations
        </button>
      ) : !counts ? (
        <p role="status">Loading locations…</p>
      ) : (
        <>
          <p role="status">
            {choices.length
              ? choices.length +
                (choices.length === 1 ? " location" : " locations") +
                " with open jobs"
              : "No locations found. Try another country or explore worldwide remote jobs."}
          </p>
          <div className="country-links">
            {choices.map(([code, name]) => (
              <a key={code} href={"#jobs?region=" + code}>
                <b>{name}</b>
                <small>
                  {counts[code].toLocaleString("en-US")}{" "}
                  {counts[code] === 1 ? "job" : "jobs"}
                </small>
              </a>
            ))}
          </div>
        </>
      )}
    </article>
  );
}
