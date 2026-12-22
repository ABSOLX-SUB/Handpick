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
  const free = info.freeResumes;
  const needsProfile = info.user && !ready;
  const first = draft.format === "docx" ? "Word" : "PDF";
  return (
    <div className="rp-checkout">
      <div className="rp-eyebrow">
        {free ? (
          <>
            <Check size={15} /> No card needed
          </>
        ) : (
          <>
            <LockKeyhole size={15} /> One-time payment
          </>
        )}
      </div>
      <h2>{free ? "Download your resume" : "Unlock your resume"}</h2>
      <div className="rp-order">
        <div className="rp-receipt">
          <span className="rp-icon">
            <FileText size={22} />
          </span>
          <div>
            <b>PDF &amp; Word</b>
            <small>{templates[draft.template].name}</small>
          </div>
          <strong>
            {free ? "Free" : "$" + pdfPriceUSD + " USD"}
            {info.paymentCurrency === "LKR" && info.paymentRateLKR
              ? " · LKR " +
                Math.round(pdfPriceUSD * info.paymentRateLKR).toLocaleString(
                  "en-US",
                )
              : ""}
          </strong>
        </div>
        <div className="rp-note">
          <Check size={15} />
          <span>
            Both files come without a watermark. {first} downloads first. Get
            either file again from your account.
          </span>
        </div>
      </div>
      {!free && (
        <>
          <h3>Payment method</h3>
          <div className="rp-method">
            <CreditCard size={23} />
            <div>
              <b>
                {info.demo
                  ? "Test card"
                  : info.paymentProvider === "onepay"
                    ? "OnePay (Cards, LankaQR & Banks)"
                    : "Credit or debit card"}
              </b>
              <small>
                {info.demo
                  ? "Demo checkout. No money will be charged."
                  : info.paymentProvider === "onepay"
                    ? "Complete payment securely on OnePay."
                    : info.billing
                      ? "Enter payment details on Stripe."
                      : "Online payments are being activated."}
              </small>
            </div>
            {info.billing && (
              <span className="rp-selected">
                <Check size={13} />
              </span>
            )}
          </div>
        </>
      )}
      {(free || info.billing) &&
        (!info.user ? (
          <>
            <p>
              Sign in to keep both downloads in your account. You’ll return here
              {free ? " to download." : " before payment."}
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
              Confirm these details {free ? "to download" : "before payment"}.
              Your profile stays hidden from recruiters until you choose to
              share it.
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
              : free
                ? "Download " + first
                : info.demo
                  ? "Simulate payment"
                  : info.paymentProvider === "onepay"
                    ? "Continue to OnePay"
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
