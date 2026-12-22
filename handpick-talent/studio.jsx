import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  CalendarPlus,
  Check,
  ChevronRight,
  Copy,
  Download,
  FileUp,
  Link2,
  LoaderCircle,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api, site } from "../web-common.jsx";
import { interviewers, questionsFrom, maxQuestions } from "../foloup/plan.js";
import "./studio.css";

const stamp = (ms) =>
  new Date(ms).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
function seed(job) {
  return {
    name: job?.title || "",
    skills: job?.skills || "",
    objective: job?.description || "",
    number: 4,
    hosted: false,
    interviewer: "ava",
    description: "",
    questions: [],
  };
}

function Composer({ jobs, initial, hosted, save, back }) {
  const [jobId, setJobId] = useState(initial?.id || "");
  const [plan, setPlan] = useState(() => seed(initial));
  const [edit, setEdit] = useState(false);
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const change = (patch) => setPlan((p) => ({ ...p, ...patch }));
  const setQuestion = (i, patch) =>
    change({
      questions: plan.questions.map((q, j) =>
        j === i ? { ...q, ...patch } : q,
      ),
    });
  function move(to) {
    warn("");
    setEdit(to);
    window.scrollTo(0, 0);
  }
  async function load(file) {
    if (!file) return;
    try {
      if (file.size > 128000)
        throw Error("Choose a smaller interview JSON file.");
      const input = JSON.parse(await file.text()),
        questions = questionsFrom(input);
      setPlan({
        ...seed(),
        questions,
        name: String(input.name || plan.name || "Imported interview").slice(
          0,
          120,
        ),
        description: String(
          input.description || "Please describe your work with examples.",
        ).slice(0, 500),
        number: questions.length,
        interviewer: Object.hasOwn(interviewers, input.interviewer)
          ? input.interviewer
          : "ava",
      });
      setJobId("");
      move(true);
    } catch (e) {
      warn(
        e instanceof SyntaxError
          ? "Choose a valid FoloUp JSON file."
          : e.message,
      );
    }
  }
  async function submit(e) {
    e.preventDefault();
    wait(true);
    warn("");
    try {
      if (edit) {
        await save({ ...plan, questions: questionsFrom(plan) });
      } else {
        const draft = await api("studio/draft", {
          name: plan.name,
          objective: plan.objective,
          number: plan.number,
          skills: plan.skills,
          hosted: plan.hosted,
        });
        change(draft);
        move(true);
      }
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <form className="st-composer" onSubmit={submit}>
      <div className="st-head">
        <button type="button" onClick={back} className="st-back">
          <ArrowLeft /> All interviews
        </button>
        <span>Step {edit ? 2 : 1} of 2</span>
      </div>
      <div className="st-split">
        <article className="st-paper">
          <h2>{edit ? "Review your questions" : "Create a voice interview"}</h2>
          <p>
            {edit
              ? "Candidates see your introduction and hear one question at a time. Set how many follow-ups the interviewer can ask."
              : "Choose a job or paste a brief. Handpick will draft questions for your team to edit."}
          </p>
          <fieldset disabled={busy}>
            {!edit && jobs.length > 0 && (
              <label>
                Job post
                <select
                  value={jobId}
                  onChange={(e) => {
                    setJobId(e.target.value);
                    setPlan(
                      seed(jobs.find((j) => String(j.id) === e.target.value)),
                    );
                  }}
                >
                  <option value="">Custom role</option>
                  {jobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Interview title
              <input
                required
                maxLength={120}
                value={plan.name}
                onChange={(e) => change({ name: e.target.value })}
                placeholder="e.g. Product Designer"
              />
            </label>
            {!edit ? (
              <>
                <label>
                  Job description or interview objective
                  <textarea
                    rows={4}
                    maxLength={4000}
                    required
                    value={plan.objective}
                    onChange={(e) => change({ objective: e.target.value })}
                    placeholder="What should this person be able to do?"
                  />
                </label>
                <label>
                  Skills to explore
                  <input
                    value={plan.skills}
                    maxLength={500}
                    onChange={(e) => change({ skills: e.target.value })}
                    placeholder="User research, prototyping, Figma"
                  />
                </label>
                <label>
                  Number of questions
                  <select
                    value={plan.number}
                    onChange={(e) => change({ number: Number(e.target.value) })}
                  >
                    {Array.from({ length: maxQuestions }, (_, i) => (
                      <option key={i} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </select>
                </label>
                {hosted && (
                  <>
                    <label>
                      Question generator
                      <select
                        value={plan.hosted ? "hosted" : "local"}
                        onChange={(e) =>
                          change({ hosted: e.target.value === "hosted" })
                        }
                      >
                        <option value="local">Handpick · Local AI</option>
                        <option value="hosted">FoloUp · OpenAI</option>
                      </select>
                    </label>
                    {plan.hosted && (
                      <small>
                        Generating questions will send this title, objective and
                        skills to OpenAI. Leave out private information.
                      </small>
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                <label>
                  Candidate introduction
                  <textarea
                    rows={3}
                    required
                    maxLength={500}
                    value={plan.description}
                    onChange={(e) => change({ description: e.target.value })}
                  />
                </label>
                {plan.questions.map((q, i) => (
                  <div className="st-question" key={i}>
                    <label>
                      Question {i + 1}
                      <textarea
                        value={q.question}
                        onChange={(e) =>
                          setQuestion(i, { question: e.target.value })
                        }
                        rows={2}
                        required
                        minLength={8}
                        maxLength={400}
                      />
                    </label>
                    <div className="st-head">
                      <label>
                        Follow-ups
                        <select
                          value={q.follow_up_count}
                          onChange={(e) =>
                            setQuestion(i, {
                              follow_up_count: Number(e.target.value),
                            })
                          }
                        >
                          {[0, 1, 2, 3].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        disabled={plan.questions.length === 1}
                        aria-label={"Remove question " + (i + 1)}
                        onClick={() =>
                          change({
                            questions: plan.questions.filter((_, j) => i !== j),
                          })
                        }
                      >
                        <Trash2 />
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
                {plan.questions.length < maxQuestions && (
                  <button
                    type="button"
                    className="accent"
                    onClick={() =>
                      change({
                        questions: [
                          ...plan.questions,
                          { question: "", follow_up_count: 1 },
                        ],
                      })
                    }
                  >
                    <Plus size={16} /> Add question
                  </button>
                )}
              </>
            )}
          </fieldset>
          {error && (
            <p className="accent" role="alert">
              {error}
            </p>
          )}
          <div className="st-actions">
            <button className="btn primary" disabled={busy}>
              {busy ? <LoaderCircle /> : edit ? <Link2 /> : <Sparkles />}
              {busy
                ? "Working…"
                : edit
                  ? "Create interview link"
                  : "Generate questions"}
            </button>
            {edit && (
              <button type="button" disabled={busy} onClick={() => move(false)}>
                Edit brief
              </button>
            )}
          </div>
        </article>
        <aside>
          <div className="st-paper">
            <h3>AI interviewer</h3>
            <p>
              Choose how the interview opens. Candidates can listen or read
              along.
            </p>
            {Object.entries(interviewers).map(([value, host]) => (
              <button
                type="button"
                key={value}
                className="st-host"
                aria-pressed={plan.interviewer === value}
                onClick={() => change({ interviewer: value })}
              >
                <span className="st-orb">
                  <AudioLines />
                </span>
                <span>
                  <b>
                    {host.name} · {host.style}
                  </b>
                  <small>“{host.opening}”</small>
                </span>
                {value === plan.interviewer && <Check size={17} />}
              </button>
            ))}
          </div>
          {!edit && (
            <div className="st-paper">
              <h3>Already using FoloUp?</h3>
              <p>
                Bring over a JSON interview plan with questions and follow-up
                limits. Candidate records stay out of the import.
              </p>
              <label className="st-file">
                <FileUp size={17} /> Import FoloUp plan
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => {
                    load(e.target.files[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          )}
        </aside>
      </div>
    </form>
  );
}

function Review({ item, row, run, busy, refresh }) {
  const [report, setReport] = useState(null);
  const [failure, warn] = useState("");
  const [confirm, setConfirm] = useState(false);
  const path = "studio/" + item.id + "/response/" + row.id;
  useEffect(() => {
    api(path)
      .then((d) => setReport(d.report))
      .catch((e) => warn(e.message));
  }, [path]);
  return (
    <article className="st-paper">
      <div className="st-head">
        <div>
          <h3>{row.name}</h3>
          <small>
            {row.email} · {stamp(row.created)}
          </small>
        </div>
        <b className="st-mark">
          {row.covered}/{item.questions.length * 3}
        </b>
      </div>
      <p>
        Each answer has three evidence checks. Look for a relevant passage, a
        personal action and an outcome. Verify the suggestions against the full
        transcript.
      </p>
      {failure && <p role="alert">{failure}</p>}
      {report?.map((q, i) => (
        <details className="st-answer" key={i} open={i === 0}>
          <summary>
            {i + 1}. {q.turns[0].question} <b>{q.covered}/3</b>
          </summary>
          {q.turns.map((t, j) => (
            <div key={j}>
              {j > 0 && <b>{t.question}</b>}
              <p>{t.answer}</p>
            </div>
          ))}
          <dl>
            {[
              ["Relevant passage", q.quote],
              ["Individual action", q.action],
              ["Result", q.result],
            ].map(([label, text]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{text || "Check with the candidate"}</dd>
              </div>
            ))}
          </dl>
          {q.followUp && (
            <div className="iv-probe">
              <b>Suggested next question</b>
              <p>{q.followUp}</p>
            </div>
          )}
        </details>
      ))}
      <div className="st-actions">
        <a href={"#company?tab=interviews&mode=call&response=" + row.id}>
          <CalendarPlus /> Schedule interview
        </a>
        {!row.reviewed && (
          <button
            className="btn"
            disabled={busy || !report}
            onClick={() =>
              run(async () => {
                await api(path, {});
                await refresh(row.id);
              })
            }
          >
            <Check />
            Mark reviewed
          </button>
        )}
        {confirm ? (
          <>
            <button
              disabled={busy}
              className="accent"
              onClick={() =>
                run(async () => {
                  await api(path, { remove: true });
                  await refresh();
                })
              }
            >
              Permanently delete response
            </button>
            <button onClick={() => setConfirm(false)}>Cancel</button>
          </>
        ) : (
          <button onClick={() => setConfirm(true)}>Delete response</button>
        )}
      </div>
    </article>
  );
}

function Details({ data, go, back, run, busy }) {
  const { interview: item, responses, selected } = data;
  const row = responses.find((r) => r.id === selected);
  const [copy, setCopy] = useState("");
  const [remove, ask] = useState(false);
  const url =
    new URL(site.talent, location.origin) + "#interview?key=" + item.id;
  const exported = JSON.stringify(
    {
      name: item.name,
      description: item.description,
      interviewer: item.interviewer,
      questions: item.questions,
    },
    null,
    2,
  );
  const refresh = (id) => go(item.id, id);
  return (
    <>
      <div className="st-head">
        <button className="st-back" onClick={back}>
          <ArrowLeft />
          All interviews
        </button>
        <button disabled={busy} onClick={() => run(() => refresh(selected))}>
          <RefreshCw /> Refresh responses
        </button>
      </div>
      <div className="st-paper">
        <div className="st-head">
          <h2>{item.name}</h2>
          <span className="st-status">{item.active ? "Active" : "Paused"}</span>
        </div>
        <p>
          {interviewers[item.interviewer].name} · {item.questions.length}{" "}
          questions · Expires {stamp(item.expires)}
        </p>
        {!!item.active && (
          <>
            <div className="st-share">
              <input
                aria-label="Candidate interview link"
                value={url}
                readOnly
                onFocus={(e) => e.target.select()}
              />
              <button
                className="btn primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(url);
                    setCopy("Link copied");
                  } catch {
                    setCopy("Select the link and copy it manually.");
                  }
                }}
              >
                <Copy /> Copy link
              </button>
            </div>
            {copy && <small role="status">{copy}</small>}
            {["localhost", "127.0.0.1"].includes(location.hostname) && (
              <small>
                This local link works on this computer. Deploy Handpick on HTTPS
                before sharing with remote candidates.
              </small>
            )}
          </>
        )}
        <div className="st-actions">
          {!!item.active && (
            <a target="_blank" rel="noopener noreferrer" href={url}>
              Open candidate page <ArrowUpRight />
            </a>
          )}
          <a
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(exported)
            }
            download="foloup-interview.json"
          >
            <Download />
            Export plan
          </a>
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("studio/" + item.id, { active: !item.active });
                await refresh(selected);
              })
            }
          >
            {item.active ? <Pause /> : <Play />}
            {item.active ? "Pause link" : "Reopen link"}
          </button>
          {remove ? (
            <>
              <button
                className="accent"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api("studio/" + item.id, { remove: true });
                    await back();
                  })
                }
              >
                Delete link and all answers
              </button>
              <button onClick={() => ask(false)}>Cancel</button>
            </>
          ) : (
            <button onClick={() => ask(true)}>
              <Trash2 />
              Delete interview
            </button>
          )}
        </div>
      </div>
      <div className="st-split st-reports">
        <aside className="st-paper">
          <h3>Responses ({responses.length})</h3>
          {!responses.length && (
            <p>
              Completed interviews appear here. Refresh after someone submits.
            </p>
          )}
          {responses.map((r) => (
            <button
              key={r.id}
              className="st-row"
              aria-pressed={selected === r.id}
              onClick={() => go(item.id, r.id, data)}
            >
              <span>
                <b>{r.name}</b>
                <small>
                  {r.reviewed ? "Reviewed" : "New"} · {stamp(r.created)}
                </small>
              </span>
              <ChevronRight />
            </button>
          ))}
        </aside>
        {row ? (
          <Review
            key={row.id}
            item={item}
            row={row}
            run={run}
            busy={busy}
            refresh={refresh}
          />
        ) : (
          <div className="st-paper">
            <h3>Interview plan</h3>
            <p>{item.description}</p>
            {item.questions.map((q, i) => (
              <div key={i} className="st-line">
                <b>
                  {i + 1}. {q.question}
                </b>
                <small>Follow-up limit · {q.follow_up_count}</small>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export default function Studio({ c, jobs, live }) {
  const active = jobs.filter((j) => j.active);
  const initial = active.find(
    (j) =>
      String(j.id) === new URLSearchParams(c.route.split("?")[1]).get("job"),
  );
  const [list, setList] = useState(null),
    [page, setPage] = useState(initial ? "new" : "list"),
    [detail, show] = useState(null),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const allowed = live || c.info.demo;
  async function run(fn) {
    if (busy) return;
    warn("");
    wait(true);
    try {
      await fn();
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  async function reload() {
    setList(await api("studio"));
    setPage("list");
    show(null);
  }
  useEffect(() => {
    if (allowed) run(async () => setList(await api("studio")));
  }, [allowed]);
  async function go(id, ref, existing) {
    const data = existing || (await api("studio/" + id));
    show({ ...data, selected: ref || data.responses[0]?.id });
    setPage("detail");
    if (!existing) window.scrollTo(0, 0);
  }
  return (
    <section className="st-shell">
      {error && (
        <p className="accent" role="alert">
          {error} <button onClick={() => run(reload)}>Reload</button>
        </p>
      )}
      {page === "list" && (
        <>
          <div className="st-banner">
            <div>
              <span className="st-kicker">
                <AudioLines size={17} /> AI voice interviews
              </span>
              <h2>Interview on their own time.</h2>
              <p>
                Turn a job brief into questions, send one link and review each
                candidate’s answers and follow-ups here.
              </p>
              {allowed ? (
                <button
                  className="btn primary"
                  disabled={!list}
                  onClick={() => setPage("new")}
                >
                  <Plus />
                  Create interview
                </button>
              ) : (
                <a
                  className="btn primary"
                  href={c.u ? site.jobs + "#talent" : "#signin"}
                >
                  Start hiring <ArrowRight />
                </a>
              )}
            </div>
            <div className="st-wave" aria-hidden="true">
              {Array.from({ length: 37 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    height:
                      12 +
                      Math.sin((Math.PI * i) / 36) *
                        (28 + 70 * Math.abs(Math.sin(i * 1.9))) +
                      "%",
                  }}
                />
              ))}
              <span>
                <AudioLines />
              </span>
            </div>
          </div>
          {allowed && list && (
            <article className="st-paper">
              <div className="st-head">
                <h3>Your interviews</h3>
                <button disabled={busy} onClick={() => run(reload)}>
                  <RefreshCw /> Refresh
                </button>
              </div>
              <div className="st-metrics">
                {[
                  [
                    "Active links",
                    list.interviews.filter((j) => j.active).length,
                  ],
                  [
                    "Responses",
                    list.interviews.reduce((s, j) => s + j.responses, 0),
                  ],
                  [
                    "To review",
                    list.interviews.reduce((s, j) => s + j.unread, 0),
                  ],
                ].map(([label, n]) => (
                  <div key={label}>
                    <b>{n}</b>
                    {label}
                  </div>
                ))}
              </div>
              {list.interviews.map((item) => (
                <button
                  key={item.id}
                  disabled={busy}
                  className="st-row"
                  onClick={() => run(() => go(item.id))}
                >
                  <span>
                    <b>{item.name}</b>
                    <small>
                      {item.questions.length} questions ·{" "}
                      {item.active ? "Active" : "Paused"} ·{" "}
                      {stamp(item.created)}
                    </small>
                  </span>
                  <span>
                    {item.responses}{" "}
                    {item.responses === 1 ? "response" : "responses"}
                  </span>
                  <ChevronRight />
                </button>
              ))}
              {!list.interviews.length && (
                <p>
                  Start with a job post, paste a role description or import an
                  existing FoloUp plan.
                </p>
              )}
              {c.info.demo && (
                <small>
                  Local demo · Use fictional details. Interview links and
                  submitted responses expire after 24 hours.
                </small>
              )}
            </article>
          )}
        </>
      )}
      {page === "new" && list && (
        <Composer
          jobs={active}
          initial={initial}
          hosted={list.hosted}
          back={() => setPage("list")}
          save={async (plan) => {
            const { id } = await api("studio", {
              name: plan.name,
              description: plan.description,
              questions: plan.questions,
              interviewer: plan.interviewer,
            });
            await go(id);
          }}
        />
      )}
      {page === "detail" && detail && (
        <Details
          key={detail.interview.id}
          data={detail}
          run={run}
          busy={busy}
          go={go}
          back={reload}
        />
      )}
    </section>
  );
}
