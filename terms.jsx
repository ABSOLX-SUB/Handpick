import React from "react";
import { ShieldCheck } from "lucide-react";

export function Terms({ info, refunds = false }) {
  const { operator, address, email } = info.privacy || {};
  const contact = email ? (
    <a href={"mailto:" + email}>{email}</a>
  ) : (
    "the operator of this site"
  );
  return (
    <section className="narrow policy">
      <div className="notice-label">
        <ShieldCheck size={17} /> Handpick
      </div>
      <h2>{refunds ? "Refund policy" : "Terms and conditions"}</h2>
      <small>Last updated 22 December 2026</small>
      {refunds ? (
        <>
          <p>This policy covers payments made on Handpick.</p>
          <h3>Recruiter subscription</h3>
          <p>
            The {info.trialLength}-day free trial needs no card or payment
            details. It ends by itself and nothing is charged. If you choose to
            buy a plan, it renews monthly. You can cancel at any time from{" "}
            <a href="#account">Account</a> to stop future charges. We do not
            refund a month that has already started, except as described below.
          </p>
          <h3>Resume downloads</h3>
          {info.freeResumes && (
            <p>
              Resume downloads are free for now, so there is nothing to refund.
              The rule below applies if you buy one after pricing starts.
            </p>
          )}
          <p>
            A resume purchase is a digital product that is available
            immediately. Preview it before paying. We do not refund a change of
            mind after purchase.
          </p>
          <h3>When we do refund</h3>
          <p>
            We refund duplicate charges, charges made after a completed
            cancellation, and paid services we could not deliver or repair.
            Contact {contact} within 14 days of the charge with your account
            email and the payment date. Approved refunds go back to the original
            payment method. Your bank decides how long they take to appear.
          </p>
          <p>Your rights under consumer law are not affected.</p>
        </>
      ) : (
        <>
          <p>
            These terms apply when you use Handpick or Handpick Talent
            {operator ? ", operated by " + operator : ""}
            {address ? ", " + address : ""}. By creating an account you agree to
            them.
          </p>
          <h3>Your account</h3>
          <p>
            Give accurate information, keep your sign-in secure and use the
            service only if you are old enough to work and to enter a contract.
          </p>
          <h3>Job seekers</h3>
          <p>
            Your CV and profile must be truthful and your own. Handpick
            introduces candidates and employers. We do not promise interviews or
            jobs, and we are not a party to any employment contract. Some jobs
            link to other websites with their own terms.
          </p>
          <h3>Recruiters</h3>
          <p>
            Post genuine, lawful jobs that you are authorised to fill. Never
            charge candidates to apply. Use candidate information only for
            recruitment, protect it, and only import CVs you are allowed to
            process. Follow employment, equality and data protection laws.
          </p>
          <h3>AI features</h3>
          <p>
            AI results can be wrong or incomplete. They are suggestions to help
            a person review information. Recruiters must check the original CV
            and make their own decision. Do not use a result as the only reason
            to reject someone.
          </p>
          <h3>Free trial</h3>
          <p>
            New recruiters can use the recruiter tools free for{" "}
            {info.trialLength} days. We do not ask for payment details, and the
            trial does not turn into a paid plan. Recruiter access stops when it
            ends. Each person or company may use one trial.
          </p>
          <h3>Payments</h3>
          <p>
            Prices are shown before you pay.{" "}
            {info.freeResumes &&
              "Resume downloads are free for now. We may charge for new versions later, and versions you already saved stay available. "}
            A paid recruiter plan renews monthly until canceled. See the{" "}
            <a href="#refunds">refund policy</a>.
          </p>
          <h3>Acceptable use</h3>
          <p>
            Do not break the law, mislead or harass people, copy the directory,
            send spam, upload harmful files, or interfere with the service. We
            may remove content or suspend accounts that do.
          </p>
          <h3>Our responsibility</h3>
          <p>
            We provide the service with reasonable care but cannot guarantee it
            will always be available or free of errors. Nothing in these terms
            limits rights or liability that the law does not allow us to limit.
          </p>
          <h3>Privacy, changes and contact</h3>
          <p>
            Our <a href="#privacy">privacy policy</a> explains how we use
            personal information. We will update the date above when these terms
            change. Questions? Contact {contact}.
          </p>
        </>
      )}
    </section>
  );
}
