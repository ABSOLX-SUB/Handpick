import React, { useEffect, useState, useRef } from "react";
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  Copy,
  Globe,
  Link2,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Unlink,
} from "lucide-react";
import { api } from "../web-common.jsx";
import { jobURL } from "../job-links.jsx";
import { wallTime, resolveTime } from "../interview-time.js";
import { linkedInDraft, linkedInText } from "../linkedin-text.js";
import "./linkedin.css";

export function LinkedInIcon({ size = 19 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        d="M2 0h20a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2ZM3.7 9v11.3H7V9zm1.65-5.6a1.96 1.96 0 1 0 0 3.92 1.96 1.96 0 1 0 0-3.92ZM9.5 9v11.3h3.4v-5.6c0-1.5.4-2.9 2.2-2.9s1.9 1.6 1.9 3v5.5h3.4v-6.2c0-3.1-.7-5.4-4.2-5.4-1.7 0-2.9.95-3.4 1.9V9Z"
        fillRule="evenodd"
      />
    </svg>
  );
}

const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const zones = [
  ...new Set([
    localZone,
    "Asia/Colombo",
    "Asia/Dubai",
    "Asia/Kolkata",
    "UTC",
    ...(Intl.supportedValuesOf?.("timeZone") || []),
  ]),
];
const refOf = (j) => j.shareKey || String(j.id);
const statusNames = {
  draft: "Draft",
  scheduled: "Scheduled",
  sending: "Publishing",
  published: "Published",
  failed: "Failed",
  unknown: "Check LinkedIn",
};
const feedback = {
  error: "LinkedIn didn’t connect. Please try again.",
  different:
    "Disconnect the previous account before switching LinkedIn profiles.",
  connected: "LinkedIn connected.",
};
function read(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key));
  } catch {
    return null;
  }
}
function dateLabel(post) {
  return new Date(post.due).toLocaleString("en-GB", {
    timeZone: post.zone,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export default function LinkedInPosts({
  c,
  jobs,
  selected,
  demo,
  connection,
  onCreate,
  onSave,
  fresh = false,
  onDone,
}) {
  const previewKey = "hp-linkedin-" + (c.u?.pro ? c.u.id : "preview");
  const restoreKey = "linkedin-return-" + c.u?.id;
  const [restore] = useState(() => connection && read(restoreKey));
  const [picked, pick] = useState(restore?.job || selected);
  const job = jobs.find((j) => String(j.id) === picked) || jobs[0];
  const ref = job && refOf(job);
  const [data, set] = useState(() =>
    demo ? read(previewKey) || { ready: true, targets: [], posts: [] } : null,
  );
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [message, notify] = useState(
    Object.hasOwn(feedback, connection) ? feedback[connection] : "",
  );
  const [author, choose] = useState("");
  const [edits, edit] = useState(restore?.edits || {});
  const [scheduled, schedule] = useState(restore?.scheduled || false);
  const [zone, setZone] = useState(restore?.zone || localZone);
  const [when, setTime] = useState(
    restore?.when || wallTime(Date.now() + 3600000, localZone),
  );
  const generation = useRef(0);
  const targets = data?.targets || [];
  const target = targets.find((t) => t.urn === author) || targets[0];
  const records = (data?.posts || []).filter((p) =>
    jobs.some((j) => refOf(j) === p.ref),
  );
  const hasQueued = records.some(
    (p) => p.state === "scheduled" || p.state === "sending",
  );
  const post = records.find((p) => p.ref === ref);
  const locked = post && post.state !== "failed";
  const draft = job
    ? (edits[ref] ?? post?.body ?? job.linkedinDraft ?? linkedInDraft(job))
    : "";
  const activity = [
    ...records,
    ...jobs
      .filter(
        (j) => j.linkedinDraft && !records.some((row) => row.ref === refOf(j)),
      )
      .map((j) => ({ ref: refOf(j), id: "draft-" + j.id, state: "draft" })),
  ];
  const link = job ? (demo ? jobURL(job) : data?.jobsOrigin + "/j/" + ref) : "";
  const text = linkedInText(locked ? post.body : draft, link);
  const length = text.length;
  const [date, time] = when.split("T");
  const due = scheduled ? resolveTime(date, time, zone) : null;
  const visibleTarget = locked
    ? post.authorName
    : target?.name || c.u?.recruiter?.name || "Your LinkedIn profile";

  async function refresh() {
    const ticket = ++generation.current;
    try {
      const next = await api("linkedin");
      if (ticket === generation.current) {
        set(next);
        fail("");
      }
    } catch (e) {
      if (ticket === generation.current) fail(e.message);
    }
  }
  useEffect(() => {
    if (connection) {
      sessionStorage.removeItem(restoreKey);
      history.replaceState(null, "", "#company?tab=linkedin");
    }
    if (!demo) refresh();
    return () => {
      generation.current++;
    };
  }, []);
  useEffect(() => {
    if (demo)
      sessionStorage.setItem(
        previewKey,
        JSON.stringify({ ...data, posts: records }),
      );
  }, [data, demo, previewKey]);
  useEffect(() => {
    if (!hasQueued || busy) return;
    if (!demo) {
      const timer = setInterval(refresh, 15000);
      return () => clearInterval(timer);
    }
    const id = setInterval(
      () =>
        set((prev) => {
          if (
            !prev.posts.some(
              (p) => p.state === "scheduled" && p.due <= Date.now(),
            )
          )
            return prev;
          return {
            ...prev,
            posts: prev.posts.map((p) =>
              p.state === "scheduled" && p.due <= Date.now()
                ? { ...p, state: "published" }
                : p,
            ),
          };
        }),
      1000,
    );
    return () => clearInterval(id);
  }, [demo, hasQueued, busy]);

  async function act(fn) {
    if (busy) return;
    fail("");
    notify("");
    wait(true);
    generation.current++;
    try {
      await fn();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  function connect() {
    act(async () => {
      if (demo) {
        set({
          ...data,
          targets: [
            { urn: "preview-profile", name: "Alex Morgan" },
            { urn: "preview-page", name: job?.company || "Example agency" },
          ],
        });
        notify("Demo account connected. Nothing will be sent to LinkedIn.");
        return;
      }
      const result = await api("linkedin/connect", {});
      sessionStorage.setItem(
        restoreKey,
        JSON.stringify({ job: String(job?.id), edits, zone, when, scheduled }),
      );
      location.assign(result.url);
    });
  }
  function disconnect() {
    if (
      !window.confirm(
        "Disconnect LinkedIn and cancel all queued posts? Posts already sent will stay on LinkedIn.",
      )
    )
      return;
    act(async () => {
      set(
        demo
          ? {
              ...data,
              targets: [],
              posts: records.filter((p) => p.state !== "scheduled"),
            }
          : await api("linkedin/disconnect", {}),
      );
      choose("");
      notify("LinkedIn disconnected.");
    });
  }
  function cancel(row) {
    act(async () => {
      const updated = demo
        ? { ...data, posts: records.filter((p) => p.id !== row.id) }
        : await api("linkedin/cancel", { id: row.id });
      set(updated);
      edit((prev) => ({ ...prev, [row.ref]: row.body }));
      pick(String(jobs.find((j) => refOf(j) === row.ref).id));
      choose(row.author);
      schedule(true);
      setZone(row.zone);
      setTime(wallTime(row.due, row.zone));
      notify(
        "Schedule cancelled. You can edit the draft and choose another time.",
      );
    });
  }
  async function publish() {
    if (scheduled && (!due || due <= Date.now()))
      throw Error("Choose a future time that occurs once in this time zone.");
    if (scheduled && job.created && due >= job.created + 30 * 86400000)
      throw Error("Choose a time before this job expires.");
    if (!demo && scheduled && due >= data.expires)
      throw Error(
        "Reconnect LinkedIn to schedule beyond the current connection expiry.",
      );
    const row = {
      ref,
      author: target.urn,
      body: draft.trim(),
      schedule: scheduled ? { date, time, zone } : null,
    };
    let next;
    if (demo) {
      next = {
        ...data,
        posts: [
          {
            ...row,
            id: Date.now(),
            authorName: target.name,
            state: scheduled ? "scheduled" : "published",
            due: due || Date.now(),
            zone,
          },
          ...records.filter((p) => p.ref !== ref),
        ],
      };
    } else next = await api("linkedin/post", row);
    set(next);
    const result = next.posts.find((p) => p.ref === ref);
    if (result?.state === "scheduled")
      notify(
        (demo ? "Demo post" : "Post") +
          " scheduled for " +
          dateLabel(result) +
          ".",
      );
    if (result?.state === "published")
      notify(
        demo
          ? "Demo complete. No public post was sent."
          : "Published on LinkedIn.",
      );
  }
  function chooseJob(id) {
    pick(String(id));
    fail("");
    notify("");
  }
  if (!data)
    return (
      <section className="dashpanel">
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button className="btn outline" onClick={refresh}>
              Try again
            </button>
          </>
        ) : (
          <p>Loading LinkedIn…</p>
        )}
      </section>
    );
  const connectLabel = demo
    ? "Connect demo account"
    : data.expires
      ? "Reconnect LinkedIn"
      : "Connect LinkedIn";
  return (
    <div className={fresh ? "li-work li-fresh" : "li-work"}>
      {fresh && (
        <div className="li-line">
          <h2>{locked ? "LinkedIn post" : "Your LinkedIn draft is ready"}</h2>
          <button
            type="button"
            className="li-minor"
            onClick={onDone}
            disabled={busy}
          >
            Back to job posts
          </button>
        </div>
      )}
      <section className="li-account">
        <LinkedInIcon size={34} />
        <div>
          <h2>{target ? targets[0].name : "Connect LinkedIn"}</h2>
          <p>
            {demo
              ? "Demo only. No public posts or account changes."
              : !data.ready
                ? "Publishing needs LinkedIn app credentials. You can still prepare a draft."
                : target
                  ? "Connected until " +
                    new Date(data.expires).toLocaleDateString("en-GB")
                  : "Share vacancies from your profile or an authorised company Page."}
          </p>
        </div>
        {(!!target || !!data.expires) && (
          <button
            type="button"
            onClick={disconnect}
            disabled={busy}
            className="li-minor"
          >
            <Unlink size={15} />
            Disconnect
          </button>
        )}
        {(!target || !demo) && (
          <button
            type="button"
            onClick={connect}
            className={target ? "li-minor" : "li-primary"}
            disabled={busy || !data.ready}
          >
            {target ? "Renew access" : connectLabel}
            <ArrowUpRight size={16} />
          </button>
        )}
      </section>
      {message && (
        <p role="status" className="li-feedback">
          {message}
        </p>
      )}
      {!job ? (
        <section className="dashpanel">
          <h2>Start with an active job</h2>
          <p>Publish a vacancy and Handpick will draft your LinkedIn post.</p>
          <button className="btn" onClick={onCreate}>
            Post a job
          </button>
        </section>
      ) : (
        <div className="li-layout">
          <form
            className="li-editor"
            onSubmit={(e) => {
              e.preventDefault();
              if (target && !locked && !busy) act(publish);
            }}
          >
            <h2>{fresh ? job.title : "Share a vacancy"}</h2>
            {!fresh && (
              <label>
                Job post
                <select
                  value={job.id}
                  onChange={(e) => chooseJob(e.target.value)}
                  disabled={busy}
                >
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} · {j.location}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {target && !locked && (
              <label>
                Publish as
                <select
                  value={target.urn}
                  disabled={busy}
                  onChange={(e) => choose(e.target.value)}
                >
                  {targets.map((t, i) => (
                    <option key={t.urn} value={t.urn}>
                      {t.name} · {i ? "Company Page" : "Personal profile"}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div>
              <div className="li-line">
                <label htmlFor="li-text">Post text</label>
                {!locked && (
                  <button
                    type="button"
                    className="li-minor"
                    disabled={busy}
                    onClick={() =>
                      edit({ ...edits, [ref]: linkedInDraft(job) })
                    }
                  >
                    <Sparkles size={14} />
                    Restore draft
                  </button>
                )}
              </div>
              <textarea
                id="li-text"
                rows={9}
                value={locked ? post.body : draft}
                required
                disabled={busy}
                readOnly={!!locked}
                onChange={(e) => edit({ ...edits, [ref]: e.target.value })}
              />
              <div className="li-line">
                {!locked && !post && (
                  <button
                    type="button"
                    className="li-minor"
                    disabled={
                      busy ||
                      !draft.trim() ||
                      length > 3000 ||
                      draft === job.linkedinDraft
                    }
                    onClick={() =>
                      act(async () => {
                        await onSave(job, draft.trim());
                        edit((previous) => ({
                          ...previous,
                          [ref]: draft.trim(),
                        }));
                        notify(
                          "Draft saved. You can find it in LinkedIn posts.",
                        );
                      })
                    }
                  >
                    <Save size={15} /> Save draft
                  </button>
                )}
                <small>Application link added automatically</small>
                <small className={length > 3000 ? "li-error" : ""}>
                  {length} / 3000
                </small>
              </div>
            </div>
            {locked ? (
              <div className="li-lock">
                <b>
                  {demo ? "Demo · " : ""}
                  {statusNames[post.state]}
                  {post.state === "scheduled" ? " for " + dateLabel(post) : ""}
                </b>
                {post.state === "scheduled" && (
                  <button
                    type="button"
                    className="li-minor"
                    onClick={() => cancel(post)}
                    disabled={busy}
                  >
                    Cancel schedule
                  </button>
                )}
                {post.remote && (
                  <a href={post.remote} target="_blank" rel="noreferrer">
                    View on LinkedIn ↗
                  </a>
                )}
                {post.detail && <p>{post.detail}</p>}
              </div>
            ) : (
              <>
                {post?.detail && <p className="li-error">{post.detail}</p>}
                <div
                  className="li-choice"
                  role="group"
                  aria-label="Publishing time"
                >
                  <button
                    disabled={busy}
                    type="button"
                    aria-pressed={!scheduled}
                    onClick={() => schedule(false)}
                  >
                    <Send size={16} />
                    Post now
                  </button>
                  <button
                    disabled={busy}
                    type="button"
                    aria-pressed={scheduled}
                    onClick={() => schedule(true)}
                  >
                    <CalendarClock size={16} />
                    Schedule
                  </button>
                </div>
                {scheduled && (
                  <div className="li-time">
                    <label>
                      Date and time
                      <input
                        type="datetime-local"
                        required
                        min={wallTime(Date.now(), zone)}
                        value={when}
                        onChange={(e) => setTime(e.target.value)}
                        disabled={busy}
                      />
                    </label>
                    <label>
                      Time zone
                      <select
                        value={zone}
                        onChange={(e) => setZone(e.target.value)}
                        disabled={busy}
                      >
                        {zones.map((z) => (
                          <option key={z}>{z}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
                {target ? (
                  <button
                    className="li-primary"
                    type="submit"
                    disabled={busy || !draft.trim() || length > 3000}
                  >
                    {busy
                      ? "Please wait…"
                      : scheduled
                        ? demo
                          ? "Schedule demo post"
                          : "Schedule LinkedIn post"
                        : demo
                          ? "Simulate publishing"
                          : "Publish on LinkedIn"}{" "}
                    <ArrowUpRight size={17} />
                  </button>
                ) : (
                  <p className="li-note">
                    Connect an account above to publish or schedule this draft.
                  </p>
                )}
              </>
            )}
            {error && (
              <p role="alert" className="li-error">
                {error}
              </p>
            )}
          </form>
          <aside>
            <section className="li-preview">
              <div className="li-line">
                <h2>Post preview</h2>
                <LinkedInIcon size={22} />
              </div>
              <div className="li-author">
                <i>{visibleTarget.charAt(0)}</i>
                <div>
                  <b>{visibleTarget}</b>
                  <small>
                    <Globe size={13} />
                    Public · {demo ? "Demo" : "LinkedIn feed"}
                  </small>
                </div>
              </div>
              <div className="li-copy">{locked ? post.body : draft}</div>
              <a href={link} target="_blank" rel="noreferrer">
                <Link2 size={16} />
                <span>{demo ? "Preview application link" : link}</span>
              </a>
              <button
                type="button"
                className="li-minor li-copy-button"
                disabled={busy || !draft.trim()}
                onClick={() =>
                  act(async () => {
                    await navigator.clipboard.writeText(text);
                    notify("Copied the post and application link.");
                  })
                }
              >
                <Copy size={15} /> Copy post with link
              </button>
            </section>
            {!fresh && (
              <section className="li-queue">
                <div className="li-line">
                  <h2>Post activity</h2>
                  {!demo && (
                    <button
                      type="button"
                      aria-label="Refresh LinkedIn activity"
                      disabled={busy}
                      onClick={refresh}
                    >
                      <RefreshCw size={15} />
                    </button>
                  )}
                </div>
                {!activity.length && (
                  <p>
                    Drafts, scheduled posts and published posts will appear
                    here.
                  </p>
                )}
                {activity.map((row) => {
                  const listing = jobs.find((j) => refOf(j) === row.ref);
                  return (
                    <button
                      type="button"
                      disabled={busy}
                      key={row.id}
                      className="li-activity"
                      onClick={() => chooseJob(listing.id)}
                    >
                      <span>
                        <b>{listing.title}</b>
                        <small>
                          {row.state === "draft"
                            ? listing.company
                            : dateLabel(row) + " · " + row.authorName}
                        </small>
                      </span>
                      <span>
                        {row.state === "published" && <Check size={14} />}
                        {statusNames[row.state]}
                      </span>
                    </button>
                  );
                })}
              </section>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
