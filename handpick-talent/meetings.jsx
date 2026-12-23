import React, { useEffect, useRef, useState } from "react";
import {
  Captions,
  CircleStop,
  FileText,
  ListChecks,
  Mic,
  MonitorUp,
  Sparkles,
  Video,
} from "lucide-react";
import { api } from "../web-common.jsx";
import { scrollBehavior } from "../motion.jsx";
import {
  interviewTopics,
  sampleTranscript,
  transcriptLimit,
} from "../interview-samples.js";
import Studio from "./studio.jsx";
import Scheduler from "./scheduler.jsx";
import { InterviewReview } from "./interviews.jsx";
import { meetingSession } from "./meeting-session.js";
import "./meetings.css";

const questions = Object.values(interviewTopics);

function Scorecard({ score }) {
  return (
    <div className="iv-paper mt-score">
      {score ? (
        <>
          <div className="iv-title">
            <h3>Interview coverage</h3>
            <strong>
              {score.covered} / {score.total}
            </strong>
          </div>
          <progress
            value={score.covered}
            max={score.total}
            aria-label="Interview coverage"
          />
          <p>
            Each topic earns one mark for a relevant question, one for a
            personal action and one for a stated result. This measures the
            conversation. It doesn’t rate the candidate.
          </p>
          {score.results.map((row) => (
            <article key={row.topic}>
              <div className="iv-title">
                <h3>{interviewTopics[row.topic].label}</h3>
                <b>{row.points} / 3</b>
              </div>
              <dl>
                <dt>Question</dt>
                <dd>{row.question || "No matching question found."}</dd>
                <dt>Individual action</dt>
                <dd>
                  {row.personal
                    ? row.quote
                    : "Check what the candidate did personally."}
                </dd>
                <dt>Outcome</dt>
                <dd>{row.result || "No clear result identified."}</dd>
              </dl>
              <div className="iv-probe">
                <b>Ask next</b>
                <p>{row.followUp}</p>
              </div>
            </article>
          ))}
          <small>
            Local AI pairs questions with topics and finds relevant passages.
            English wording checks can miss details. Confirm every mark against
            the transcript.
          </small>
        </>
      ) : (
        <>
          <div className="iv-title">
            <h3>
              <ListChecks size={20} /> First interview guide
            </h3>
          </div>
          <p>
            Ask these questions in any order. Leave room for the candidate to
            describe their own actions and results.
          </p>
          <ol className="iv-guide">
            {questions.map(({ label, question }) => (
              <li key={label}>
                <b>{label}</b>
                {question}
              </li>
            ))}
          </ol>
          <div className="iv-probe">
            <b>9 coverage marks</b>
            <p>
              Each topic has three checks. Did you ask about it? Did the
              candidate describe an action and a result?
            </p>
          </div>
          <small>
            Fill gaps with a follow-up. The mark covers the interview, with no
            personality or hiring score.
          </small>
        </>
      )}
    </div>
  );
}

function FirstInterview({ demo, live, speech, callButton }) {
  const [mode, setMode] = useState(live ? "call" : "sample");
  const [draft, setDraft] = useState("");
  const [state, setState] = useState("idle");
  const [consent, setConsent] = useState(false);
  const [verified, setVerified] = useState(false);
  const [score, setScore] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const session = useRef(null),
    field = useRef(null),
    output = useRef(null);
  const sample = mode === "sample",
    call = mode === "call",
    active = state !== "idle";
  const allowed = demo || live;
  const supported = !!(
    navigator.mediaDevices?.getDisplayMedia &&
    navigator.mediaDevices?.getUserMedia &&
    window.AudioWorkletNode
  );
  useEffect(() => {
    if (state !== "listening") return;
    const title = document.title;
    document.title = "● Listening · Handpick Talent";
    return () => {
      document.title = title;
    };
  }, [state]);
  useEffect(() => {
    if (active && field.current)
      field.current.scrollTop = field.current.scrollHeight;
  }, [active, draft]);
  useEffect(() => {
    const leave = () => {
      session.current?.dispose();
      setState("idle");
      setDraft("");
      setConsent(false);
      setVerified(false);
      setScore(null);
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      session.current?.dispose();
    };
  }, []);
  function reset() {
    setVerified(false);
    setScore(null);
    setError("");
  }
  function listen() {
    reset();
    const next = meetingSession({
      state: (value) => {
        if (value === "idle") session.current = null;
        setState(value);
      },
      report: setError,
      transcript: setDraft,
    });
    session.current = next;
    setState("connecting");
    next.start();
  }
  async function review() {
    setBusy(true);
    setError("");
    setScore(null);
    try {
      const data = sample
        ? await api("meeting-example", {})
        : await api("meeting-feedback", { answer: draft, consent: verified });
      setScore(data);
      requestAnimationFrame(() =>
        output.current?.scrollIntoView({
          behavior: scrollBehavior(),
          block: "start",
        }),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="iv-review iv-desk mt-review">
      <div className="iv-paper">
        <div className="iv-title">
          <h3>First interview</h3>
          <small>English · One-to-one</small>
        </div>
        <p>
          Connect a browser call or bring a transcript from another meeting
          platform.
        </p>
        <div role="group" aria-label="Meeting source" className="iv-topics">
          {[
            ["call", "Live call"],
            ["paste", "Paste transcript"],
            ...(demo ? [["sample", "Example"]] : []),
          ].map(([id, label]) => (
            <button
              key={id}
              ref={id === "call" ? callButton : null}
              disabled={active || busy}
              aria-pressed={mode === id}
              onClick={() => {
                setMode(id);
                reset();
                setConsent(false);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {sample ? (
          <div className="mt-example">
            <b>Fictional first interview</b>
            <p>{sampleTranscript}</p>
          </div>
        ) : !allowed ? (
          <p>
            Use the example now. An active recruiter plan enables your own calls
            and transcripts.
          </p>
        ) : (
          <>
            {call && (
              <>
                <div className="mt-platforms">
                  <Video size={19} /> Google Meet · Zoom Web · Teams Web
                </div>
                {!active && !draft && (
                  <>
                    <p>
                      Join the call in a separate Chrome tab. Wear headphones,
                      ask everyone for permission, then share only that tab with{" "}
                      <b>Share tab audio</b> enabled. Allow your microphone too.
                    </p>
                    <div className="iv-probe">
                      <b>Ask before you start</b>
                      <p>
                        “May I use Handpick to transcribe both sides of this
                        interview and suggest follow-up questions? We can
                        continue without it.”
                      </p>
                    </div>
                    <p>
                      Handpick sends audio to its server for local
                      transcription. It doesn’t save a recording or process
                      video. Meeting mute doesn’t mute Handpick. Stop here if
                      anyone withdraws permission.
                    </p>
                    {!speech || !supported ? (
                      <p role="status" className="accent">
                        {!speech
                          ? "Speech recognition is unavailable on this server."
                          : "This browser cannot share tab audio here."}{" "}
                        Paste a transcript instead.
                      </p>
                    ) : (
                      <>
                        <label className="iv-check">
                          <input
                            type="checkbox"
                            checked={consent}
                            onChange={(e) => setConsent(e.target.checked)}
                          />
                          <span>
                            Everyone agreed to live transcription and AI review.{" "}
                            {demo && "I’m using a fictional test call."}
                          </span>
                        </label>
                        <button
                          className="btn primary"
                          disabled={!consent}
                          onClick={listen}
                        >
                          <MonitorUp size={17} />
                          Connect meeting tab
                        </button>
                        <small>
                          Up to 45 minutes. Other participants won’t see this
                          page’s listening indicator. Tell them when you start
                          and stop.
                        </small>
                      </>
                    )}
                  </>
                )}
                {active && (
                  <div className="mt-active">
                    <strong role="status">
                      <Mic size={18} />
                      {state === "connecting"
                        ? "Waiting for permissions…"
                        : state === "finishing"
                          ? "Finishing transcript…"
                          : "Listening · Mic + meeting tab"}
                    </strong>
                    <button
                      className="btn"
                      onClick={() => session.current?.stop()}
                      disabled={state === "finishing"}
                    >
                      <CircleStop size={17} />
                      {state === "connecting" ? "Cancel" : "Stop listening"}
                    </button>
                    <small>
                      Muting the meeting doesn’t mute this microphone. Stop here
                      to end capture on both sides.
                    </small>
                  </div>
                )}
              </>
            )}
            {(!call || draft || active) && (
              <>
                <label className="iv-field">
                  <span>
                    {active
                      ? "Live transcript"
                      : "Edit transcript and check speaker labels"}
                  </span>
                  <textarea
                    ref={field}
                    rows="10"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={transcriptLimit}
                    readOnly={active || busy}
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      reset();
                    }}
                    placeholder={
                      active
                        ? "Speech appears after each pause."
                        : "Interviewer: Tell me about a time you disagreed with a teammate.\nCandidate: We disagreed about our release date. I…"
                    }
                  />
                </label>
                <div className="iv-count">
                  {!active && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        setDraft("");
                        reset();
                        setConsent(false);
                      }}
                    >
                      Clear transcript
                    </button>
                  )}
                  <span>
                    {draft.length.toLocaleString()} /{" "}
                    {transcriptLimit.toLocaleString()}
                  </span>
                </div>
                {!active && (
                  <>
                    <small>
                      Use one turn per line. Label your mic “Interviewer:” and
                      the meeting tab “Candidate:”. Correct any mix-ups and
                      remove names, contact information and sensitive details.
                      Leaving clears the text.
                    </small>
                    {draft.length > transcriptLimit && (
                      <p role="alert">Shorten the transcript before review.</p>
                    )}
                    <label className="iv-check">
                      <input
                        type="checkbox"
                        checked={verified}
                        disabled={busy}
                        onChange={(e) => {
                          setVerified(e.target.checked);
                          setScore(null);
                        }}
                      />
                      <span>
                        I checked the transcript and speaker labels, removed
                        identifying details and have permission for AI review.{" "}
                        {demo && "I’m using fictional data."}
                      </span>
                    </label>
                  </>
                )}
              </>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="accent">
            {error}
          </p>
        )}
        {(sample || (allowed && !active && (!call || draft))) && (
          <button
            className="btn primary iv-submit"
            disabled={
              busy ||
              (!sample &&
                (!verified ||
                  draft.trim().length < 20 ||
                  draft.length > transcriptLimit))
            }
            onClick={review}
          >
            <Sparkles size={17} />
            {busy ? "Reviewing…" : "Review interview"}
          </button>
        )}
      </div>
      <div className="iv-output" ref={output} aria-live="polite">
        <Scorecard score={score} />
      </div>
    </div>
  );
}

export default function Interviews({
  c,
  live,
  jobs,
  people,
  guest,
  clearGuest,
}) {
  const callPanel = useRef(null);
  const callButton = useRef(null);
  const mode = new URLSearchParams(c.route.split("?")[1]).get("mode"),
    single = mode === "answer",
    call = mode === "call";
  return (
    <>
      <div className="mt-tabs">
        <a
          href="#company?tab=interviews"
          aria-current={!single && !call ? "page" : undefined}
        >
          <Sparkles size={17} />
          Interview studio
        </a>
        <a
          href="#company?tab=interviews&mode=call"
          aria-current={call ? "page" : undefined}
        >
          <Captions size={18} /> First interview
        </a>
        <a
          href="#company?tab=interviews&mode=answer"
          aria-current={single ? "page" : undefined}
        >
          <FileText size={17} /> Single answer
        </a>
      </div>
      {single ? (
        <InterviewReview live={live} demo={c.info.demo} />
      ) : call ? (
        <>
          {(live || c.info.demo) && (
            <Scheduler
              key={c.route}
              c={c}
              jobs={jobs}
              people={people}
              guest={guest}
              clearGuest={clearGuest}
              onCall={() => {
                if (
                  callButton.current?.getAttribute("aria-pressed") === "false"
                )
                  callButton.current.click();
                callPanel.current?.scrollIntoView({
                  behavior: scrollBehavior(),
                });
              }}
            />
          )}
          <div ref={callPanel}>
            <FirstInterview
              callButton={callButton}
              demo={c.info.demo}
              speech={c.info.speech}
              live={live}
            />
          </div>
        </>
      ) : (
        <Studio key={c.route} c={c} jobs={jobs} live={live} />
      )}
    </>
  );
}
