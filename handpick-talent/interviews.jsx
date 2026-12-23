import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  MessageSquareText,
  Sparkles,
  LockKeyhole,
  CircleHelp,
  Check,
  RotateCcw,
} from "lucide-react";
import { api } from "../web-common.jsx";
import { answerLimit, interviewTopics } from "../interview-samples.js";
import { scrollBehavior } from "../motion.jsx";
import "./interviews.css";

function Feedback({ result }) {
  const { quote, personal, followUp, result: outcome } = result;
  return (
    <div className="iv-feedback">
      <div className="iv-finding">
        {personal ? <Check /> : <CircleHelp />}
        <div>
          <b>{personal ? "Individual action" : "Clarify their contribution"}</b>
          {quote && <blockquote>“{quote}”</blockquote>}
          {!personal && (
            <p>
              {quote
                ? "Ask which part of this work the candidate handled personally."
                : "No clear passage matched this topic. Check the full answer or ask for a specific example."}
            </p>
          )}
        </div>
      </div>
      <div className="iv-finding">
        {outcome ? <Check /> : <CircleHelp />}
        <div>
          <b>{outcome ? "Possible outcome" : "Check the outcome"}</b>
          {outcome ? (
            <blockquote>
              {outcome === quote
                ? "The same passage mentions a possible result. Confirm what changed."
                : "“" + outcome + "”"}
            </blockquote>
          ) : (
            <p>
              The excerpt has no clear result wording. Ask what changed for the
              team or customer.
            </p>
          )}
        </div>
      </div>
      <div className="iv-probe">
        <b>
          <MessageSquareText size={16} /> Suggested follow-up
        </b>
        <p>{followUp}</p>
      </div>
      <small>
        Local AI finds a relevant passage. English wording checks flag actions
        and outcomes. Verify both against the full answer.
      </small>
    </div>
  );
}

export function InterviewReview({
  showcase = false,
  live = false,
  demo = false,
}) {
  const [topic, setTopic] = useState("teamwork");
  const [sample, setSample] = useState(showcase || !live);
  const [notes, setNotes] = useState("");
  const [consent, confirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const output = useRef(null);
  const current = interviewTopics[topic];
  const editable = !showcase && (live || demo);
  function reset() {
    setError("");
    setResult(null);
  }
  function clear() {
    setNotes("");
    confirm(false);
    reset();
  }
  useEffect(() => {
    window.addEventListener("pagehide", clear);
    return () => window.removeEventListener("pagehide", clear);
  }, []);
  async function analyze() {
    reset();
    setBusy(true);
    try {
      const data = sample
        ? await api("interview-example", { topic })
        : await api("interview-feedback", { topic, answer: notes, consent });
      setResult(data);
      requestAnimationFrame(() => {
        const el = output.current;
        if (!el) return;
        const { top, bottom } = el.getBoundingClientRect();
        if (top < 0 || bottom > window.innerHeight)
          el.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={"iv-review " + (showcase ? "iv-sample" : "iv-desk")}>
      <div className="iv-paper">
        {!showcase && (
          <>
            <div className="iv-title">
              <h3>Behavioral question</h3>
              <small>
                <LockKeyhole size={13} /> Local AI
              </small>
            </div>
            <p>
              Choose a skill for this role. Ask each candidate the same opening
              question and review one written answer at a time.
            </p>
          </>
        )}
        <div role="group" aria-label="Interview topic" className="iv-topics">
          {Object.entries(interviewTopics).map(([value, item]) => (
            <button
              key={value}
              disabled={busy}
              aria-pressed={value === topic}
              onClick={() => {
                setTopic(value);
                reset();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <h3 className="iv-question">{current.question}</h3>
        {editable && demo && (
          <div className="iv-mode" role="group" aria-label="Answer source">
            <button
              disabled={busy}
              aria-pressed={!sample}
              onClick={() => {
                setSample(false);
                reset();
              }}
            >
              Enter answer
            </button>
            <button
              disabled={busy}
              aria-pressed={sample}
              onClick={() => {
                setSample(true);
                reset();
              }}
            >
              Sample answer
            </button>
          </div>
        )}
        {sample ? (
          <div className="iv-answer">
            <b>Fictional candidate</b>
            <p>“{current.answer}”</p>
          </div>
        ) : (
          <>
            <label className="iv-field">
              <span>
                {demo
                  ? "Fictional answer only"
                  : "Candidate’s answer in English"}
              </span>
              <textarea
                autoComplete="off"
                spellCheck={false}
                value={notes}
                minLength={20}
                maxLength={answerLimit}
                disabled={busy}
                placeholder="Paste a short excerpt in the candidate’s own words. Leave out names, contact details and sensitive information."
                rows={7}
                onChange={(e) => {
                  setNotes(e.target.value);
                  reset();
                }}
              />
            </label>
            <div className="iv-count">
              <button onClick={clear} disabled={busy}>
                <RotateCcw size={13} /> Clear answer
              </button>
              <span>
                {notes.length} / {answerLimit}
              </span>
            </div>
            <label className="iv-check">
              <input
                type="checkbox"
                checked={consent}
                disabled={busy}
                onChange={(e) => {
                  confirm(e.target.checked);
                  reset();
                }}
              />
              <span>
                {demo
                  ? "I’m using fictional data in this local demo."
                  : "I have the candidate’s permission for AI review and removed identifying and sensitive details."}
              </span>
            </label>
            <small>
              Handpick processes the text on its server without saving it to
              your account or database. Leaving this tool clears the notes.
            </small>
          </>
        )}
        {error && (
          <p role="alert" className="accent">
            {error}
          </p>
        )}
        {showcase && result ? null : (
          <button
            className="btn primary iv-submit"
            onClick={analyze}
            disabled={
              busy || (!sample && (!consent || notes.trim().length < 20))
            }
          >
            <Sparkles size={17} />{" "}
            {busy ? "Reviewing answer…" : "Get AI feedback"}
          </button>
        )}
        {!showcase && !editable && (
          <p>
            With a company subscription you can review your own interview
            excerpts.
          </p>
        )}
      </div>
      <div
        ref={output}
        className="iv-output"
        aria-live="polite"
        aria-busy={busy}
      >
        {(!showcase || result) && (
          <div className="iv-paper">
            <div className="iv-title">
              <h3>
                <Sparkles size={21} />
                Interview feedback
              </h3>
            </div>
            {result ? (
              <Feedback result={result} />
            ) : (
              <>
                <p>
                  Use this checklist during the conversation. After review,
                  you’ll see excerpts and a follow-up question here.
                </p>
                <ol className="iv-guide">
                  <li>
                    <b>Context</b>What was the candidate trying to change?
                  </li>
                  <li>
                    <b>Action</b>Which choice did they make and why?
                  </li>
                  <li>
                    <b>Outcome</b>Who noticed a difference? How did they check?
                  </li>
                </ol>
                <small>
                  Use job-related evidence. This tool doesn’t record audio or
                  video, infer personality or make hiring decisions.
                </small>
              </>
            )}
            {showcase && result && (
              <button
                className="iv-next"
                onClick={() => {
                  const topics = Object.keys(interviewTopics);
                  setTopic(topics[(topics.indexOf(topic) + 1) % topics.length]);
                  reset();
                  output.current.closest(".iv-review").scrollIntoView({
                    behavior: scrollBehavior(),
                    block: "start",
                  });
                }}
              >
                Try another question <ArrowRight size={16} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function InterviewSection() {
  return (
    <section id="interviews" className="ht-interviews">
      <div className="ht-width ht-section">
        <div className="iv-intro">
          <span>
            <Sparkles size={17} /> AI interview feedback
          </span>
          <h2>
            What did they <em>actually do?</em>
          </h2>
          <p>
            A CV might say “led a team.” Ask about a real disagreement. See what
            the candidate did, what changed and where to follow up.
          </p>
          <p>
            With everyone’s permission, transcribe both sides of a first
            interview from a Google Meet, Zoom or Teams browser tab. Check the
            transcript, then see which questions, actions and results you
            covered.
          </p>
          <p>
            Prefer a self-guided interview? Send a link and let candidates
            answer by voice or text on their own time.
          </p>
          <a href="#company?tab=interviews" className="btn">
            Create a voice interview
          </a>{" "}
          <a href="#company?tab=interviews&mode=call" className="btn">
            Open first interview
          </a>
          <small>
            Try a fictional answer here. The interview mark measures coverage.
            Your team makes the hiring decision.
          </small>
        </div>
        <InterviewReview showcase />
      </div>
    </section>
  );
}
