import React, { useState } from "react";
import { BellRing, CircleHelp, Zap } from "lucide-react";
import { reveal } from "./motion.jsx";
import { Modal, PlatformCredit, site } from "./web-common.jsx";
import { AlertNote } from "./profile-details.jsx";
import "./home-closing.css";

const links = {
  "Find work": [
    ["All jobs", "#jobs"],
    ["Remote jobs", "#jobs?mode=Remote"],
    ["IT careers", "#jobs?q=IT"],
    ["Internships", "#jobs?type=Internship"],
    ["Company reviews", "#companies"],
  ],
  "Jobs by location": [
    ["Sri Lanka", "#jobs?region=lk"],
    ["India", "#jobs?region=in"],
    ["Gulf countries", "#jobs?region=gulf"],
    ["Canada", "#jobs?region=ca"],
    ["United States", "#jobs?region=us"],
    ["United Kingdom", "#jobs?region=gb"],
    ["Australia", "#jobs?region=au"],
    ["All countries", "#locations"],
  ],
  "Career resources": [
    ["AI resume builder", "#builder"],
    ["Resume examples", "#builder?guide=examples"],
    ["Trending skills", "#builder?guide=skills"],
    ["Working overseas", "#builder?guide=overseas"],
    ["Executive roles", "#builder?guide=executive"],
  ],
  "For employers": [
    ["Handpick Talent", site.talent],
    ["Post a job", site.talent + "#post"],
    ["Find talent", site.talent + "#company?tab=talent"],
    ["AI resume review", site.talent + "#company?tab=ai"],
    ["Interview studio", site.talent + "#company?tab=interviews"],
  ],
};

export function HomeClosing({ c }) {
  const [panel, setPanel] = useState(null);
  const hasProfile = !!c.u?.role;
  const profileLabel = hasProfile ? "Edit my profile" : "Create a free profile";
  function openProfile() {
    setPanel(null);
    c.join();
  }
  return (
    <>
      <div className="discovery-wrap">
        <section
          className="shell discovery"
          aria-labelledby="discovery-title"
          ref={reveal}
        >
          <div className="discovery-copy">
            <h2 id="discovery-title">
              Let your next job <br />
              <em>
                find you.
                <svg viewBox="0 0 230 18" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M2 15C48 1 162 -6 226 10Q235 14 224 14C155 5 68 7 3 18Q-1 18 2 15Z"
                  />
                </svg>
              </em>
            </h2>
            <p>
              {hasProfile && c.u.visible
                ? "Recruiters can find you on Handpick. Keep your skills and experience up to date so they know when to reach out."
                : "Share your skills and turn on profile discovery. Recruiters can invite you to interview before you even apply."}
            </p>
            <div className="discovery-actions">
              <button className="btn" onClick={openProfile}>
                {profileLabel}
              </button>
              <button onClick={() => c.go("how-it-works")}>
                <CircleHelp size={18} /> How it works
              </button>
            </div>
          </div>
          <img
            className="discovery-art"
            src="/interview-invite.svg"
            width="620"
            height="424"
            alt=""
            loading="lazy"
          />
        </section>
      </div>
      <footer className="home-footer">
        <div className="shell">
          <div className="home-directory">
            <div className="home-alerts">
              <a
                className="home-wordmark"
                href="#home"
                aria-label="Handpick home"
                onClick={() => window.scrollTo(0, 0)}
              />
              <p>Get new jobs that match your skills straight to your inbox.</p>
              <button
                onClick={() =>
                  hasProfile ? c.go("account") : setPanel("alerts")
                }
              >
                <BellRing size={16} />{" "}
                {hasProfile ? "Manage job alerts" : "Set up job alerts"}
              </button>
            </div>
            {Object.entries(links).map(([heading, entries]) => (
              <div role="navigation" aria-label={heading} key={heading}>
                <h3>{heading}</h3>
                {entries.map(([label, href]) => (
                  <a href={href} key={href}>
                    {label}
                  </a>
                ))}
              </div>
            ))}
          </div>
          <div className="home-legal">
            <small>© {new Date().getFullYear()} Handpick</small>
            <a href="#about">About us</a>
            <a href="#how-it-works">How it works</a>
            <a href="#privacy">Privacy policy</a>
            <a href="#cookies">Cookies</a>
            <a href="#terms">Terms</a>
            <a href="#refunds">Refunds</a>
            {c.info.demo && <small className="home-demo">Local demo</small>}
            <div className="home-credit">
              <Zap size={16} fill="currentColor" aria-hidden="true" />
              <PlatformCredit />
            </div>
          </div>
        </div>
      </footer>
      {panel && (
        <Modal close={() => setPanel(null)}>
          <div className="discovery-guide">
            <BellRing className="accent" />
            <h2>Get matching jobs by email</h2>
            <p>
              Create a free profile and select “Email me matching jobs” before
              saving it.
            </p>
            <AlertNote c={c} />
            <button className="btn fullbtn" onClick={openProfile}>
              {profileLabel}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
