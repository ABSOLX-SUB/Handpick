import React, { useEffect, useState } from "react";
import {
  BadgeCheck,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CheckCheck,
  Clock3,
  ExternalLink,
  Flag,
  MailOpen,
  MessageSquare,
  Search,
  ShieldCheck,
  Video,
  XCircle,
} from "lucide-react";
import { money } from "./talent.js";
import { DataPager } from "./pagination.jsx";

const STATUS_META = {
  applied: { label: "Applied", tone: "neutral" },
  reviewing: { label: "Under review", tone: "info" },
  shortlisted: { label: "Shortlisted", tone: "ok" },
  interview: { label: "Interview scheduled", tone: "info" },
  offer: { label: "Offer extended", tone: "ok" },
  hired: { label: "Hired", tone: "ok" },
  rejected: { label: "Not moving forward", tone: "danger" },
};

const OFFER_META = {
  pending: { label: "Offer pending response", tone: "info" },
  accepted: { label: "Offer accepted", tone: "ok" },
  declined: { label: "Offer declined", tone: "danger" },
  withdrawn: { label: "Offer withdrawn", tone: "neutral" },
  expired: { label: "Offer expired", tone: "warn" },
};

const PAY_PERIOD_LABELS = {
  monthly: "per month",
  annual: "per year",
  hourly: "per hour",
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

const NOTIF_CATEGORIES = [
  ["all", "All"],
  ["offers", "Offers"],
  ["interviews", "Interviews"],
  ["status", "Status"],
  ["feedback", "Feedback"],
];

function notifCategoryMeta(kind) {
  if (
    ["offer_extended", "offer_withdrawn", "offer_accepted", "offer_declined"].includes(
      kind,
    )
  ) {
    return { label: "Offer", tone: "ok", Icon: BadgeCheck };
  }
  if (["interview_scheduled", "interview_canceled"].includes(kind)) {
    return { label: "Interview", tone: "info", Icon: CalendarDays };
  }
  if (kind === "application_feedback") {
    return { label: "Feedback", tone: "info", Icon: MessageSquare };
  }
  if (["application_status", "new_application"].includes(kind)) {
    return { label: "Status", tone: "neutral", Icon: BriefcaseBusiness };
  }
  return { label: "Account", tone: "neutral", Icon: Bell };
}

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

function fmtDateOnly(value) {
  if (!value) return "";
  try {
    const d =
      typeof value === "number"
        ? new Date(value)
        : new Date(String(value).includes("T") ? value : value + "T00:00:00Z");
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return String(value);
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
  const [category, setCategory] = useState("all");
  const [readFilter, setReadFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(10);
  const [offset, setOffset] = useState(0);
  const [serverData, setServerData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const cachedItems = c.info.notifications || [];
  const cachedTotal = c.info.notificationsTotal ?? cachedItems.length;
  const cachedUnread = c.info.unreadNotifications || 0;
  const cachedCounts = c.info.notificationsCounts || {
    all: cachedTotal,
    unread: cachedUnread,
    offers: 0,
    interviews: 0,
    status: 0,
    feedback: 0,
    account: 0,
  };

  const isDefaultView =
    category === "all" &&
    readFilter === "all" &&
    !search.trim() &&
    offset === 0 &&
    cachedItems.length >= Math.min(limit, cachedTotal);

  async function fetchHistory(nextOffset = offset, nextLimit = limit) {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        status: readFilter,
        category,
        q: search.trim(),
        limit: String(nextLimit),
        offset: String(nextOffset),
      });
      setServerData(await api("notifications?" + params));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isDefaultView) {
      setServerData(null);
      setError("");
      return;
    }
    let alive = true;
    const timer = setTimeout(() => {
      if (alive) fetchHistory(offset, limit);
    }, search.trim() ? 180 : 0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [category, readFilter, search, offset, limit, c.version, isDefaultView]);

  const items = isDefaultView
    ? cachedItems.slice(0, limit)
    : serverData?.items || [];
  const total = isDefaultView ? cachedTotal : serverData?.total || 0;
  const totalAll = isDefaultView
    ? cachedTotal
    : serverData?.totalAll ?? cachedTotal;
  const unread = isDefaultView
    ? cachedUnread
    : serverData?.unread ?? cachedUnread;
  const counts = isDefaultView
    ? cachedCounts
    : serverData?.counts || cachedCounts;

  const hasFilters =
    category !== "all" || readFilter !== "all" || Boolean(search.trim());

  async function markRead(payload) {
    setBusy(true);
    setError("");
    try {
      await api("notifications/read", payload);
      await c.refresh();
      if (!isDefaultView) await fetchHistory(offset, limit);
    } catch (e) {
      c.say(e.message);
    } finally {
      setBusy(false);
    }
  }

  function clearFilters() {
    setCategory("all");
    setReadFilter("all");
    setSearch("");
    setOffset(0);
  }

  return (
    <section
      className="hp-account-section"
      id="account-notifications"
      aria-label="Notifications"
    >
      <div className="hp-section-head">
        <h3>
          <Bell size={18} /> Updates &amp; notifications
          {unread > 0 && <span className="hp-count-pill">{unread} new</span>}
          {totalAll > 0 && (
            <span className="hp-total-sub">{totalAll.toLocaleString()} total</span>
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

      {totalAll > 0 && (
        <div className="hp-history-toolbar">
          <div
            className="hp-filter-pills"
            role="tablist"
            aria-label="Notification category"
          >
            {NOTIF_CATEGORIES.map(([id, label]) => {
              const count = id === "all" ? counts.all : counts[id] || 0;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={category === id}
                  className={"hp-filter-pill" + (category === id ? " active" : "")}
                  onClick={() => {
                    setCategory(id);
                    setOffset(0);
                  }}
                >
                  <span>{label}</span>
                  {count > 0 && <small>{count}</small>}
                </button>
              );
            })}
          </div>
          <div className="hp-history-controls">
            <label className="hp-inline-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search notifications"
                placeholder="Search notification history…"
                value={search}
                maxLength={100}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setOffset(0);
                }}
              />
            </label>
            <select
              aria-label="Filter notifications by read status"
              value={readFilter}
              onChange={(e) => {
                setReadFilter(e.target.value);
                setOffset(0);
              }}
            >
              <option value="all">All messages</option>
              <option value="unread">Unread ({unread})</option>
              <option value="read">Read</option>
            </select>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="hint">
          {error}
        </p>
      )}

      {loading && !items.length ? (
        <p role="status" className="hint">
          Loading notification history…
        </p>
      ) : !totalAll ? (
        <div className="hp-empty-box">
          <p>
            You’re all caught up. Application status updates, scheduled
            interviews, job offers, and shared recruiter feedback will be kept
            here in your history.
          </p>
        </div>
      ) : !items.length ? (
        <div className="hp-empty-box">
          <p>No notifications match these filters.</p>
          {hasFilters && (
            <button type="button" className="hp-link-btn" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="hp-notify-list">
            {items.map((n) => {
              const cat = notifCategoryMeta(n.kind);
              const CatIcon = cat.Icon;
              return (
                <article
                  key={n.id}
                  className={"hp-notify-row" + (n.read ? "" : " unread")}
                >
                  <div className="hp-notify-copy">
                    <div className="hp-notify-title">
                      <div className="hp-notify-heading">
                        <span className={`hp-notif-tag tone-${cat.tone}`}>
                          <CatIcon size={12} aria-hidden="true" /> {cat.label}
                        </span>
                        <strong>{n.title}</strong>
                      </div>
                      <time dateTime={new Date(n.created).toISOString()}>
                        {fmtTime(n.created)}
                      </time>
                    </div>
                    <p>{n.body}</p>
                  </div>
                  <div className="hp-notify-actions">
                    {!n.read ? (
                      <button
                        type="button"
                        className="hp-link-btn"
                        disabled={busy}
                        onClick={() => markRead({ id: n.id, read: true })}
                      >
                        Mark read
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="hp-link-btn muted"
                        disabled={busy}
                        onClick={() => markRead({ id: n.id, read: false })}
                      >
                        <MailOpen size={13} aria-hidden="true" /> Mark unread
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          <DataPager
            total={total}
            limit={limit}
            offset={offset}
            onPageChange={setOffset}
            onLimitChange={(next) => {
              setLimit(next);
              setOffset(0);
            }}
            pageSizes={[10, 25]}
            itemLabel="notifications"
          />
        </>
      )}
    </section>
  );
}

function CandidateOfferCard({ item, api, c }) {
  const offer = item.offer;
  const [decision, setDecision] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!offer) return null;
  const meta = OFFER_META[offer.status] || OFFER_META.pending;
  const canRespond = offer.status === "pending" && !offer.expired;

  async function submitDecision(e) {
    e.preventDefault();
    if (!decision) return;
    setBusy(true);
    setError("");
    try {
      await api(`applications/${item.jobId}/offer/respond`, {
        decision,
        note,
      });
      await c.refresh();
      setDecision("");
      setNote("");
      c.say(
        decision === "accepted"
          ? `Offer accepted for ${item.title}. ${item.company} has been notified.`
          : `Offer declined for ${item.title}. ${item.company} has been notified.`,
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={"hp-offer-card state-" + offer.status}
      aria-label={`Job offer for ${item.title}`}
    >
      <div className="hp-offer-head">
        <div className="hp-offer-title">
          <BadgeCheck size={17} aria-hidden="true" />
          <strong>Job offer</strong>
        </div>
        <span className={`hp-status-pill tone-${meta.tone}`}>{meta.label}</span>
      </div>

      <dl className="hp-offer-grid">
        <div>
          <dt>Compensation</dt>
          <dd>
            {money(offer.salaryAmount, offer.currency)}{" "}
            <span>{PAY_PERIOD_LABELS[offer.payPeriod] || offer.payPeriod}</span>
          </dd>
        </div>
        {offer.startDate && (
          <div>
            <dt>Proposed start</dt>
            <dd>{fmtDateOnly(offer.startDate)}</dd>
          </div>
        )}
        {offer.expiresAt && (
          <div>
            <dt>{offer.expired ? "Expired on" : "Respond by"}</dt>
            <dd>{fmtDateOnly(offer.expiresAt)}</dd>
          </div>
        )}
        {offer.respondedAt && (
          <div>
            <dt>Responded</dt>
            <dd>{fmtTime(offer.respondedAt)}</dd>
          </div>
        )}
      </dl>

      {offer.terms && <p className="hp-offer-terms">{offer.terms}</p>}

      {offer.candidateNote && (
        <p className="hp-offer-note">
          <b>Your note:</b> {offer.candidateNote}
        </p>
      )}

      {canRespond && !decision && (
        <div className="hp-offer-actions">
          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={() => {
              setDecision("accepted");
              setError("");
            }}
          >
            <Check size={15} /> Accept offer
          </button>
          <button
            type="button"
            className="btn outline"
            disabled={busy}
            onClick={() => {
              setDecision("declined");
              setError("");
            }}
          >
            <XCircle size={15} /> Decline offer
          </button>
        </div>
      )}

      {canRespond && decision && (
        <form className="hp-offer-confirm" onSubmit={submitDecision}>
          <p>
            {decision === "accepted"
              ? `Confirm accepting this offer from ${item.company}? Your application status will move to Hired and the employer will be notified.`
              : `Confirm declining this offer from ${item.company}? The employer will be notified of your decision.`}
          </p>
          <label>
            Note for employer <span>· optional</span>
            <textarea
              rows={2}
              maxLength={600}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                decision === "accepted"
                  ? "Excited to join — ready for onboarding details."
                  : "Thank you for the offer, though I have decided on another direction."
              }
            />
          </label>
          {error && (
            <p role="alert" className="hint">
              {error}
            </p>
          )}
          <div className="hp-offer-actions">
            <button type="submit" className="btn primary" disabled={busy}>
              {busy
                ? "Sending response…"
                : decision === "accepted"
                  ? "Confirm accept offer"
                  : "Confirm decline offer"}
            </button>
            <button
              type="button"
              className="hp-link-btn"
              disabled={busy}
              onClick={() => {
                setDecision("");
                setError("");
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {!decision && error && (
        <p role="alert" className="hint">
          {error}
        </p>
      )}
    </div>
  );
}

export function ApplicationsTracker({ c, api }) {
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [pageSize, setPageSize] = useState(6);
  const [offset, setOffset] = useState(0);

  const items = c.info.applications || [];
  const interviews = c.info.upcomingInterviews || [];
  const activeOffers = (c.info.activeOffers || []).length
    ? c.info.activeOffers
    : items
        .filter((i) => i.offer && i.offer.status === "pending" && !i.offer.expired)
        .map((i) => ({
          jobId: i.jobId,
          title: i.title,
          company: i.company,
          offer: i.offer,
        }));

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

  const upcomingInterviews = interviews.filter((iv) => iv.ends > Date.now());
  const q = search.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (stageFilter === "has_offer") {
      if (!item.offer) return false;
    } else if (stageFilter !== "all" && item.status !== stageFilter) {
      return false;
    }
    if (!q) return true;
    return [item.title, item.company, item.location, item.mode].some((v) =>
      String(v || "").toLowerCase().includes(q),
    );
  });
  const safeOffset =
    offset >= filtered.length ? 0 : offset;
  const shown = filtered.slice(safeOffset, safeOffset + pageSize);

  return (
    <section
      className="hp-account-section"
      aria-label="Applications and interviews"
    >
      {!!activeOffers.length && (
        <div className="hp-offers-strip" role="region" aria-label="Active job offers">
          <div className="hp-section-head">
            <h3>
              <BadgeCheck size={18} /> Active offers awaiting response (
              {activeOffers.length})
            </h3>
          </div>
          <div className="hp-interview-list">
            {activeOffers.map((entry) => (
              <article className="hp-offer-banner-row" key={entry.jobId}>
                <div>
                  <strong>
                    {entry.title} · {entry.company}
                  </strong>
                  <small>
                    {money(entry.offer.salaryAmount, entry.offer.currency)}{" "}
                    {PAY_PERIOD_LABELS[entry.offer.payPeriod] ||
                      entry.offer.payPeriod}
                    {entry.offer.startDate
                      ? ` · Start ${fmtDateOnly(entry.offer.startDate)}`
                      : ""}
                    {entry.offer.expiresAt
                      ? ` · Respond by ${fmtDateOnly(entry.offer.expiresAt)}`
                      : ""}
                  </small>
                </div>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    setSearch("");
                    setStageFilter("all");
                    setOffset(0);
                    requestAnimationFrame(() =>
                      document
                        .getElementById("app-card-" + entry.jobId)
                        ?.scrollIntoView({ behavior: "smooth", block: "center" }),
                    );
                  }}
                >
                  Review &amp; respond
                </button>
              </article>
            ))}
          </div>
        </div>
      )}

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
        {items.length > 1 && (
          <div className="hp-history-controls">
            <label className="hp-inline-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search applications"
                placeholder="Search role or company…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setOffset(0);
                }}
              />
            </label>
            <select
              aria-label="Filter applications by stage"
              value={stageFilter}
              onChange={(e) => {
                setStageFilter(e.target.value);
                setOffset(0);
              }}
            >
              <option value="all">All stages</option>
              <option value="has_offer">Has offer</option>
              {Object.entries(STATUS_META).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {!items.length ? (
        <p>
          No applications yet. <a href="#jobs">Browse jobs</a>
        </p>
      ) : !filtered.length ? (
        <div className="hp-empty-box">
          <p>No applications match your current search or stage filter.</p>
          <button
            type="button"
            className="hp-link-btn"
            onClick={() => {
              setSearch("");
              setStageFilter("all");
              setOffset(0);
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <>
          <div className="hp-app-list">
            {shown.map((item) => {
              const meta = STATUS_META[item.status] || STATUS_META.applied;
              return (
                <article
                  className="hp-app-card"
                  id={"app-card-" + item.jobId}
                  key={item.jobId}
                >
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

                  {item.offer && (
                    <CandidateOfferCard item={item} api={api} c={c} />
                  )}

                  {!!item.interviews?.length && (
                    <div className="hp-app-subrow">
                      <CalendarDays size={15} />
                      <div>
                        <strong>
                          Interview:{" "}
                          {fmtTime(
                            item.interviews[0].starts,
                            item.interviews[0].zone,
                          )}
                        </strong>{" "}
                        <span>
                          (
                          {PLATFORM_LABELS[item.interviews[0].provider] ||
                            item.interviews[0].provider}
                          )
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
                    {item.status !== "hired" && (
                      <button
                        type="button"
                        className="hp-link-btn"
                        disabled={busy}
                        onClick={() => withdraw(item.jobId)}
                      >
                        Withdraw application
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          <DataPager
            total={filtered.length}
            limit={pageSize}
            offset={safeOffset}
            onPageChange={setOffset}
            onLimitChange={(next) => {
              setPageSize(next);
              setOffset(0);
            }}
            pageSizes={[6, 12, 24]}
            itemLabel="applications"
          />
        </>
      )}
    </section>
  );
}
