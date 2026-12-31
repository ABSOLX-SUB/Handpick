import React, { useState, useEffect, useRef } from "react";
import {
  CalendarDays,
  CalendarPlus,
  Clock3,
  Check,
  CircleCheck,
  Video,
  Mail,
  Send,
  Globe2,
  Settings2,
  X,
} from "lucide-react";
import { api, Modal } from "../web-common.jsx";
import {
  durations,
  inviteMessage,
  platformName,
  organizerService,
  organizerName,
  resolveTime,
  wallTime,
} from "../interview-time.js";
import "./scheduler.css";

const path = "studio/calendar/";
const zones = [
  ...new Set([
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    "Asia/Colombo",
    "Asia/Dubai",
    "Asia/Kolkata",
    "UTC",
    ...(Intl.supportedValuesOf?.("timeZone") || []),
  ]),
];
const fmt = (ms, timeZone, opts) =>
  new Date(ms).toLocaleString("en-US", { timeZone, ...opts });
const dateLabel = (ms, zone) =>
  fmt(ms, zone, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const timeLabel = (ms, zone) =>
  fmt(ms, zone, { hour: "numeric", minute: "2-digit" });
const tomorrow = (zone) =>
  new Date(
    Date.parse(wallTime(Date.now(), zone).slice(0, 10) + "T00:00Z") + 86400000,
  )
    .toISOString()
    .slice(0, 10);
const dateOnly = (ms, zone) => wallTime(ms, zone).slice(0, 10);
const bookingLabel = (r, zone) =>
  dateLabel(r.starts, zone) +
  " · " +
  timeLabel(r.starts, zone) +
  " – " +
  (dateOnly(r.starts, zone) === dateOnly(r.ends, zone)
    ? ""
    : dateLabel(r.ends, zone) + " · ") +
  timeLabel(r.ends, zone);
const calendarName = {
  google: "Google Calendar",
  zoom: "Zoom",
  teams: "Microsoft Teams",
};
function Platform({ id }) {
  if (id === "teams")
    return (
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
        <circle cx="13" cy="5" r="4" fill="#8187eb" />
        <circle cx="20" cy="6.5" r="2.8" fill="#535acb" />
        <path fill="#535acb" d="M16 11h7v5a3.5 3.5 0 0 1-7 0z" />
        <path fill="#757de2" d="M7 10h12v6a6 6 0 0 1-12 0z" />
        <rect width="13" height="13" y="6" x="1" rx="2" fill="#494db9" />
        <path d="M4.2 9.3h6.6M7.5 9.3v7" stroke="#fff" strokeWidth="1.7" />
      </svg>
    );
  if (id === "meet")
    return (
      <svg width="23" height="20" viewBox="0 0 24 20" aria-hidden="true">
        <path fill="#4285f4" d="M1 5h4v10H1z" />
        <path fill="#fbbc04" d="M1 5l4-4v4z" />
        <path fill="#ea4335" d="M5 1h10q2 0 2 2v5l-4-3H5z" />
        <path fill="#34a853" d="M1 15h12l4-3v5q0 2-2 2H3q-2 0-2-2z" />
        <path fill="#188038" d="M13 5l4 3v4l-4 3z" />
        <path fill="#34a853" d="M17 8l5-4q1-1 1 0v12q0 1-1 0l-5-4z" />
      </svg>
    );
  return id === "zoom" ? (
    <span className="sc-zoom">
      <Video size={14} strokeWidth={1.5} fill="white" />
    </span>
  ) : (
    <span className="sc-google" aria-hidden>
      31
    </span>
  );
}
function Month({ selected, setDate, zone, records }) {
  const [month, move] = useState(selected.slice(0, 7));
  const first = new Date(month + "-01T00:00Z");
  const shift = (n) =>
    new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + n, 1))
      .toISOString()
      .slice(0, 7);
  const days = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const today = dateOnly(Date.now(), zone),
    last = dateOnly(Date.now() + 366 * 86400000, zone);
  const marked = new Set(records.map((r) => dateOnly(r.starts, zone)));
  useEffect(() => {
    if (selected >= today && selected <= last) move(selected.slice(0, 7));
  }, [selected, today, last]);
  return (
    <div className="sc-month">
      <div className="sc-row">
        <strong aria-live="polite">
          {fmt(first, "UTC", { month: "long", year: "numeric" })}
        </strong>
        <div className="sc-nav">
          <button
            type="button"
            aria-label="Previous month"
            disabled={month <= today.slice(0, 7)}
            onClick={() => move(shift(-1))}
          >
            Prev
          </button>
          <button
            type="button"
            onClick={() => {
              move(today.slice(0, 7));
              setDate(today);
            }}
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Next month"
            disabled={month >= last.slice(0, 7)}
            onClick={() => move(shift(1))}
          >
            Next
          </button>
        </div>
      </div>
      <div className="sc-days" role="group" aria-label="Interview calendar">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((day) => (
          <span key={day}>{day}</span>
        ))}
        {Array.from({ length: (first.getUTCDay() + 6) % 7 }, (_, i) => (
          <i key={i} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const day = month + "-" + String(i + 1).padStart(2, "0");
          return (
            <button
              type="button"
              key={day}
              aria-label={
                dateLabel(day + "T00:00Z", "UTC") +
                (marked.has(day) ? ", interview scheduled" : "")
              }
              className={marked.has(day) ? "has-booking" : ""}
              aria-pressed={day === selected}
              aria-current={day === today ? "date" : undefined}
              disabled={day < today || day > last}
              onClick={() => setDate(day)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
function Connections({ agenda, reload, demoAccounts, setDemoAccounts, close }) {
  const [pending, wait] = useState(""),
    [error, fail] = useState("");
  const clean = useRef(null);
  useEffect(() => () => clean.current?.(), []);
  async function change(id, remove) {
    fail("");
    if (agenda.demo) {
      const next = { ...demoAccounts, [id]: !remove };
      sessionStorage.setItem("hp-calendar-demo", JSON.stringify(next));
      setDemoAccounts(next);
      return;
    }
    wait(id);
    let win;
    try {
      if (remove) {
        await api("calendar/disconnect", { provider: id });
        await reload();
        wait("");
        return;
      }
      win = window.open("about:blank", "_blank", "popup,width=550,height=740");
      if (!win) throw Error("Allow the sign-in window, then try again.");
      win.opener = null;
      const { url } = await api("calendar/connect", { provider: id });
      const channel = new BroadcastChannel("handpick-scheduling");
      const done = async (result) => {
        clean.current?.();
        try {
          const data = await reload();
          if (result !== id || !data.accounts[id].email)
            fail("Connection incomplete. Try signing in again.");
        } catch (e) {
          fail(e.message);
        }
        wait("");
      };
      const timer = setTimeout(() => done("timeout"), 600000);
      channel.onmessage = (e) => done(e.data);
      clean.current = () => {
        channel.close();
        clearTimeout(timer);
        clean.current = null;
      };
      win.location.replace(url);
    } catch (e) {
      win?.close();
      fail(e.message);
      wait("");
    }
  }
  return (
    <div className="sc-dialog">
      <h2>Scheduling accounts</h2>
      <p>
        {agenda.demo
          ? "Use fictional details. Demo mode never contacts Google, Zoom or Microsoft."
          : "Connect Google Calendar for Meet or Zoom. For Teams, connect a Microsoft work or school account."}
      </p>
      {Object.keys(calendarName).map((id) => {
        const account = agenda.accounts[id],
          connected = agenda.demo ? demoAccounts[id] : !!account.email,
          ready = agenda.demo || account.configured;
        return (
          <div key={id} className="sc-account">
            <div className="sc-row">
              <b>
                <Platform id={id} />
                {calendarName[id]}
              </b>
              {connected && <CircleCheck color="#16825d" size={18} />}
            </div>
            <small>
              {connected
                ? agenda.demo
                  ? "Demo account · hiring@example.com"
                  : account.email
                : ready
                  ? "Disconnected"
                  : "An administrator needs to configure this connection."}
            </small>
            <p>
              {id === "google"
                ? "Check busy times, create Meet links and email invitations or cancellations."
                : id === "teams"
                  ? "Check your Outlook Calendar, create Teams meetings and email invitations or cancellations through Microsoft 365."
                  : "Create and cancel Zoom meetings. Google Calendar sends the invitation."}
            </p>
            <button
              className="btn outline"
              disabled={!!pending || (!ready && !connected)}
              onClick={() => change(id, connected)}
            >
              {pending === id
                ? "Connecting…"
                : (connected ? "Disconnect " : "Connect ") + calendarName[id]}
            </button>
          </div>
        );
      })}
      {error && <p role="alert">{error}</p>}
      <button className="btn fullbtn" onClick={close}>
        Done
      </button>
    </div>
  );
}
function Invite({ item, zone, preview = false }) {
  return (
    <div className="sc-dialog">
      <h2>
        {preview
          ? "Invitation preview"
          : item.state === "demo"
            ? "Demo invitation"
            : "Interview details"}
      </h2>
      <div className="sc-account">
        <small>
          To · {item.name} &lt;{item.email}&gt;
        </small>
        <h3>
          First interview · {item.role} · {item.company}
        </h3>
        <b>
          <CalendarDays size={17} />
          {bookingLabel(item, zone)}
        </b>
        <p>{zone.replaceAll("_", " ")}</p>
        <b>
          <Platform id={item.provider} />
          {platformName[item.provider]}
        </b>
        {item.link ? (
          <a
            className="accent"
            href={item.link}
            target="_blank"
            rel="noreferrer"
          >
            {item.link}
          </a>
        ) : (
          <small>
            {item.state === "demo"
              ? "Demo only. No meeting link was created."
              : "The meeting link is added when you schedule."}
          </small>
        )}
      </div>
      <p className="pre">
        {inviteMessage(
          item.name,
          item.role,
          item.company,
          item.provider,
          item.note,
        )}
      </p>
      {preview && (
        <small>
          {organizerName(item.provider)} formats the final invitation and adds
          RSVP options.
        </small>
      )}
    </div>
  );
}
export default function Scheduler({
  c,
  jobs,
  people,
  guest,
  clearGuest,
  onCall,
}) {
  const response = new URLSearchParams(c.route.split("?")[1]).get("response");
  const [agenda, setAgenda] = useState(null),
    [modal, show] = useState(null),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [message, say] = useState("");
  const [zone, setZone] = useState(zones[0]),
    [date, setDate] = useState(() => tomorrow(zones[0])),
    [time, setTime] = useState("10:00"),
    [duration, setDuration] = useState(30);
  const [provider, choose] = useState("meet"),
    [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [role, setRole] = useState(""),
    [note, setNote] = useState(""),
    [jobId, setJobId] = useState(null),
    [candidateUid, setCandidateUid] = useState(null);
  const [demoAccounts, setDemoAccounts] = useState(() => {
    try {
      return {
        google: true,
        zoom: true,
        teams: true,
        ...JSON.parse(sessionStorage.getItem("hp-calendar-demo")),
      };
    } catch {
      return { google: true, zoom: true, teams: true };
    }
  });
  const [selected, pick] = useState("");
  const list = useRef(null);
  const options = [
    ...new Map(people.map((p) => [p.id + "-" + (p.job || ""), p])).values(),
  ];
  const roles = jobs.filter((j) => j.active);
  function fill(p) {
    setName(p.name);
    setEmail(p.email || (c.info.demo && p.id ? p.id + "@example.com" : ""));
    setRole(roles.find((j) => j.id === p.job)?.title || p.role || "");
    setJobId(p.jobId ?? p.job ?? null);
    setCandidateUid(p.candidateUid ?? p.id ?? null);
  }
  async function load(initial = false) {
    const result = await api(
      path +
        "agenda" +
        (initial && response
          ? "?response=" + encodeURIComponent(response)
          : ""),
    );
    setAgenda(result);
    if (initial) {
      if (result.candidate) fill({ ...result.candidate, job: null });
      else if (response)
        fail("This response is no longer available. Choose a candidate.");
      else if (guest) fill(guest);
    }
    return result;
  }
  useEffect(() => {
    load(true).catch((e) => fail(e.message));
    if (guest) clearGuest();
  }, []);
  if (!agenda)
    return (
      <p role="status">
        {error || "Loading interview calendar…"}{" "}
        {error && (
          <button
            onClick={() => {
              fail("");
              load(true).catch((e) => fail(e.message));
            }}
          >
            Retry
          </button>
        )}
      </p>
    );
  const { records, company, demo, accounts } = agenda;
  const linked = (id) => (demo ? demoAccounts[id] : !!accounts[id].email);
  const service = organizerService(provider);
  const missing = !linked(service)
    ? service
    : provider === "zoom" && !linked("zoom")
      ? "zoom"
      : null;
  const starts = resolveTime(date, time, zone),
    ends = starts + duration * 60000;
  const problem = !starts
    ? "Choose a valid date and time. Check daylight saving changes."
    : starts <= Date.now()
      ? "Choose a future time."
      : records.some((r) => r.starts < ends && r.ends > starts)
        ? "You already have an interview at this time."
        : "";
  const details = {
    name: name.trim(),
    email: email.trim(),
    role: role.trim(),
    company,
    note: note.trim(),
    date,
    time,
    duration,
    zone,
    provider,
    demo,
    organizer: accounts[service].email,
    zoomHost: accounts.zoom.email,
    ...(jobId ? { jobId } : {}),
    ...(candidateUid ? { candidateUid } : {}),
  };
  function openSettings() {
    fail("");
    show("accounts");
  }
  async function action(operation) {
    if (busy) return;
    fail("");
    say("");
    wait(true);
    try {
      await operation();
    } catch (e) {
      fail(e.message);
      show(null);
      await load().catch(() => {});
    } finally {
      wait(false);
    }
  }
  function book(e) {
    e.preventDefault();
    if (missing) return openSettings();
    if (problem) return fail(problem);
    action(async () => {
      const saved = await api(path + "book", details);
      setAgenda({
        ...agenda,
        records: [...records, saved].sort((a, b) => a.starts - b.starts),
      });
      say(
        demo
          ? "Demo interview scheduled. No email or meeting was created outside Handpick."
          : "Interview scheduled. " +
              organizerName(provider) +
              " accepted the invitation for " +
              saved.email +
              ".",
      );
      setName("");
      setEmail("");
      setNote("");
      setJobId(null);
      setCandidateUid(null);
      pick("");
      await c.refresh?.().catch(() => {});
      setTime(wallTime(ends, zone).slice(11));
      setDate(dateOnly(ends, zone));
      requestAnimationFrame(() =>
        list.current?.scrollIntoView({ block: "nearest" }),
      );
    });
  }
  function cancel(item) {
    action(async () => {
      await api(path + item.id + "/cancel", {});
      setAgenda({
        ...agenda,
        records: records.filter((r) => r.id !== item.id),
      });
      show(null);
      say(
        demo
          ? "Demo interview canceled."
          : "Interview canceled. " +
              organizerName(item.provider) +
              " handles guest notifications.",
      );
    });
  }
  return (
    <section className="sc-shell" aria-label="Interview scheduling">
      <div className="sc-paper">
        <div className="sc-header sc-row">
          <h2>
            <CalendarPlus size={21} />
            Schedule an interview
          </h2>
          <div className="sc-tools">
            <button type="button" disabled={busy} onClick={openSettings}>
              <Platform id="google" />
              <Platform id="zoom" />
              <Platform id="teams" />
              {missing ? "Connect " + calendarName[missing] : "Connections"}
              <Settings2 size={15} />
            </button>
            <button type="button" onClick={onCall}>
              Go to live call
            </button>
          </div>
        </div>
        <form onSubmit={book} inert={busy} aria-busy={busy}>
          <div className="sc-when">
            <Month
              selected={date}
              setDate={setDate}
              zone={zone}
              records={records}
            />
            <div className="sc-time">
              <label>
                Date
                <input
                  required
                  type="date"
                  min={dateOnly(Date.now(), zone)}
                  max={dateOnly(Date.now() + 366 * 86400000, zone)}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <label>
                Start time
                <input
                  required
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </label>
              <label>
                Duration
                <select
                  value={duration}
                  onChange={(e) => setDuration(+e.target.value)}
                >
                  {durations.map((d) => (
                    <option key={d} value={d}>
                      {d} min
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="sc-zone">
              <Globe2 size={16} />
              <select
                aria-label="Time zone"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
              >
                {zones.map((z) => (
                  <option key={z} value={z}>
                    {z.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            {problem && (
              <small className="sc-issue" role="status">
                {problem}
              </small>
            )}
          </div>
          <div className="sc-who">
            <div className="sc-row">
              <h3>Interview details</h3>
              {!!options.length && (
                <select
                  aria-label="Choose from Handpick"
                  value={selected}
                  onChange={(e) => {
                    const v = e.target.value;
                    pick(v);
                    if (v) fill(options[Number(v)]);
                    else {
                      setName("");
                      setEmail("");
                      setJobId(null);
                      setCandidateUid(null);
                    }
                  }}
                >
                  <option value="">Choose from Handpick</option>
                  {options.map((p, i) => (
                    <option key={i} value={i}>
                      {p.name} ·{" "}
                      {roles.find((j) => j.id === p.job)?.title || p.role}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="sc-pair">
              <label>
                Candidate name
                <input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    pick("");
                  }}
                  placeholder="Alex Morgan"
                />
              </label>
              <label>
                Candidate email
                <input
                  type="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    pick("");
                  }}
                  placeholder="alex@example.com"
                />
              </label>
            </div>
            <label>
              Job title
              <input
                list="sc-jobs"
                required
                value={role}
                maxLength={150}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Choose a job or enter a title"
              />
            </label>
            <datalist id="sc-jobs">
              {roles.map((j) => (
                <option key={j.id} value={j.title} />
              ))}
            </datalist>
            <div role="group" aria-label="Meeting platform">
              <b>Meeting platform</b>
              <div className="sc-pair sc-platforms">
                {Object.entries(platformName).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={id === provider}
                    aria-label={label}
                    onClick={() => choose(id)}
                  >
                    <Platform id={id} />
                    {id === "teams" ? (
                      <span>
                        <span className="sc-ms">Microsoft </span>Teams
                      </span>
                    ) : (
                      label
                    )}
                    {id === provider && <Check size={15} />}
                  </button>
                ))}
              </div>
            </div>
            <label>
              Invitation note <span>· optional</span>
              <textarea
                rows="2"
                maxLength={1000}
                placeholder="Please bring a project you’d like to discuss."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <div className="sc-send">
              <small>
                {demo
                  ? "Local demo · Use fictional details. No emails are sent."
                  : organizerName(provider) +
                    " checks availability and emails the candidate a " +
                    platformName[provider] +
                    " link with RSVP options."}
              </small>
              <div className="sc-row">
                <button
                  type="button"
                  disabled={!!problem}
                  onClick={() =>
                    show({
                      preview: true,
                      item: {
                        ...details,
                        name: details.name || "Alex Morgan",
                        email: details.email || "alex@example.com",
                        role: details.role || "open",
                        starts,
                        ends,
                      },
                    })
                  }
                >
                  <Mail size={16} />
                  Preview email
                </button>
                {missing ? (
                  <button
                    type="button"
                    className="btn primary"
                    onClick={openSettings}
                  >
                    Connect {calendarName[missing]}
                  </button>
                ) : (
                  <button
                    className="btn primary"
                    type="submit"
                    disabled={busy || !!problem}
                  >
                    <Send size={16} />
                    {busy
                      ? "Working…"
                      : demo
                        ? "Schedule demo interview"
                        : "Schedule & send invite"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </form>
        <div className="sc-agenda" ref={list}>
          {error && (
            <p className="sc-issue" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="sc-success" role="status">
              <CircleCheck size={16} />
              {message}
              <button aria-label="Dismiss" onClick={() => say("")}>
                <X size={15} />
              </button>
            </p>
          )}
          <div className="sc-row">
            <h3>
              <Clock3 size={17} />
              Upcoming interviews <span>{records.length}</span>
            </h3>
            <button
              type="button"
              disabled={busy}
              onClick={() => action(() => load())}
            >
              Refresh
            </button>
          </div>
          {records.map((r) => (
            <article key={r.id}>
              <Platform id={r.provider} />
              <div>
                <b>
                  {r.name} · {r.role}
                </b>
                <small>
                  {bookingLabel(r, zone)} · {zone.replaceAll("_", " ")}
                </small>
              </div>
              <div className="sc-actions">
                {r.state === "scheduled" && (
                  <a href={r.link} target="_blank" rel="noreferrer">
                    Join {platformName[r.provider]}
                  </a>
                )}
                {r.state !== "scheduled" && (
                  <span>
                    {
                      {
                        demo: "Demo",
                        creating: "In progress",
                        check: "Check " + organizerName(r.provider),
                        cleanup: "Cleanup needed",
                      }[r.state]
                    }
                  </span>
                )}
                <button onClick={() => show({ item: r })}>View invite</button>
                <button
                  className="accent"
                  disabled={busy}
                  onClick={() => show({ cancel: true, item: r })}
                >
                  Cancel
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
      {modal && (
        <Modal
          close={() => {
            if (!busy) show(null);
          }}
        >
          {modal === "accounts" ? (
            <Connections
              agenda={agenda}
              reload={load}
              demoAccounts={demoAccounts}
              setDemoAccounts={setDemoAccounts}
              close={() => {
                show(null);
                load().catch((e) => fail(e.message));
              }}
            />
          ) : modal.cancel ? (
            <div className="sc-dialog">
              <h2>Cancel interview?</h2>
              <p>
                {modal.item.name} · {modal.item.role}
              </p>
              <p>{bookingLabel(modal.item, zone)}</p>
              <p>
                {demo
                  ? "This removes the demo booking. No email will be sent."
                  : "This removes the calendar event and the meeting. " +
                    organizerName(modal.item.provider) +
                    " will notify invited guests."}
              </p>
              <button
                className="btn primary fullbtn"
                disabled={busy}
                onClick={() => cancel(modal.item)}
              >
                Cancel interview
              </button>
              <button
                className="btn outline fullbtn"
                disabled={busy}
                onClick={() => show(null)}
              >
                Keep interview
              </button>
            </div>
          ) : (
            <Invite item={modal.item} zone={zone} preview={modal.preview} />
          )}
        </Modal>
      )}
    </section>
  );
}
