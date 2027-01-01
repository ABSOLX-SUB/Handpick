import React, { useEffect, useState } from "react";
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock3,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { currencies, money } from "../talent.js";

export const STAGE_META = {
  applied: { label: "Applied", tone: "neutral" },
  reviewing: { label: "Under review", tone: "info" },
  shortlisted: { label: "Shortlisted", tone: "ok" },
  interview: { label: "Interview scheduled", tone: "info" },
  offer: { label: "Offer extended", tone: "ok" },
  hired: { label: "Hired", tone: "ok" },
  rejected: { label: "Not moving forward", tone: "danger" },
};

export const OFFER_STAGE_META = {
  pending: { label: "Offer pending", tone: "info" },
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

function fmtOfferDate(value) {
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

export function StatusPill({ status }) {
  const meta = STAGE_META[status] || STAGE_META.applied;
  return (
    <span className={`hp-stage-pill tone-${meta.tone}`}>{meta.label}</span>
  );
}

export function OfferPill({ status }) {
  if (!status) return null;
  const meta = OFFER_STAGE_META[status] || OFFER_STAGE_META.pending;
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
    <section
      className="dashpanel hp-verif-panel"
      aria-label="Employer verification"
    >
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

  // Offer stage state
  const [offerOpen, setOfferOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [salaryAmount, setSalaryAmount] = useState(
    job?.budget ? String(job.budget) : "",
  );
  const [offerCurrency, setOfferCurrency] = useState(job?.currency || "LKR");
  const [payPeriod, setPayPeriod] = useState("monthly");
  const [startDate, setStartDate] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [offerTerms, setOfferTerms] = useState("");
  const [withdrawReason, setWithdrawReason] = useState("");
  const [withdrawNextStage, setWithdrawNextStage] = useState("reviewing");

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
      if (res.offer) {
        setSalaryAmount(String(res.offer.salaryAmount || ""));
        setOfferCurrency(res.offer.currency || job?.currency || "LKR");
        setPayPeriod(res.offer.payPeriod || "monthly");
        setStartDate(res.offer.startDate || "");
        setExpiresAt(
          res.offer.expiresAt
            ? new Date(res.offer.expiresAt).toISOString().slice(0, 10)
            : "",
        );
        setOfferTerms(res.offer.terms || "");
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setOfferOpen(false);
    setWithdrawOpen(false);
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

  async function saveOffer(e) {
    e.preventDefault();
    setBusy("offer");
    setError("");
    try {
      await api(
        `applications/${person.job}/${encodeURIComponent(person.id)}/offer`,
        {
          salaryAmount: Number(salaryAmount),
          currency: offerCurrency,
          payPeriod,
          startDate,
          expiresAt: expiresAt || null,
          terms: offerTerms,
        },
      );
      await c.refresh();
      await load();
      setOfferOpen(false);
      setWithdrawOpen(false);
      c.say(
        data?.offer
          ? "Offer updated and candidate notified."
          : "Offer extended and candidate notified.",
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  async function withdrawOffer(e) {
    e.preventDefault();
    setBusy("withdraw");
    setError("");
    try {
      await api(
        `applications/${person.job}/${encodeURIComponent(person.id)}/offer/withdraw`,
        {
          reason: withdrawReason,
          nextStatus: withdrawNextStage,
        },
      );
      await c.refresh();
      await load();
      setWithdrawOpen(false);
      setWithdrawReason("");
      c.say("Offer withdrawn and candidate notified.");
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

  const offer = data?.offer || null;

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

          {/* Offer Stage Tracking */}
          <div className="hp-pipeline-section hp-offer-panel">
            <div className="hp-offer-panel-head">
              <h4>
                <BadgeCheck size={15} /> Offer stage
              </h4>
              {offer ? (
                <OfferPill status={offer.status} />
              ) : (
                <button
                  type="button"
                  className="btn outline sm"
                  onClick={() => setOfferOpen((v) => !v)}
                >
                  {offerOpen ? "Cancel" : "Extend offer"}
                </button>
              )}
            </div>

            {offer && (
              <div className={"hp-offer-summary state-" + offer.status}>
                <div className="hp-offer-meta-row">
                  <strong>
                    {money(offer.salaryAmount, offer.currency)}{" "}
                    <span>
                      {PAY_PERIOD_LABELS[offer.payPeriod] || offer.payPeriod}
                    </span>
                  </strong>
                  <small>
                    {offer.startDate
                      ? `Start ${fmtOfferDate(offer.startDate)}`
                      : "Flexible start"}
                    {offer.expiresAt
                      ? ` · ${offer.expired ? "Expired" : "Expires"} ${fmtOfferDate(offer.expiresAt)}`
                      : ""}
                  </small>
                </div>
                {offer.terms && <p>{offer.terms}</p>}
                {offer.candidateNote && (
                  <p className="hp-offer-cand-note">
                    <b>Candidate note:</b> {offer.candidateNote}
                  </p>
                )}
                {offer.status === "accepted" ? (
                  <small className="hp-offer-accepted-note">
                    Accepted on {fmtOfferDate(offer.respondedAt)} — candidate
                    automatically marked Hired.
                  </small>
                ) : (
                  <div className="hp-offer-inline-actions">
                    <button
                      type="button"
                      className="btn outline sm"
                      disabled={Boolean(busy)}
                      onClick={() => {
                        setOfferOpen((v) => !v);
                        setWithdrawOpen(false);
                      }}
                    >
                      <RotateCcw size={13} />
                      {offerOpen ? "Close editor" : "Revise offer"}
                    </button>
                    {["pending", "expired", "declined"].includes(
                      offer.status,
                    ) && (
                      <button
                        type="button"
                        className="btn outline sm"
                        disabled={Boolean(busy)}
                        onClick={() => {
                          setWithdrawOpen((v) => !v);
                          setOfferOpen(false);
                        }}
                      >
                        <XCircle size={13} />
                        {withdrawOpen ? "Cancel" : "Withdraw offer"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {withdrawOpen && offer && offer.status !== "accepted" && (
              <form className="hp-pipeline-form" onSubmit={withdrawOffer}>
                <div className="hp-pipeline-row">
                  <label>
                    Move stage to
                    <select
                      aria-label="Next stage after withdrawing offer"
                      value={withdrawNextStage}
                      onChange={(e) => setWithdrawNextStage(e.target.value)}
                    >
                      <option value="reviewing">Under review</option>
                      <option value="shortlisted">Shortlisted</option>
                      <option value="interview">Interview scheduled</option>
                      <option value="rejected">Not moving forward</option>
                    </select>
                  </label>
                  <label>
                    Withdrawal note <span>· optional</span>
                    <input
                      type="text"
                      maxLength={500}
                      value={withdrawReason}
                      onChange={(e) => setWithdrawReason(e.target.value)}
                      placeholder="e.g. Role scope revised"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="btn outline fullbtn"
                  disabled={Boolean(busy)}
                >
                  {busy === "withdraw"
                    ? "Withdrawing…"
                    : "Confirm withdraw offer"}
                </button>
              </form>
            )}

            {offerOpen && offer?.status !== "accepted" && (
              <form className="hp-pipeline-form" onSubmit={saveOffer}>
                <div className="hp-offer-form-grid">
                  <label>
                    Compensation
                    <input
                      type="number"
                      min="1"
                      max="1000000000"
                      required
                      aria-label="Offer compensation amount"
                      value={salaryAmount}
                      onChange={(e) => setSalaryAmount(e.target.value)}
                      placeholder="e.g. 650000"
                    />
                  </label>
                  <label>
                    Currency
                    <select
                      aria-label="Offer currency"
                      value={offerCurrency}
                      onChange={(e) => setOfferCurrency(e.target.value)}
                    >
                      {currencies.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Pay period
                    <select
                      aria-label="Offer pay period"
                      value={payPeriod}
                      onChange={(e) => setPayPeriod(e.target.value)}
                    >
                      <option value="monthly">Monthly</option>
                      <option value="annual">Annual</option>
                      <option value="hourly">Hourly</option>
                    </select>
                  </label>
                </div>
                <div className="hp-pipeline-row">
                  <label>
                    Proposed start date <span>· optional</span>
                    <input
                      type="date"
                      aria-label="Offer start date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </label>
                  <label>
                    Response deadline <span>· optional</span>
                    <input
                      type="date"
                      aria-label="Offer response deadline"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                    />
                  </label>
                </div>
                <label>
                  Offer summary &amp; key terms <span>· optional</span>
                  <textarea
                    rows={2}
                    maxLength={2000}
                    aria-label="Offer terms"
                    value={offerTerms}
                    onChange={(e) => setOfferTerms(e.target.value)}
                    placeholder="Probation period, equity/bonus, benefits, remote flexibility, or onboarding steps…"
                  />
                </label>
                <button
                  type="submit"
                  className="btn primary fullbtn"
                  disabled={Boolean(busy)}
                >
                  <BadgeCheck size={15} />
                  {busy === "offer"
                    ? "Sending offer…"
                    : offer
                      ? "Update offer & notify candidate"
                      : "Send offer & notify candidate"}
                </button>
              </form>
            )}
          </div>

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
