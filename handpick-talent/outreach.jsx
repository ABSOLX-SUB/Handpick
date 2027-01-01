import { jobURL } from "../job-links.jsx";
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
} from "react";
import {
  Mail,
  Search,
  Send,
  CheckCircle2,
  MessageCircleQuestion,
  Unplug,
} from "lucide-react";
import { DataPager } from "../pagination.jsx";
const MailContext = createContext(null);
const names = { gmail: "Gmail", outlook: "Outlook" };
const empty = { account: null, providers: {}, history: [] };
function readSample(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key)) || empty;
  } catch {
    return empty;
  }
}
function ProviderIcon({ provider }) {
  return provider === "gmail" ? (
    <svg width="21" height="18" viewBox="0 0 22 18" aria-hidden>
      <path fill="#4285F4" d="M0 4h4v13H1q-1 0-1-1z" />
      <path fill="#34A853" d="M18 4h4v12q0 1-1 1h-3z" />
      <path fill="#EA4335" d="M0 3Q0 -1 4 1l7 5 7-5q4-2 4 2v3L11 14 0 6z" />
    </svg>
  ) : (
    <span aria-hidden className="outlook-logo" />
  );
}
export function MailProvider({ children, c, live, api, Modal, profile }) {
  const mock = !live || !!c.info.demo;
  const key = "handpick-mail-" + (live ? c.u.id : "preview");
  const [state, store] = useState(() => (mock ? readSample(key) : empty)),
    [dialog, display] = useState(null),
    [connecting, link] = useState(false),
    [error, fail] = useState("");
  const lock = useRef(false),
    cancel = useRef(null);
  const [sending, wait] = useState(false);
  function save(next) {
    store(next);
    if (mock) sessionStorage.setItem(key, JSON.stringify(next));
  }
  async function refresh() {
    if (!mock) {
      const data = await api("mail");
      store(data);
      return data;
    }
  }
  useEffect(() => {
    refresh().catch((e) => c.say(e.message));
    return () => cancel.current?.();
  }, []);
  function open(value) {
    fail("");
    if (value && connecting) {
      cancel.current?.();
      link(false);
      refresh().catch(() => {});
    }
    display(value);
  }
  async function connect(provider) {
    fail("");
    if (mock) {
      save({
        ...state,
        account: {
          provider,
          email:
            provider === "gmail"
              ? "hiring.gmail@example.com"
              : "hiring.outlook@example.com",
        },
      });
      if (dialog?.settings) open(null);
      return;
    }
    const win = window.open(
      "about:blank",
      "_blank",
      "popup,width=540,height=720",
    );
    if (!win) {
      fail("Allow the sign-in window, then try again.");
      return;
    }
    win.opener = null;
    link(true);
    try {
      const data = await api("mail/connect", { provider });
      const channel = new BroadcastChannel("hp-email");
      let done = false;
      const cleanup = () => {
        clearTimeout(timer);
        channel.close();
        cancel.current = null;
      };
      const finish = async (ok) => {
        if (done) return;
        done = true;
        cleanup();
        try {
          const current = await refresh();
          if (ok === false || current.account?.provider !== provider)
            fail("Connection canceled or unavailable. Try again.");
          else if (dialog?.settings) open(null);
        } catch (e) {
          fail(e.message);
        } finally {
          link(false);
        }
      };
      // Some providers isolate their popup and report "closed" before consent.
      const timer = setTimeout(() => finish(false), 600000);
      channel.onmessage = (e) => finish(e.data === true);
      cancel.current = cleanup;
      win.location.replace(data.url);
    } catch (e) {
      win.close();
      link(false);
      fail(e.message);
    }
  }
  async function disconnect() {
    try {
      if (!mock) await api("mail/disconnect", {});
      save({ ...state, account: null });
      fail("");
    } catch (e) {
      fail(e.message);
    }
  }
  async function send(p, job, kind, subject, message, to) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    const { provider, email } = state.account;
    const row = {
      target: p.id,
      name: p.name,
      job: job.id,
      title: job.title,
      kind,
      provider,
      created: Date.now(),
      status: mock ? "simulated" : "accepted",
    };
    try {
      if (!mock)
        await api("mail/send", {
          job: job.id,
          target: p.id,
          kind,
          subject,
          message,
          to,
          from: email,
          provider,
        });
      save({ ...state, history: [row, ...state.history].slice(0, 100) });
      if (dialog) open(null);
      c.say(
        mock
          ? "Simulated email recorded in Invitations. No email was sent."
          : names[provider] + " accepted the email for sending.",
      );
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  const value = {
    ...state,
    sending,
    send,
    open,
    profile,
    mock,
    api,
    connect,
    disconnect,
    connecting,
    error,
  };
  return (
    <MailContext.Provider value={value}>
      {children}
      {dialog && (
        <Modal close={() => open(null)}>
          {dialog.settings ? (
            <>
              <h2>Connect email</h2>
              <p>
                Send job invitations and questions from your own mailbox.
                Replies go directly to that inbox.
              </p>
              <Accounts />
            </>
          ) : (
            <Draft person={dialog.person} job={dialog.job} />
          )}
        </Modal>
      )}
    </MailContext.Provider>
  );
}
export function MailSettings() {
  const { account, open, mock } = useContext(MailContext);
  return (
    <button
      className="btn outline mailbox-button"
      onClick={() => open({ settings: true })}
      title={account?.email || "Connect Gmail or Outlook"}
    >
      {account ? <ProviderIcon provider={account.provider} /> : <Mail />}
      {account
        ? (mock ? "Demo · " : "") + names[account.provider]
        : "Connect email"}
    </button>
  );
}
function Accounts() {
  const {
    account,
    mock,
    providers,
    connect,
    disconnect,
    connecting,
    error,
    sending,
  } = useContext(MailContext);
  return (
    <div className="mail-accounts">
      {account ? (
        <div className="mail-account">
          <ProviderIcon provider={account.provider} />
          <span>
            {names[account.provider]}
            <small>{account.email}</small>
          </span>
          <button disabled={sending} onClick={disconnect}>
            <Unplug size={14} /> Disconnect
          </button>
        </div>
      ) : (
        <>
          <div className="provider-list">
            {Object.keys(names).map((id) => (
              <button
                key={id}
                type="button"
                className="btn outline"
                disabled={connecting || (!mock && !providers[id])}
                onClick={() => connect(id)}
              >
                <ProviderIcon provider={id} />
                Connect {names[id]}
              </button>
            ))}
          </div>
          {!mock && Object.values(providers).some((v) => !v) && (
            <small>Disabled providers need administrator setup.</small>
          )}
          {connecting && (
            <small>Finish connecting in the sign-in window.</small>
          )}
        </>
      )}
      <small>
        {mock
          ? "Demo only. Connections and sends are simulated."
          : "Handpick uses your email address and permission to send. It does not read your inbox."}
      </small>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function draftFor(person, job, profile, kind) {
  const name = person.name.trim().split(/\s+/)[0],
    title = job.title.replace(/[\r\n]+/g, " "),
    company = job.company.replace(/[\r\n]+/g, " ");

  const question = kind === "question";
  const subject = question
    ? "A question about the " + title + " role at " + company
    : title + " opportunity at " + company;
  const skill = person.matches?.[0];
  const message =
    "Hi " +
    name +
    ",\n\n" +
    (question
      ? "I’m hiring for the " +
        title +
        " role at " +
        company +
        ". Could you share an example of " +
        (skill
          ? "a recent project where you used " + skill
          : "a project relevant to this role") +
        " and what you contributed?"
      : "I’m reaching out about the " +
        title +
        " role at " +
        company +
        " (" +
        job.mode +
        (job.mode === "Remote" ? "" : ", " + job.location) +
        "). " +
        (skill
          ? "Your experience with " + skill + " caught my attention. "
          : "") +
        "Would you be interested in a short conversation about the role?") +
    (job.shareKey && job.active
      ? "\n\nView the job and apply here\n" + jobURL(job)
      : "") +
    "\n\nBest,\n" +
    (profile.name || "Hiring team") +
    "\n" +
    company;
  return { subject: subject.slice(0, 180), message };
}
function Draft({ person, job, inline = false }) {
  const { account, mock, send, sending, profile, api, history } =
    useContext(MailContext);
  const [kind, choose] = useState("interest"),
    [error, fail] = useState(""),
    [edits, save] = useState({}),
    [to, address] = useState("");
  const draft = edits[kind] || draftFor(person, job, profile, kind);
  const { subject, message } = draft;
  const change = (patch) => save({ ...edits, [kind]: { ...draft, ...patch } });
  const done = history.find(
    (x) => x.job === job.id && x.target === person.id && x.kind === kind,
  );
  useEffect(() => {
    let ok = true;
    address("");
    fail("");
    if (mock)
      address(
        person.id.startsWith("sample")
          ? person.name.toLowerCase().replace(/\s+/g, ".") + "@example.com"
          : person.email || "candidate@example.com",
      );
    else
      api(
        "mail/recipient?" +
          new URLSearchParams({ target: person.id, job: job.id }),
      )
        .then((x) => ok && address(x.email))
        .catch((e) => ok && fail(e.message));
    return () => {
      ok = false;
    };
  }, [person.id, job.id]);
  return (
    <div className={"mail-draft" + (inline ? " compact" : "")}>
      {!inline && (
        <>
          <h2>Email {person.name}</h2>
          <p>
            {job.title} · {job.company}
          </p>
          <Accounts />
        </>
      )}
      <div className="mail-kinds">
        {["interest", "question"].map((id) => (
          <button
            key={id}
            disabled={sending}
            aria-pressed={kind === id}
            onClick={() => {
              choose(id);
              if (to) fail("");
            }}
          >
            {id === "interest" ? (
              <>
                <Mail size={15} />
                Job interest
              </>
            ) : (
              <>
                <MessageCircleQuestion size={15} />
                Ask a question
              </>
            )}
          </button>
        ))}
      </div>
      {done ? (
        <div role="status" className="mail-done">
          <CheckCircle2 size={17} />
          {done.status === "simulated"
            ? "Simulated · No email sent"
            : done.status === "accepted"
              ? "Submitted to " + names[done.provider]
              : "Check your sent folder before following up."}
        </div>
      ) : (
        <>
          <small>
            {account && (
              <>
                From <b>{account.email}</b>
                <br />
              </>
            )}
            To <b>{to || person.name}</b>
          </small>
          <label>
            Subject
            <input
              value={subject}
              maxLength={180}
              disabled={sending}
              onChange={(e) => change({ subject: e.target.value })}
            />
          </label>
          <label>
            Message
            <textarea
              rows={inline ? 8 : 10}
              value={message}
              maxLength={3000}
              disabled={sending}
              onChange={(e) => change({ message: e.target.value })}
            />
          </label>
          <button
            className="btn primary"
            disabled={
              !account || !to || sending || !subject.trim() || !message.trim()
            }
            onClick={async () => {
              fail("");
              try {
                await send(person, job, kind, subject, message, to);
              } catch (e) {
                fail(e.message);
              }
            }}
          >
            <Send size={16} />
            {sending
              ? "Sending…"
              : !account
                ? "Connect email to send"
                : mock
                  ? "Simulate send"
                  : "Send via " + names[account.provider]}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function EmailCandidate({ person, job, winner = false }) {
  const { open, history } = useContext(MailContext);
  if (!job?.active) return null;
  const sent = history.some((m) => m.target === person.id && m.job === job.id);
  return (
    <button
      className={"btn " + (winner ? "primary" : "outline")}
      onClick={() => open({ person, job })}
    >
      <Mail size={16} />
      {sent ? "Email activity" : "Email candidate"}
    </button>
  );
}
export function QuickEmail({ person, job }) {
  const { account } = useContext(MailContext);
  if (!account || !job?.active) return null;
  return (
    <Draft key={person.id + "-" + job.id} person={person} job={job} inline />
  );
}
export function EmailHistory() {
  const { history } = useContext(MailContext);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("all");
  const [pageSize, setPageSize] = useState(10);
  const [offset, setOffset] = useState(0);

  if (!history.length) return null;
  const q = search.trim().toLowerCase();
  const filtered = history.filter((m) => {
    if (kind !== "all" && m.kind !== kind) return false;
    if (!q) return true;
    return [m.name, m.title, m.provider, m.status].some((v) =>
      String(v || "").toLowerCase().includes(q),
    );
  });
  const safeOffset = offset >= filtered.length ? 0 : offset;
  const shown = filtered.slice(safeOffset, safeOffset + pageSize);

  return (
    <article className="dashpanel email-history">
      <div className="panelhead hp-sent-head">
        <h3>Email activity ({filtered.length})</h3>
        <div className="hp-history-controls">
          <label className="hp-inline-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search email activity"
              placeholder="Search candidate or job…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setOffset(0);
              }}
            />
          </label>
          <select
            aria-label="Filter email type"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value);
              setOffset(0);
            }}
          >
            <option value="all">All types</option>
            <option value="invite">Job interest</option>
            <option value="question">Question</option>
          </select>
        </div>
      </div>
      {shown.map((m, i) => (
        <div key={m.created + "-" + i} className="dashline">
          <ProviderIcon provider={m.provider} />
          <div>
            <b>{m.name}</b>
            <small>
              {m.kind === "question" ? "Question" : "Job interest"} · {m.title}{" "}
              · {new Date(m.created).toLocaleString()}
            </small>
          </div>
          <span>
            {m.status === "accepted"
              ? "Submitted"
              : m.status === "simulated"
                ? "Simulated"
                : "Check sent folder"}
          </span>
        </div>
      ))}
      {!shown.length && <p>No email activity matches your filter.</p>}
      <DataPager
        total={filtered.length}
        limit={pageSize}
        offset={safeOffset}
        onPageChange={setOffset}
        onLimitChange={(next) => {
          setPageSize(next);
          setOffset(0);
        }}
        pageSizes={[10, 25, 50]}
        itemLabel="emails"
      />
    </article>
  );
}
