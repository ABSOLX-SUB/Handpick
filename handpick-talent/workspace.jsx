import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  ChevronRight,
  CircleUserRound,
  House,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Send,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { PlatformCredit, shortDate, TalentBrand } from "../web-common.jsx";
import { MailSettings } from "./outreach.jsx";
import { photoURL } from "../profile-details.js";

export const tabs = {
  overview: ["Overview", LayoutDashboard],
  jobs: ["Job posts", BriefcaseBusiness],
  applicants: ["Applicants", Users],
  talent: ["Find talent", Search],
  shortlist: ["Shortlist", Bookmark],
  sent: ["Invitations", Send],
  ai: ["AI resume review", Sparkles],
  interviews: ["AI interviews", MessageSquareText],
};

export default function Workspace({
  c,
  profile,
  tab,
  change,
  createJob,
  children,
}) {
  const [compact, setCompact] = useState(false);
  const drawer = useRef(null);
  const live = !!c.u?.pro;
  const trialEnds = live && c.u.trialEnds;
  const daysLeft = Math.ceil((trialEnds - Date.now()) / 86400000);
  const title = tab === "post" ? "Post a job" : tabs[tab][0];
  const name = profile.company;
  useEffect(() => {
    drawer.current?.close();
  }, [c.route]);
  function navigation(mobile) {
    const iconsOnly = compact && !mobile;
    return (
      <>
        <div className="work-brand">
          {iconsOnly ? (
            <a href="/talent/" aria-label="Handpick Talent">
              <img src="/mark.svg" width="30" alt="" />
            </a>
          ) : (
            <TalentBrand />
          )}
          {mobile && (
            <button
              aria-label="Close navigation"
              onClick={() => drawer.current.close()}
            >
              <X size={21} />
            </button>
          )}
        </div>
        <div
          className="work-links"
          role="navigation"
          aria-label="Recruiter tools"
        >
          {!iconsOnly && <small>Workspace</small>}
          {Object.entries(tabs).map(([id, [label, Icon]]) => (
            <button
              key={id}
              title={label}
              aria-label={label}
              aria-current={id === tab ? "page" : undefined}
              onClick={() => {
                drawer.current?.close();
                change(id);
              }}
            >
              <Icon size={19} />
              {!iconsOnly && label}
            </button>
          ))}
        </div>
        <div className="work-links work-links-bottom">
          {!live && !iconsOnly && (
            <div className="work-preview">
              <strong>Demo workspace</strong>
              <p>Try the tools with sample jobs and candidates.</p>
              <a href={c.u ? "/#talent" : "#signin"}>
                {c.u?.recruiter ? "See plans" : "Start hiring"}{" "}
                <ArrowUpRight size={15} />
              </a>
            </div>
          )}
          {live && (
            <a href="/#recruiter?from=talent" title="Edit company">
              <Building2 size={19} />
              {!iconsOnly && "Edit company"}
            </a>
          )}
          <a href="/talent/" title="Talent home">
            <House size={19} />
            {!iconsOnly && "Talent home"}
          </a>
          <a
            href={c.u ? "/#account" : "#signin"}
            title={c.u ? "My account" : "Sign in"}
          >
            <CircleUserRound size={19} />
            {!iconsOnly && (c.u ? "My account" : "Sign in")}
          </a>
        </div>
      </>
    );
  }
  return (
    <div className={"work-layout" + (compact ? " work-compact" : "")}>
      <aside className="work-rail">{navigation(false)}</aside>
      <dialog
        className="work-drawer"
        aria-label="Workspace menu"
        ref={drawer}
        onClick={(e) => {
          if (e.target === drawer.current) drawer.current.close();
        }}
      >
        <div>{navigation(true)}</div>
      </dialog>
      <div className="work-body">
        <header className="work-bar">
          <button
            className="work-rail-toggle"
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCompact(!compact)}
          >
            {compact ? (
              <PanelLeftOpen size={19} />
            ) : (
              <PanelLeftClose size={19} />
            )}
          </button>
          <button
            className="work-mobile-toggle"
            aria-label="Open navigation"
            onClick={() => drawer.current.showModal()}
          >
            <Menu size={22} />
          </button>
          <div className="work-company">
            <span aria-hidden="true">{name.charAt(0)}</span>
            <div>
              <b>{name}</b>
              <small>{profile.location}</small>
            </div>
            {!live && <span className="demo-tag">Sample data</span>}
          </div>
          <MailSettings />
          {c.u && (
            <a
              className="avatar"
              href="/#account"
              aria-label="Account settings"
            >
              {photoURL(c.u) ? (
                <img className="hp-nav-photo" alt="" src={photoURL(c.u)} />
              ) : (
                c.u.name.charAt(0).toUpperCase()
              )}
            </a>
          )}
        </header>
        <main className="dash">
          {!!trialEnds && (
            <p className="trial-note" role="status">
              <b>
                Free trial:{" "}
                {daysLeft > 1 ? daysLeft + " days left" : "last day"}.
              </b>{" "}
              It ends on {shortDate(trialEnds)} and nothing is charged.{" "}
              <a href="/#pricing">See pricing</a>
            </p>
          )}
          <div className="work-title">
            <div>
              <div className="work-crumb">
                <a href="/talent/" aria-label="Back to Talent home">
                  Handpick Talent
                </a>
                <ChevronRight size={14} />
                {title}
              </div>
              <h1>{tab === "overview" ? "Company dashboard" : title}</h1>
            </div>
            {tab !== "post" && tab !== "interviews" && (
              <button className="btn primary" onClick={createJob}>
                <Plus size={17} />
                {live ? "Post a job" : "Try posting a job"}
              </button>
            )}
          </div>
          {children}
          <div className="work-footer">
            <a href="/talent/">
              Handpick Talent home <ArrowUpRight size={13} />
            </a>
            <a href="/#privacy">Privacy policy</a>
            <a href="/#cookies">Cookies</a>
            <a href="/#terms">Terms</a>
            <a href="/#refunds">Refunds</a>
            {c.info.demo && <span>Local demo</span>}
            <PlatformCredit />
          </div>
        </main>
      </div>
    </div>
  );
}
