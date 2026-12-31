import React, { useEffect, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
} from "lucide-react";

export const STAGE_META = {
  applied: { label: "Applied", tone: "neutral" },
  reviewing: { label: "Under review", tone: "info" },
  shortlisted: { label: "Shortlisted", tone: "ok" },
  interview: { label: "Interview scheduled", tone: "info" },
  offer: { label: "Offer extended", tone: "ok" },
  hired: { label: "Hired", tone: "ok" },
  rejected: { label: "Not moving forward", tone: "danger" },
};

export function StatusPill({ status }) {
  const meta = STAGE_META[status] || STAGE_META.applied;
  return (
    <span className={`hp-stage-pill tone-${meta.tone}`}>{meta.label}</span>
  );
}

export function EmployerVerificationBanner({ c, api, profile }) {
  const status = profile?.verification_status || "unverified";
  const [open, setOpen] = useState(false);
  const [domain, setDomain] = useState(profile?.verification_domain || "");
  const [regNo, setRegNo] = useState(profile?.verification_reg_no || "");
  const [note, setNote] = useState(profile?.verification_note || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setDomain(profile?.verification_domain || "");
    setRegNo(profile?.verification_reg_no || "");
    setNote(profile?.verification_note || "");
  }, [
    profile?.verification_domain,
    profile?.verification_reg_no,
    profile?.verification_note,
  ]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("recruiter/verification", { domain, regNo, note });
      await c.refresh();
      setOpen(false);
      c.say(
        "Verification request submitted. Our team will review your company details.",
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (status === "verified") {
    return (
      <div className="hp-verif-bar verified" role="status">
        <ShieldCheck size={18} />
        <div>
          <strong>Verified Employer · {profile.company}</strong>
          <small>
            Your verified badge appears on job listings and candidate
            application pages.
          </small>
        </div>
      </div>
    );
  }

  if (status === "pending") {
    return (
      <div className="hp-verif-bar pending" role="status">
        <Clock3 size={18} />
        <div>
          <strong>Verification under review</strong>
          <small>
            Submitted for {profile.company}
            {profile.verification_domain
              ? ` (${profile.verification_domain})`
              : ""}
            . You’ll receive a notification once reviewed.
          </small>
        </div>
      </div>
    );
  }

  return (
    <section className="dashpanel hp-verif-panel" aria-label="Employer verification">
      <div className="panelhead">
        <div className="hp-verif-title">
          {status === "rejected" ? (
            <ShieldAlert size={18} />
          ) : (
            <ShieldCheck size={18} />
          )}
          <div>
            <h3>
              {status === "rejected"
                ? "Employer verification needs updated details"
                : "Verify your company"}
            </h3>
            <small>
              {status === "rejected" && profile.verification_reason
                ? `Review note: ${profile.verification_reason}`
                : "Earn a Verified Employer badge on your job listings to build candidate trust."}
            </small>
          </div>
        </div>
        <button
          type="button"
          className="btn outline"
          onClick={() => setOpen((v) => !v)}
        >
          {open
            ? "Hide form"
            : status === "rejected"
              ? "Resubmit verification"
              : "Request verification"}
        </button>
      </div>
      {open && (
        <form className="hp-verif-form" onSubmit={submit}>
          <div className="hp-verif-grid">
            <label>
              Company website domain
              <input
                type="text"
                name="domain"
                maxLength={120}
                placeholder="company.com"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
              />
            </label>
            <label>
              Business registration number
              <input
                type="text"
                name="regNo"
                maxLength={80}
                placeholder="e.g. PV 00234567"
                value={regNo}
                onChange={(e) => setRegNo(e.target.value)}
              />
            </label>
            <label className="full">
              Verification notes <span>· optional</span>
              <textarea
                rows={2}
                name="note"
                maxLength={600}
                placeholder="Official LinkedIn page, corporate email domain, or registry reference."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          </div>
          {error && (
            <p role="alert" className="hint">
              {error}
            </p>
          )}
          <div className="hp-verif-actions">
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? "Submitting…" : "Submit for verification"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export function ApplicantPipelinePanel({ c, api, person, job, onSchedule }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState(person.status || "applied");
  const [note, setNote] = useState("");
  const [rating, setRating] = useState("");
  const [strengths, setStrengths] = useState("");
  const [improvements, setImprovements] = useState("");
  const [summary, setSummary] = useState("");
  const [shared, setShared] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await api(
        `applications/${person.job}/${encodeURIComponent(person.id)}`,
      );
      setData(res);
      setStatus(res.status || "applied");
      setNote(res.recruiterNote || "");
      if (res.feedback) {
        setRating(res.feedback.rating ? String(res.feedback.rating) : "");
        setStrengths(res.feedback.strengths || "");
        setImprovements(res.feedback.improvements || "");
        setSummary(res.feedback.summary || "");
        setShared(Boolean(res.feedback.shared));
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [person.id, person.job]);

  async function saveStatus(e) {
    e.preventDefault();
    setBusy("status");
    setError("");
    try {
      await api(
        `applications/${person.job}/${encodeURIComponent(person.id)}/status`,
        { status, note },
      );
      await c.refresh();
      await load();
      c.say(
        `Status updated to ${STAGE_META[status]?.label || status}. Applicant notified.`,
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  async function saveFeedback(e) {
    e.preventDefault();
    setBusy("feedback");
    setError("");
    try {
      await api(
        `applications/${person.job}/${encodeURIComponent(person.id)}/feedback`,
        {
          rating: rating ? Number(rating) : null,
          strengths,
          improvements,
          summary,
          shared,
        },
      );
      await c.refresh();
      await load();
      c.say(
        shared
          ? "Feedback saved and shared with the candidate."
          : "Private recruiter feedback saved.",
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="hp-pipeline-box">
      <div className="hp-pipeline-head">
        <div>
          <h3>Application pipeline</h3>
          <small>{job ? job.title : `Job #${person.job}`}</small>
        </div>
        <StatusPill status={data?.status || status} />
      </div>

      {loading && !data ? (
        <p role="status" className="hint">
          Loading application status…
        </p>
      ) : (
        <>
          <form className="hp-pipeline-form" onSubmit={saveStatus}>
            <div className="hp-pipeline-row">
              <label>
                Stage
                <select
                  aria-label="Application stage"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {Object.entries(STAGE_META).map(([key, meta]) => (
                    <option key={key} value={key}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Note for applicant <span>· optional</span>
                <input
                  type="text"
                  maxLength={600}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Great backend experience — moving to interview"
                />
              </label>
            </div>
            <button
              type="submit"
              className="btn fullbtn"
              disabled={Boolean(busy)}
            >
              <CheckCircle2 size={16} />
              {busy === "status"
                ? "Updating…"
                : "Update status & notify applicant"}
            </button>
          </form>

          {!!data?.interviews?.length && (
            <div className="hp-pipeline-section">
              <h4>
                <CalendarDays size={15} /> Scheduled interviews
              </h4>
              {data.interviews.map((iv) => (
                <div className="hp-pipeline-event" key={iv.id}>
                  <b>
                    {new Date(iv.starts).toLocaleString("en-US", {
                      timeZone: iv.zone || "UTC",
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}{" "}
                    ({iv.provider})
                  </b>
                  {iv.link && (
                    <a
                      className="accent"
                      href={iv.link}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Join link
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}

          <form
            className="hp-pipeline-section hp-feedback-form"
            onSubmit={saveFeedback}
          >
            <h4>
              <MessageSquare size={15} /> Recruiter feedback
            </h4>
            <div className="hp-pipeline-row">
              <label>
                Overall rating
                <select
                  aria-label="Candidate rating"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                >
                  <option value="">No rating</option>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </select>
              </label>
              <label className="hp-share-toggle">
                <input
                  type="checkbox"
                  checked={shared}
                  onChange={(e) => setShared(e.target.checked)}
                />
                <span>Share feedback with candidate</span>
              </label>
            </div>
            <label>
              Key strengths
              <textarea
                rows={2}
                maxLength={1000}
                value={strengths}
                onChange={(e) => setStrengths(e.target.value)}
                placeholder="Strong system design, clear communication…"
              />
            </label>
            <label>
              Constructive improvements
              <textarea
                rows={2}
                maxLength={1000}
                value={improvements}
                onChange={(e) => setImprovements(e.target.value)}
                placeholder="Could deepen testing coverage or distributed tracing examples…"
              />
            </label>
            <label>
              Summary note
              <textarea
                rows={2}
                maxLength={1200}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Overall assessment and next steps…"
              />
            </label>
            <button
              type="submit"
              className="btn outline fullbtn"
              disabled={Boolean(busy)}
            >
              <Send size={15} />
              {busy === "feedback"
                ? "Saving…"
                : shared
                  ? "Save & share feedback"
                  : "Save private feedback"}
            </button>
          </form>

          {!!data?.events?.length && (
            <details className="hp-pipeline-history">
              <summary>Status history ({data.events.length})</summary>
              <ul>
                {data.events.map((ev) => (
                  <li key={ev.id}>
                    <b>{STAGE_META[ev.to_status]?.label || ev.to_status}</b>
                    <span>
                      {new Date(ev.created).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    {ev.note && <small>{ev.note}</small>}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="hint">
          {error}
        </p>
      )}
    </div>
  );
}
