import React from "react";
import {
  ArrowRight,
  Check,
  CreditCard,
  FileText,
  LockKeyhole,
} from "lucide-react";
import { templates, pdfPriceUSD } from "./resume.js";

// The app never collects card details. A live checkout goes to Stripe.
export function ResumePayment({
  draft,
  info,
  busy,
  ready,
  signIn,
  createProfile,
  pay,
  close,
}) {
  const needsProfile = info.user && !ready;
  const first = draft.format === "docx" ? "Word" : "PDF";
  return (
    <div className="rp-checkout">
      <div className="rp-eyebrow">
        <LockKeyhole size={15} /> One-time payment
      </div>
      <h2>Unlock your resume</h2>
      <div className="rp-order">
        <div className="rp-receipt">
          <span className="rp-icon">
            <FileText size={22} />
          </span>
          <div>
            <b>PDF &amp; Word</b>
            <small>{templates[draft.template].name}</small>
          </div>
          <strong>{"$" + pdfPriceUSD + " USD"}</strong>
        </div>
        <div className="rp-note">
          <Check size={15} />
          <span>
            Both files come without a watermark. {first} downloads first. Get
            either file again from your account.
          </span>
        </div>
      </div>
      <h3>Payment method</h3>
      <div className="rp-method">
        <CreditCard size={23} />
        <div>
          <b>{info.demo ? "Test card" : "Credit or debit card"}</b>
          <small>
            {info.demo
              ? "Demo checkout. No money will be charged."
              : info.billing
                ? "Enter payment details on Stripe."
                : "Payments are currently unavailable."}
          </small>
        </div>
        {info.billing && (
          <span className="rp-selected">
            <Check size={13} />
          </span>
        )}
      </div>
      {info.billing &&
        (!info.user ? (
          <>
            <p>
              Sign in to keep both downloads in your account. You’ll return here
              before payment.
            </p>
            <button
              disabled={busy}
              className="btn primary fullbtn"
              onClick={signIn}
            >
              Sign in to continue <ArrowRight />
            </button>
          </>
        ) : needsProfile ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createProfile(Object.fromEntries(new FormData(e.currentTarget)));
            }}
          >
            <h3>Complete your private profile</h3>
            <p>
              Confirm these details before payment. Your profile stays hidden
              from recruiters until you choose to share it.
            </p>
            <div className="gridform">
              {[
                ["name", "Full name"],
                ["role", "Job title"],
                ["location", "City and country"],
                ["skills", "Skills"],
              ].map(([key, label]) => (
                <label key={key}>
                  {label}
                  <input
                    required
                    name={key}
                    maxLength={key === "skills" ? 400 : 120}
                    defaultValue={String(draft[key] || "")
                      .replaceAll("\n", ", ")
                      .slice(0, key === "skills" ? 400 : 120)}
                  />
                </label>
              ))}
            </div>
            <button className="btn primary fullbtn" disabled={busy}>
              Save private profile &amp; continue <ArrowRight />
            </button>
          </form>
        ) : (
          <button className="btn primary fullbtn" disabled={busy} onClick={pay}>
            {busy
              ? "Processing…"
              : info.demo
                ? "Simulate payment"
                : "Continue to Stripe"}{" "}
            <ArrowRight />
          </button>
        ))}
      <button className="rp-back" onClick={close} disabled={busy}>
        Back to review
      </button>
    </div>
  );
}
