import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheck,
  Mail,
  Minus,
  ScanSearch,
  Search,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import { api } from "../web-common.jsx";
import { candidates, roles } from "../company-sample.js";
import { requestFit } from "./talent-ui.jsx";

export const examples = [
  {
    photo: "/sample-amaya.webp",
    face: "50% 33%",
    question: "How did customer feedback change the booking flow you designed?",
  },
  {
    photo: "/sample-ravi.webp",
    face: "62% 19%",
    question:
      "How did you decide which parts of the component library to test first?",
  },
  {
    photo: "/sample-nisha.webp",
    face: "24% 28%",
    question:
      "How did you approach copywriting for your campaigns across three channels?",
  },
].map((item, index) => {
  const person = candidates[index];
  const job = roles.find((role) => role.id === person.job);
  const required = job.skills.split(", ");
  const matches = required.filter((skill) =>
    person.skills.split(", ").includes(skill),
  );
  return { ...item, person, job, required, matches };
});

export function SampleFace({ index = 0 }) {
  const sample = examples[index];
  if (sample)
    return (
      <span
        aria-hidden="true"
        className="ht-face"
        style={{
          backgroundImage: "url(" + sample.photo + ")",
          backgroundSize: "238% auto",
          backgroundPosition: sample.face,
        }}
      />
    );
  const cell = [5, 9, 1, 2, 6, 7, 8, 3, 0, 10, 4, 11][index] ?? 5;
  return (
    <span
      className="ht-face"
      aria-hidden="true"
      style={{
        backgroundPosition:
          ((cell % 4) * 100) / 3 + "% " + Math.floor(cell / 4) * 50 + "%",
      }}
    />
  );
}

// The hero plays three steps of hiring, each built from one sample profile.
const first = (person) => person.name.split(" ")[0];
const delay = (seconds) => ({ animationDelay: seconds + "s" });

function Find() {
  return (
    <>
      <div className="ht-find">
        <Search size={15} />
        <span>Open to offers, anywhere</span>
      </div>
      <ul className="ht-rows">
        {examples.map(({ person, job, required, matches }, i) => (
          <li key={person.id} className={i ? "" : "ht-best"}>
            <SampleFace index={i} />
            <span>
              <b>{person.name}</b>
              <small>
                {person.role} · {job.mode}
              </small>
            </span>
            <em>
              {!i && <Sparkles size={12} />}
              {i
                ? matches.length + "/" + required.length + " skills"
                : "Best match"}
            </em>
          </li>
        ))}
      </ul>
    </>
  );
}

function Screen({ index, example: { person, required, matches } }) {
  return (
    <>
      <div className="ht-cv">
        <SampleFace index={index} />
        <span>
          <b>{person.name}</b>
          <small>
            {person.role} · {person.years} years
          </small>
        </span>
        <i className="ht-lines">
          <i />
          <i />
          <i />
        </i>
      </div>
      <div className="ht-skills">
        {required.map((skill, i) => {
          const found = matches.includes(skill);
          return (
            <span
              key={skill}
              className={found ? "" : "ht-gap"}
              style={delay(1.7 + i * 0.3)}
            >
              {found ? <Check /> : <Minus />}
              {skill}
            </span>
          );
        })}
      </div>
      <div className="ht-score">
        <b>
          {matches.length} of {required.length} skills matched
        </b>
        <i>
          <i
            style={{ width: (matches.length / required.length) * 100 + "%" }}
          />
        </i>
      </div>
    </>
  );
}

function Reach({ index, example: { person, job, matches } }) {
  const note =
    "Hi " +
    first(person) +
    ", your work with " +
    matches[0] +
    " and " +
    matches[1] +
    " stood out. Open to a quick chat?";
  return (
    <div className="ht-mail">
      <div>
        <small>To</small>
        <span className="ht-chip">
          <SampleFace index={index} />
          {person.name}
        </span>
      </div>
      <div>
        <small>Subject</small>
        <b>{job.title} role</b>
      </div>
      <p>
        {note.split(" ").map((word, i) => (
          <span key={i} style={delay(1 + i * 0.09)}>
            {word}{" "}
          </span>
        ))}
      </p>
      <span className="ht-send">
        <span>
          Send invite <Send size={14} />
        </span>
        <span>
          Sent <Check size={15} />
        </span>
      </span>
    </div>
  );
}

const scenes = [
  {
    step: "Find candidates",
    tab: "Find",
    icon: Search,
    body: Find,
    toast: () => [Users, examples.length + " new matches"],
  },
  {
    step: "Screen with AI",
    tab: "Screen",
    icon: ScanSearch,
    body: Screen,
    toast: ({ matches, required }) => [
      CircleCheck,
      matches.length + " of " + required.length + " skills matched",
    ],
  },
  {
    step: "Reach out",
    tab: "Reach out",
    icon: Mail,
    body: Reach,
    toast: () => [Send, "Invite sent"],
  },
];

export function Spotlight({ index, choose, advance, review }) {
  const example = examples[index];
  const scene = scenes[index];
  const [Toast, toast] = scene.toast(example);
  const [auto, setAuto] = useState(true);
  const [seen, setSeen] = useState(true);
  const root = useRef(null);
  // The story plays itself only while the hero is on screen, and stops for
  // good once someone picks a step.
  useEffect(() => {
    if (typeof IntersectionObserver !== "function") return;
    const watch = new IntersectionObserver(
      ([entry]) => setSeen(entry.isIntersecting),
      { threshold: 0.5 },
    );
    watch.observe(root.current);
    return () => watch.disconnect();
  }, []);
  const pick = (i) => {
    setAuto(false);
    choose(i);
  };
  const step = (delta) =>
    pick((index + delta + examples.length) % examples.length);
  return (
    <div
      ref={root}
      className={"ht-spotlight" + (seen ? "" : " ht-paused")}
      role="region"
      aria-label="How Handpick Talent works"
    >
      <div className="ht-shot">
        <img src="/recruiter.webp" alt="" fetchPriority="high" />
        <div
          className="ht-scene"
          key={index}
          aria-live={auto ? "off" : "polite"}
          aria-atomic="true"
        >
          <div className="ht-panel">
            <div className="ht-panel-head">
              <i>
                <scene.icon size={16} />
              </i>
              <b>{scene.step}</b>
              <small>Sample</small>
            </div>
            <scene.body index={index} example={example} />
            <button
              className="ht-why"
              onClick={() => {
                setAuto(false);
                review();
              }}
            >
              Why this match?
            </button>
          </div>
          <div className="ht-toast">
            <i>
              <Toast size={14} />
            </i>
            {toast}
          </div>
        </div>
      </div>
      <div className="ht-inset ht-sample-label">
        <i className="ht-live" />
        How it works
      </div>
      <div className="ht-inset ht-gallery">
        <div className="ht-steps">
          {scenes.map(({ step, tab, icon: Icon }, i) => (
            <button
              key={tab}
              aria-pressed={i === index}
              aria-label={"Show step " + (i + 1) + ": " + step}
              onClick={() => pick(i)}
            >
              <Icon size={15} />
              {tab}
            </button>
          ))}
        </div>
        <span className="ht-progress" aria-hidden="true">
          {auto && (
            <i
              key={index}
              onAnimationEnd={() => advance((index + 1) % examples.length)}
            />
          )}
        </span>
        <div className="ht-carousel-controls">
          <span>
            0{index + 1} <small>/ 0{examples.length}</small>
          </span>
          <button aria-label="Previous step" onClick={() => step(-1)}>
            <ArrowLeft size={19} />
          </button>
          <button aria-label="Next step" onClick={() => step(1)}>
            <ArrowRight size={19} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function MatchPreview({ example, demo, write }) {
  const { job, person, required, matches } = example;
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selected, pick] = useState(0);
  async function compare() {
    setBusy(true);
    setError("");
    try {
      const data = await requestFit(api, false, job, "directory");
      setResult(data);
    } catch {
      setError(
        "We couldn’t compare the sample profiles. Try again in a moment.",
      );
    } finally {
      setBusy(false);
    }
  }
  const row = result?.rows[selected];
  const profile = row || person;
  const skills = row?.matches || matches;
  return (
    <>
      <div className="ht-sample-head">
        <strong>{job.title}</strong>
        <small>Sample review</small>
      </div>
      {result && (
        <label className="ht-ranked">
          Top matches from {result.rows.length} profiles
          <select
            value={selected}
            onChange={(e) => pick(Number(e.target.value))}
          >
            {result.rows.slice(0, 3).map((p, i) => (
              <option key={p.id} value={i}>
                {i + 1}. {p.name} · {p.matches.length}/
                {result.requirements.length} skills
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="ht-sample-row">
        <SampleFace index={candidates.findIndex((p) => p.id === profile.id)} />
        <div>
          <b>{profile.name}</b>
          <small>
            {profile.role} · {profile.years} years
          </small>
        </div>
        <Sparkles size={19} />
      </div>
      <div className="ht-requirements">
        {(result?.requirements || required).map((skill) => {
          const found = skills.includes(skill);
          return (
            <span
              key={skill}
              className={found ? "ht-proof" : "ht-proof ht-missing"}
            >
              {found ? <Check size={15} /> : <Minus size={15} />}
              {skill}
              {!found && " · check"}
            </span>
          );
        })}
      </div>
      <blockquote>
        “{profile.experience}”
        <small>From {profile.name.split(" ")[0]}’s sample profile</small>
      </blockquote>
      {row ? (
        <div className="ht-result" aria-live="polite">
          {row.evidence.map(({ kind, ok, label, target }) => (
            <div key={kind}>
              {ok ? <CircleCheck size={15} /> : <Minus size={15} />} {label}
              <small>{target}</small>
            </div>
          ))}
          {row.related.map(({ skill, evidence }) => (
            <small key={skill}>
              Check whether {evidence} included {skill}.
            </small>
          ))}
        </div>
      ) : (
        demo && (
          <button className="btn primary" disabled={busy} onClick={compare}>
            <Sparkles size={16} />
            {busy
              ? "Comparing profiles…"
              : "Compare " + candidates.length + " sample profiles"}
          </button>
        )
      )}
      {error && <p role="alert">{error}</p>}
      {(!demo || row) && (
        <button className="ht-text-link" onClick={() => write(profile)}>
          <Mail size={17} />
          Preview outreach <ArrowRight size={16} />
        </button>
      )}
    </>
  );
}
