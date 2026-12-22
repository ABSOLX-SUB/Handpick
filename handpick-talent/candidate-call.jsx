import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  AudioLines,
  Check,
  CircleStop,
  LockKeyhole,
  Mic,
  Pencil,
  Volume2,
  VolumeX,
} from "lucide-react";
import { api, PlatformCredit, site, TalentBrand } from "../web-common.jsx";
import { interviewers } from "../foloup/plan.js";
import { meetingSession } from "./meeting-session.js";
import "./studio.css";

const localVoices = () =>
  window.speechSynthesis
    ?.getVoices()
    .filter((v) => v.localService && v.lang.toLowerCase().startsWith("en")) ||
  [];

function Form({ data }) {
  const { interview: item, speech, demo } = data;
  const interviewer = interviewers[item.interviewer];
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [agreed, agree] = useState(false);
  const [mode, setMode] = useState("welcome"),
    [at, index] = useState(0),
    [prompt, ask] = useState(item.questions[0].question);
  const [answers, save] = useState(() => item.questions.map(() => [])),
    [text, type] = useState("");
  const [voices, setVoices] = useState(localVoices),
    [muted, mute] = useState(false),
    [record, setRecord] = useState("idle");
  const [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [revising, revise] = useState(false);
  const mic = useRef(null);
  const path = "voice/" + item.id + "/";
  const audio =
    speech &&
    !!navigator.mediaDevices?.getUserMedia &&
    !!window.AudioWorkletNode;
  const listening = record !== "idle";
  const stopVoice = () => window.speechSynthesis?.cancel();
  useEffect(() => {
    const voicesChanged = () => setVoices(localVoices());
    const leave = () => {
      mic.current?.dispose();
      stopVoice();
      setRecord("idle");
    };
    window.speechSynthesis?.addEventListener("voiceschanged", voicesChanged);
    window.addEventListener("pagehide", leave);
    return () => {
      leave();
      window.removeEventListener("pagehide", leave);
      window.speechSynthesis?.removeEventListener(
        "voiceschanged",
        voicesChanged,
      );
    };
  }, []);
  function read(message) {
    if (muted || !voices.length) return;
    stopVoice();
    const voice = new SpeechSynthesisUtterance(message);
    voice.voice =
      voices[item.interviewer === "ellis" && voices.length > 1 ? 1 : 0];
    voice.rate = interviewer.rate;
    window.speechSynthesis.speak(voice);
  }
  function dictate() {
    stopVoice();
    warn("");
    const prefix = text.trim();
    const session = meetingSession({
      interviewId: item.id,
      report: warn,
      state: setRecord,
      transcript: (s) => type((prefix ? prefix + " " : "") + s),
    });
    mic.current = session;
    setRecord("connecting");
    session.start();
  }
  function cancel() {
    stopVoice();
    mic.current?.dispose();
    setRecord("idle");
    setName("");
    setEmail("");
    agree(false);
    type("");
    save(item.questions.map(() => []));
    setMode("cancelled");
  }
  function nextQuestion(i) {
    index(i);
    ask(item.questions[i].question);
    read(item.questions[i].question);
  }
  async function answer() {
    warn("");
    wait(true);
    stopVoice();
    try {
      const updated = answers.map((turns, i) =>
        i === at
          ? [...turns, { question: prompt, answer: text.trim() }]
          : turns,
      );
      const { next } = await api(path + "turn", {
        consent: agreed,
        index: at,
        answers: updated[at].map((t) => t.answer),
      });
      save(updated);
      type("");
      if (next) {
        ask(next);
        read(next);
      } else if (!revising && at + 1 < item.questions.length)
        nextQuestion(at + 1);
      else {
        revise(false);
        setMode("review");
        window.scrollTo(0, 0);
      }
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  async function submit() {
    wait(true);
    warn("");
    try {
      await api(path + "submit", {
        consent: agreed,
        name,
        email,
        answers: answers.map((group) => group.map((t) => t.answer)),
      });
      save([]);
      setEmail("");
      setName("");
      setMode("done");
      window.scrollTo(0, 0);
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  const disabled = busy || listening;
  const expires = new Date(item.expires).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (
    <>
      <div className="st-call-label">
        {item.company} · {item.name}
      </div>
      <article className="st-paper">
        {mode === "welcome" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setMode("answer");
              read(
                "Hello, I’m " +
                  interviewer.name +
                  ". " +
                  interviewer.opening +
                  " " +
                  prompt,
              );
              window.scrollTo(0, 0);
            }}
          >
            <span className="st-orb">
              <AudioLines />
            </span>
            <h1>Meet {interviewer.name}, your AI interviewer.</h1>
            <p>{item.description}</p>
            <div className="st-tags">
              <span>{item.questions.length} questions</span>
              <span>English</span>
              <span>{audio ? "Speak or type" : "Type your answers"}</span>
            </div>
            <label>
              Your name
              <input
                required
                maxLength={100}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Contact email
              <input
                required
                type="email"
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <p>
              Handpick processes each answer on its server to suggest follow-up
              questions. Microphone use is optional. Audio is transcribed
              without saving a recording.
            </p>
            <p>
              If you submit, {item.company} can review your contact details,
              answers and AI evidence checks until {expires}. You can leave
              before submitting.{" "}
              <a
                href={site.jobs + "#privacy"}
                target="_blank"
                rel="noopener"
                className="accent"
              >
                Privacy policy
              </a>
            </p>
            <label className="iv-check">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => agree(e.target.checked)}
              />
              <span>
                I agree to AI-assisted interviewing, transcription if I use the
                microphone and sharing my submitted answers with {item.company}.{" "}
                {demo && "This is a demo. I’m using fictional details."}
              </span>
            </label>
            <button className="btn primary" disabled={!agreed || !name.trim()}>
              Start interview <ArrowRight />
            </button>
          </form>
        )}
        {mode === "answer" && (
          <>
            <div className="st-head">
              <b>{interviewer.name} · AI interviewer</b>
              <span>
                Question {at + 1} of {item.questions.length}
              </span>
            </div>
            <progress
              aria-label="Interview progress"
              value={at + 1}
              max={item.questions.length}
            />
            <div className="st-speaker">
              <span className="st-orb">
                <AudioLines />
              </span>
              <div>
                <small>
                  {answers[at].length
                    ? "Follow-up " + answers[at].length
                    : interviewer.opening}
                </small>
                <h2 aria-live="polite">{prompt}</h2>
              </div>
            </div>
            {voices.length > 0 ? (
              <div className="st-actions">
                <button
                  disabled={disabled || muted}
                  onClick={() => read(prompt)}
                >
                  <Volume2 />
                  Repeat question
                </button>
                <button
                  disabled={disabled}
                  onClick={() => {
                    stopVoice();
                    mute(!muted);
                  }}
                >
                  {muted ? <Volume2 /> : <VolumeX />}
                  {muted ? "Enable voice" : "Mute voice"}
                </button>
              </div>
            ) : (
              <small>
                Local voice playback isn’t available in this browser. Read the
                question above.
              </small>
            )}
            <label>
              Your answer
              <textarea
                rows={6}
                autoComplete="off"
                readOnly={disabled}
                maxLength={1600}
                value={text}
                onChange={(e) => type(e.target.value)}
                placeholder="Use a specific example. What did you do and what changed?"
              />
            </label>
            <div className="st-head">
              {audio ? (
                listening ? (
                  <button
                    onClick={() => mic.current?.stop()}
                    disabled={record === "finishing"}
                    className="accent"
                  >
                    <CircleStop />
                    {record === "connecting"
                      ? "Cancel"
                      : record === "finishing"
                        ? "Transcribing…"
                        : "Stop microphone"}
                  </button>
                ) : (
                  <button disabled={busy} onClick={dictate}>
                    <Mic />
                    Speak answer
                  </button>
                )
              ) : (
                <small>Text input</small>
              )}
              <small>{text.length}/1,600</small>
            </div>
            <small role="status">
              {record === "listening"
                ? "Listening for up to two minutes. Stop the microphone before continuing."
                : text.length > 1600
                  ? "Shorten your answer before continuing."
                  : "Check your wording before continuing. Leave out sensitive details."}
            </small>
            <div className="st-actions">
              <button
                className="btn primary"
                disabled={disabled || !text.trim() || text.length > 1600}
                onClick={answer}
              >
                {busy ? "Checking answer…" : "Continue"}
                <ArrowRight />
              </button>
              <button disabled={busy} onClick={cancel}>
                End without submitting
              </button>
            </div>
          </>
        )}
        {mode === "review" && (
          <>
            <h1>Review your answers</h1>
            <p>
              Check each response before submitting it to {item.company}.
              Revising a question restarts its follow-ups.
            </p>
            {answers.map((group, i) => (
              <div className="st-line" key={i}>
                {group.map((t, j) => (
                  <div key={j}>
                    <b>{t.question}</b>
                    <p>{t.answer}</p>
                  </div>
                ))}
                <button
                  disabled={busy}
                  onClick={() => {
                    warn("");
                    revise(true);
                    type(group[0].answer);
                    save(answers.map((g, n) => (n === i ? [] : g)));
                    nextQuestion(i);
                    setMode("answer");
                    window.scrollTo(0, 0);
                  }}
                >
                  <Pencil size={14} />
                  Revise question {i + 1}
                </button>
              </div>
            ))}
            <label>
              Your name
              <input
                disabled={busy}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Contact email
              <input
                disabled={busy}
                type="email"
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <div className="st-actions">
              <button disabled={busy} className="btn primary" onClick={submit}>
                {busy ? "Submitting…" : "Submit interview"}
                <Check />
              </button>
              <button disabled={busy} onClick={cancel}>
                End without submitting
              </button>
            </div>
          </>
        )}
        {mode === "done" && (
          <>
            <span className="st-orb">
              <Check />
            </span>
            <h1>Interview submitted</h1>
            <p>
              Thank you. The hiring team at {item.company} can now review your
              answers. You can close this page.
            </p>
          </>
        )}
        {mode === "cancelled" && (
          <>
            <h1>Interview ended</h1>
            <p>
              You left without submitting. The hiring team has no answers from
              this session.
            </p>
          </>
        )}
        {error && (
          <p role="alert" className="accent">
            {error}
          </p>
        )}
      </article>
      <small>
        <LockKeyhole size={14} /> Handpick processes responses locally on its
        server.
      </small>
    </>
  );
}

export default function CandidateCall({ invite }) {
  const [data, show] = useState(null),
    [error, warn] = useState("");
  useEffect(() => {
    api("voice/" + encodeURIComponent(invite))
      .then(show)
      .catch((e) => warn(e.message));
  }, [invite]);
  return (
    <main className="st-call">
      <div className="st-shell">
        <TalentBrand />
        {data ? (
          <Form data={data} />
        ) : error ? (
          <div className="st-paper">
            <h1>Interview unavailable</h1>
            <p role="alert">{error}</p>
          </div>
        ) : (
          <p role="status">Opening interview…</p>
        )}
        <PlatformCredit />
      </div>
    </main>
  );
}
