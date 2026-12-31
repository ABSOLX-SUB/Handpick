import React, { useEffect, useState } from "react";
import {
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  ExternalLink,
  Flag,
  MessageSquare,
  ShieldCheck,
  Video,
} from "lucide-react";

const STATUS_META = {
  applied: { label: "Applied", tone: "neutral" },
  reviewing: { label: "Under review", tone: "info" },
  shortlisted: { label: "Shortlisted", tone: "ok" },
  interview: { label: "Interview scheduled", tone: "info" },
  offer: { label: "Offer extended", tone: "ok" },
  hired: { label: "Hired", tone: "ok" },
  rejected: { label: "Not moving forward", tone: "danger" },
};

const REPORT_REASONS = [
  ["scam", "Suspected scam or fraud"],
  ["misleading", "Misleading role or compensation"],
  ["expired", "Expired or already filled"],
  ["discriminatory", "Discriminatory or inappropriate content"],
  ["spam", "Spam or duplicate posting"],
  ["other", "Other concern"],
];

const PLATFORM_LABELS = {
  meet: "Google Meet",
  zoom: "Zoom",
  teams: "Microsoft Teams",
};

function fmtTime(ms, zone) {
  if (!ms) return "";
  try {
    return new Date(ms).toLocaleString("en-US", {
      ...(zone ? { timeZone: zone } : {}),
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return new Date(ms).toLocaleString();
  }
}

export function VerifiedBadge({ compact = false }) {
  return (
    <span
      className={"hp-verified-badge" + (compact ? " compact" : "")}
      title="Verified Employer"
    >
      <ShieldCheck size={compact ? 13 : 14} />
      <span>{compact ? "Verified" : "Verified employer"}</span>
    </span>
  );
}

export function ReportJobControl({ c, j, api }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("scam");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  if (!j?.id || j.preview || j.mine) return null;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("jobs/" + j.id + "/report", { reason, details });
      setDone(true);
      setOpen(false);
      c.say("Thank you. Your report was sent to our moderation team.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p className="hp-report-done" role="status">
        <Check size={15} /> Reported for moderation review.
      </p>
    );
  }

  return (
    <div className="hp-report-wrap">
      {!open ? (
        <button
          type="button"
          className="hp-report-trigger"
          onClick={() => {
            if (!c.u) return c.login(c.route);
            setOpen(true);
          }}
        >
          <Flag size={14} /> Report this job
        </button>
      ) : (
        <form className="hp-report-form" onSubmit={submit}>
          <div className="hp-report-head">
            <strong>Report job listing</strong>
            <button
              type="button"
              className="hp-link-btn"
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
          </div>
          <label>
            Reason
            <select
              aria-label="Report reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            >
              {REPORT_REASONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Details {reason === "other" ? "" : <span>· optional</span>}
            <textarea
              rows={2}
              maxLength={1000}
              required={reason === "other"}
              minLength={reason === "other" ? 8 : undefined}
              placeholder="Share what looks wrong so moderators can investigate quickly."
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="hint">
              {error}
            </p>
          )}
          <button type="submit" className="btn outline" disabled={busy}>
            <Flag size={14} /> {busy ? "Submitting…" : "Submit report"}
          </button>
        </form>
      )}
    </div>
  );
}

export function NotificationsPanel({ c, api }) {
  const [busy, setBusy] = useState(false);
  const items = c.info.notifications || [];
  const unread = c.info.unreadNotifications || 0;

  async function markRead(payload) {
    setBusy(true);
    try {
      await api("notifications/read", payload);
      await c.refresh();
    } catch (e) {
      c.say(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (!items.length) return null;

  return (
    <section
      className="hp-account-section"
      id="account-notifications"
      aria-label="Notifications"
    >
      <div className="hp-section-head">
        <h3>
          <Bell size={18} /> Updates &amp; notifications
          {unread > 0 && (
            <span className="hp-count-pill">{unread} new</span>
          )}
        </h3>
        {unread > 0 && (
          <button
            type="button"
            className="hp-link-btn"
            disabled={busy}
            onClick={() => markRead({ all: true })}
          >
            <CheckCheck size={15} /> Mark all read
          </button>
        )}
      </div>
      <div className="hp-notify-list">
        {items.slice(0, 12).map((n) => (
          <article
            key={n.id}
            className={"hp-notify-row" + (n.read ? "" : " unread")}
          >
            <div className="hp-notify-copy">
              <div className="hp-notify-title">
                <strong>{n.title}</strong>
                <time dateTime={new Date(n.created).toISOString()}>
                  {fmtTime(n.created)}
                </time>
              </div>
              <p>{n.body}</p>
            </div>
            {!n.read && (
              <button
                type="button"
                className="hp-link-btn"
                disabled={busy}
                onClick={() => markRead({ id: n.id })}
              >
                Mark read
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export function ApplicationsTracker({ c, api }) {
  const [busy, setBusy] = useState(false);
  const items = c.info.applications || [];
  const interviews = c.info.upcomingInterviews || [];

  async function withdraw(jobId) {
    setBusy(true);
    try {
      await api("jobs/" + jobId + "/apply", { remove: true });
      await c.refresh();
      c.say("Application withdrawn.");
    } catch (e) {
      c.say(e.message);
    } finally {
      setBusy(false);
    }
  }

  const upcomingInterviews = interviews.filter(
    (iv) => iv.ends > Date.now(),
  );

  return (
    <section className="hp-account-section" aria-label="Applications and interviews">
      {!!upcomingInterviews.length && (
        <div className="hp-interviews-strip">
          <div className="hp-section-head">
            <h3>
              <CalendarDays size={18} /> Upcoming interviews (
              {upcomingInterviews.length})
            </h3>
          </div>
          <div className="hp-interview-list">
            {upcomingInterviews.map((iv) => (
              <article className="hp-interview-row" key={iv.id}>
                <div>
                  <strong>
                    {iv.role} · {iv.company}
                  </strong>
                  <small>
                    {fmtTime(iv.starts, iv.zone)} ({iv.zone}) ·{" "}
                    {PLATFORM_LABELS[iv.provider] || iv.provider}
                  </small>
                  {iv.note && <p>{iv.note}</p>}
                </div>
                {iv.link ? (
                  <a
                    className="btn primary"
                    href={iv.link}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Video size={15} /> Join interview
                  </a>
                ) : (
                  <span className="hp-status-pill tone-info">Scheduled</span>
                )}
              </article>
            ))}
          </div>
        </div>
      )}

      <div className="hp-section-head">
        <h3>
          Applications
          {items.length ? ` (${items.length})` : ""}
        </h3>
      </div>

      {!items.length ? (
        <p>
          No applications yet. <a href="#jobs">Browse jobs</a>
        </p>
      ) : (
        <div className="hp-app-list">
          {items.map((item) => {
            const meta = STATUS_META[item.status] || STATUS_META.applied;
            return (
              <article className="hp-app-card" key={item.jobId}>
                <div className="hp-app-top">
                  <div>
                    <div className="hp-app-company">
                      <strong>{item.company}</strong>
                      {item.employerVerified && <VerifiedBadge compact />}
                    </div>
                    <h4>{item.title}</h4>
                    <small>
                      {item.location} · {item.mode} · {item.type}
                      {item.salary ? " · " + item.salary : ""}
                    </small>
                  </div>
                  <div className="hp-app-status-col">
                    <span className={`hp-status-pill tone-${meta.tone}`}>
                      {meta.label}
                    </span>
                    <small>Updated {fmtTime(item.updatedAt)}</small>
                  </div>
                </div>

                {!!item.interviews?.length && (
                  <div className="hp-app-subrow">
                    <CalendarDays size={15} />
                    <div>
                      <strong>
                        Interview:{" "}
                        {fmtTime(item.interviews[0].starts, item.interviews[0].zone)}
                      </strong>{" "}
                      <span>
                        ({PLATFORM_LABELS[item.interviews[0].provider] ||
                          item.interviews[0].provider})
                      </span>
                      {item.interviews[0].link && (
                        <>
                          {" "}
                          ·{" "}
                          <a
                            href={item.interviews[0].link}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Join link <ExternalLink size={12} />
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {item.feedback && (
                  <div className="hp-app-feedback">
                    <div className="hp-app-feedback-head">
                      <strong>
                        <MessageSquare size={15} /> Recruiter feedback
                      </strong>
                      {item.feedback.rating != null && (
                        <span className="hp-rating-pill">
                          {item.feedback.rating} / 5
                        </span>
                      )}
                    </div>
                    {item.feedback.summary && <p>{item.feedback.summary}</p>}
                    {item.feedback.strengths && (
                      <p>
                        <b>Strengths:</b> {item.feedback.strengths}
                      </p>
                    )}
                    {item.feedback.improvements && (
                      <p>
                        <b>Next focus:</b> {item.feedback.improvements}
                      </p>
                    )}
                  </div>
                )}

                {!!item.events?.length && (
                  <details className="hp-app-timeline">
                    <summary>Status timeline ({item.events.length})</summary>
                    <ul>
                      {item.events.map((ev) => (
                        <li key={ev.id}>
                          <b>
                            {STATUS_META[ev.to_status]?.label || ev.to_status}
                          </b>
                          <span>{fmtTime(ev.created)}</span>
                          {ev.note && <small>{ev.note}</small>}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                <div className="hp-app-actions">
                  {item.shareKey && (
                    <a
                      className="btn outline"
                      href={"#job?ref=" + item.shareKey}
                    >
                      View job
                    </a>
                  )}
                  <button
                    type="button"
                    className="hp-link-btn"
                    disabled={busy}
                    onClick={() => withdraw(item.jobId)}
                  >
                    Withdraw application
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
