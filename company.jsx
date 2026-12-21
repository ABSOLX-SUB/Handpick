import { JobLink } from "./job-links.jsx";
import Review from "./cv-review.jsx";
import React, { useState, useEffect } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  ChevronRight,
  Mail,
  MapPin,
  Plus,
  Send,
  Sparkles,
  Users,
  Download,
} from "lucide-react";
import { candidates, roles, initial, demoCompany } from "./company-sample.js";
import { JobBadge } from "./job-badge.jsx";
import "./company.css";
import { MailProvider, MailSettings, EmailHistory } from "./outreach.jsx";
import { TalentBrowser, TalentSearch, JobCriteria } from "./talent-ui.jsx";
import { parseSearch, matchesSearch, money } from "./talent.js";
const tabs = {
  overview: "Overview",
  jobs: "Job posts",
  applicants: "Applicants",
  talent: "Find talent",
  shortlist: "Shortlist",
  sent: "Invitations",
  ai: "AI resume review",
};
import { photoURL } from "./profile-details.js";
import { LinkedInLink } from "./profile-details.jsx";
function Avatar({ name, person }) {
  if (photoURL(person))
    return (
      <img
        className="initials hp-nav-photo"
        alt=""
        loading="lazy"
        src={photoURL(person)}
      />
    );
  return (
    <span aria-hidden className={"initials tone" + (name.charCodeAt(0) % 5)}>
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0])
        .join("")}
    </span>
  );
}
const readExample = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem("company-example"));
    if (!saved) return initial;
    return {
      ...saved,
      posted: saved.posted.map((j) => ({
        ...roles.find((r) => r.id === j.id),
        ...j,
      })),
      shortlist: saved.shortlist.map(
        (x) => candidates.find((p) => p.id === x.id) || x,
      ),
    };
  } catch {
    return initial;
  }
};
export default function Company({ c, api, Modal }) {
  const live = !!c.u?.pro;
  const [preview, update] = useState(readExample);
  const [resetCount, resetMail] = useState(0);
  const [directory, fill] = useState([]),
    [query, setSearch] = useState({ q: "", years: "" }),
    [auto, startAI] = useState(false),
    [offset, move] = useState(0),
    [popup, open] = useState(null),
    [filter, select] = useState(""),
    [error, setError] = useState("");
  const params = new URLSearchParams(c.route.split("?")[1]);
  const tab = Object.hasOwn(tabs, params.get("tab"))
    ? params.get("tab")
    : "overview";
  const profile = live ? c.u.recruiter : demoCompany;
  const { posted, shortlist, sent } = live ? c.info : preview;
  const applicants = live ? c.info.applicants : candidates.filter((p) => p.job);
  const setQuery = (q) => {
    move(0);
    setSearch(q);
  };
  const parsed = parseSearch(query.q, query.years);
  const people = live
    ? directory
    : candidates.filter((p) => matchesSearch(p, parsed));
  const active = posted.filter((j) => j.active);
  const justPublished =
    live && params.get("published")
      ? active.find((j) => j.shareKey === params.get("published"))
      : null;
  const saved = (p) => shortlist.some((x) => x.id === p.id);
  const invited = (p) => sent.find((x) => x.target === p.id);
  const close = () => {
    open(null);
    setError("");
  };
  const change = (page, job = "", ai = false) => {
    close();
    startAI(ai);
    if (!(tab === "overview" && page === "talent"))
      setSearch({ q: "", years: "" });
    select(String(job));
    move(0);
    c.go("company?tab=" + page);
  };
  const patch = (values) => {
    const next = { ...preview, ...values };
    update(next);
    sessionStorage.setItem("company-example", JSON.stringify(next));
  };
  useEffect(() => {
    if (!live || !["overview", "talent"].includes(tab)) return;
    let ok = true;
    const timer = setTimeout(
      () =>
        api("talent?" + new URLSearchParams({ ...query, offset }))
          .then((x) => {
            if (ok) fill(x);
          })
          .catch((e) => ok && c.say(e.message)),
      180,
    );
    return () => {
      clearTimeout(timer);
      ok = false;
    };
  }, [live, query, c.version, offset, tab]);
  useEffect(() => {
    if (live) c.refresh().catch((e) => c.say(e.message));
  }, [live]);
  const run = (fn) =>
    c.run(async () => {
      try {
        setError("");
        await fn();
      } catch (e) {
        if (popup) setError(e.message);
        else c.say(e.message);
      }
    });
  function bookmark(p) {
    return (
      <button
        className="icon"
        title={saved(p) ? "Remove from shortlist" : "Add to shortlist"}
        aria-pressed={saved(p)}
        onClick={() =>
          run(async () => {
            if (live) {
              await api("shortlist/" + p.id, { remove: saved(p) });
              await c.refresh();
            } else
              patch({
                shortlist: saved(p)
                  ? shortlist.filter((x) => x.id !== p.id)
                  : [p, ...shortlist],
              });
          })
        }
      >
        <Bookmark size={19} fill={saved(p) ? "currentColor" : "none"} />
      </button>
    );
  }
  function personRow(p, review) {
    return (
      <div className="dashline" key={p.id + "-" + p.job}>
        <button
          className="dashitem"
          onClick={review || (() => open({ person: p }))}
        >
          <Avatar name={p.name} person={p} />
          <span>
            <b>{p.name}</b>
            <small>
              {p.role}
              {tab === "overview" && p.years != null
                ? " · " + p.years + " yrs"
                : ""}
            </small>
          </span>
        </button>
        {bookmark(p)}
      </div>
    );
  }
  function jobRow(j) {
    const count = applicants.filter((a) => a.job === j.id).length;
    return (
      <div className="dashline jobline" key={j.id}>
        <button className="dashitem" onClick={() => open({ job: j })}>
          <JobBadge job={j} />
          <span>
            <b>{j.title}</b>
            <small>
              {j.location} · {j.mode}
            </small>
          </span>
        </button>
        <button className="appcount" onClick={() => change("applicants", j.id)}>
          {count} applicant{count !== 1 ? "s" : ""}
        </button>
        <span className={j.active ? "liveflag" : "liveflag off"}>
          {j.active ? "Active" : "Closed"}
        </span>
        {tab === "jobs" && !!j.active && <JobLink job={j} compact />}
        <button
          className="icon"
          aria-label={"Manage " + j.title}
          onClick={() => open({ job: j })}
        >
          <ChevronRight size={18} />
        </button>
      </div>
    );
  }
  const person = popup?.person,
    job = popup?.job;
  const stats = [
    ["Active jobs", active.length, BriefcaseBusiness, "jobs"],
    ["Applications", applicants.length, Users, "applicants"],
    ["Shortlisted", shortlist.length, Bookmark, "shortlist"],
    ["Invitations sent", sent.length, Send, "sent"],
  ];
  return (
    <MailProvider
      key={resetCount}
      c={c}
      api={api}
      live={live}
      Modal={Modal}
      profile={profile}
    >
      <section className="dash">
        <div className="dashhead">
          <div>
            <div className="orgline">
              <Building2 size={17} />
              {profile.company} <span>·</span> {profile.location}
              {!live && <span className="demo-tag">Sample data</span>}
            </div>
            <h2>Company dashboard</h2>
          </div>
          <div className="row">
            <MailSettings />
            {live && (
              <a className="btn outline" href="#recruiter">
                Edit company
              </a>
            )}
            <button
              className="btn primary"
              onClick={() => (live ? c.go("post") : open({ post: true }))}
            >
              <Plus />
              {live ? "Post a job" : "Try posting a job"}
            </button>
          </div>
        </div>
        <div className="dashnav">
          {Object.entries(tabs).map(([k, v]) => (
            <button aria-pressed={k === tab} key={k} onClick={() => change(k)}>
              {k === "ai" && <Sparkles size={16} />} {v}
            </button>
          ))}
        </div>
        {tab === "overview" && (
          <>
            <div className="stats">
              {stats.map(([label, value, Icon, page], i) => (
                <button key={page} onClick={() => change(page)}>
                  <span>
                    <small>{label}</small>
                    <b>{value}</b>
                  </span>
                  <i className={"tone" + i}>
                    <Icon size={21} />
                  </i>
                </button>
              ))}
            </div>
            <div className="aiprompt">
              <div className="row">
                <Sparkles size={25} />
                <span>
                  <b>AI resume review</b>
                  <small>
                    Compare skills, experience, pay and distance for a job.
                  </small>
                </span>
              </div>
              <button className="btn" onClick={() => change("ai")}>
                Compare resumes <ArrowRight />
              </button>
            </div>
            <div className="dashcols">
              <article className="dashpanel">
                <div className="panelhead">
                  <h3>Active jobs</h3>
                  <button onClick={() => change("jobs")}>
                    View all <ArrowRight size={16} />
                  </button>
                </div>
                {active.slice(0, 5).map(jobRow)}
                {!active.length && (
                  <p>
                    No active jobs. Post a role to start receiving applications.
                  </p>
                )}
              </article>
              <article className="dashpanel">
                <div className="panelhead">
                  <h3>Discover talent</h3>
                  <button onClick={() => change("talent")}>
                    View all <ArrowRight size={16} />
                  </button>
                </div>
                <TalentSearch
                  query={query}
                  setQuery={setQuery}
                  submit={() => change("talent")}
                />
                {active.length > 0 && (live || c.info.demo) && (
                  <button
                    className="quick-fit"
                    onClick={() => change("talent", active[0].id, true)}
                  >
                    <Sparkles size={15} /> Find best fit for {active[0].title}
                    <ArrowRight size={15} />
                  </button>
                )}
                {people.slice(0, 4).map((p) => personRow(p))}
                {!people.length && (
                  <p>
                    {query.q || query.years
                      ? "No profiles match this search."
                      : "No discoverable profiles yet."}
                  </p>
                )}
              </article>
            </div>
          </>
        )}
        {tab === "jobs" && (
          <article className="dashpanel posted-jobs">
            <h3>Job posts</h3>
            {live && (
              <p className="fine">
                Jobs, share links and application records expire 30 days after
                publication.
              </p>
            )}
            {justPublished && (
              <div className="new-opening">
                <div>
                  <b>{justPublished.title} is live</b>
                  <small>
                    Send the link so candidates can view the job and apply.
                  </small>
                </div>
                <JobLink job={justPublished} />
              </div>
            )}
            {posted.map(jobRow)}
            {!posted.length && <p>No job posts yet.</p>}
          </article>
        )}
        {tab === "sent" && (
          <>
            <EmailHistory />
            <article className="dashpanel">
              <h3>Sent invitations</h3>
              {sent.map((m) => (
                <div className="dashline" key={m.target}>
                  <Avatar name={m.name} />
                  <span>
                    <b>
                      {m.name} · {new Date(m.created).toLocaleDateString()}
                    </b>
                    <small className="pre">{m.message}</small>
                  </span>
                </div>
              ))}
              {!sent.length && <p>Invite a candidate from Find talent.</p>}
            </article>
          </>
        )}
        {["applicants", "shortlist", "talent"].includes(tab) && (
          <TalentBrowser
            key={tab + "-" + filter}
            tab={tab}
            live={live}
            api={api}
            posted={posted}
            applicants={applicants}
            shortlist={shortlist}
            people={people}
            query={query}
            setQuery={setQuery}
            move={move}
            offset={offset}
            initialJob={filter}
            auto={auto}
            personRow={personRow}
            open={open}
            say={c.say}
            supported={c.info.demo || live}
          />
        )}
        {tab === "ai" && (
          <Review
            Modal={Modal}
            Avatar={Avatar}
            c={c}
            api={api}
            live={live}
            jobs={posted}
            applicants={applicants}
            open={open}
            bookmark={bookmark}
            supported={c.info.demo || live}
          />
        )}
        {!live && (
          <p className="fine">
            {tab === "jobs"
              ? "Sample links are read-only. Publish a job from a recruiter account to accept applications."
              : "Interactive preview with fictional people and jobs. Changes stay in this tab."}{" "}
            <button
              className="accent"
              onClick={() => {
                update(initial);
                sessionStorage.removeItem("company-example");
                sessionStorage.removeItem("handpick-mail-preview");
                resetMail((n) => n + 1);
                change("overview");
              }}
            >
              Reset preview
            </button>
          </p>
        )}
        {popup && (
          <Modal close={close}>
            {person && (
              <>
                <div className="row">
                  <Avatar name={person.name} person={person} />
                  <b>{person.name}</b>
                  {bookmark(person)}
                </div>
                <h2>{person.role}</h2>
                <p>
                  {person.location}
                  {person.years != null
                    ? " · " + person.years + " years of experience"
                    : ""}
                </p>
                {!!person.expected && (
                  <p>
                    Expected monthly pay ·{" "}
                    {money(person.expected, person.currency)}
                  </p>
                )}
                <h3>Skills</h3>
                <p>{person.skills}</p>
                {person.experience && (
                  <>
                    <h3>Experience</h3>
                    <p>{person.experience}</p>
                  </>
                )}
                {live && (
                  <>
                    <LinkedInLink value={person.linkedin} />
                    <a className="email" href={"mailto:" + person.email}>
                      {person.email}
                    </a>
                    {!!person.hasFile && (
                      <a
                        className="row download"
                        href={"/api/file/" + person.id}
                      >
                        <Download size={18} />
                        Resume PDF
                      </a>
                    )}
                  </>
                )}
                {live && !person.visible ? (
                  <p className="hint">
                    This applicant has discovery turned off. Use their
                    application email to follow up.
                  </p>
                ) : invited(person) ? (
                  <p className="hint">Invitation sent</p>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const message =
                        e.currentTarget.elements.message.value.trim();
                      if (!message) return;
                      run(async () => {
                        if (live) {
                          await api("invite/" + person.id, { message });
                          await c.refresh();
                        } else
                          patch({
                            sent: [
                              {
                                target: person.id,
                                message,
                                created: Date.now(),
                                name: person.name,
                              },
                              ...sent,
                            ],
                          });
                        close();
                        c.say(
                          live
                            ? "Invitation sent."
                            : "Preview invitation recorded. No message was sent.",
                        );
                      });
                    }}
                  >
                    <label>
                      Invitation message
                      <textarea
                        rows={3}
                        maxLength={1200}
                        name="message"
                        required
                        placeholder="Introduce your team and describe the role."
                      />
                    </label>
                    <button className="btn fullbtn" disabled={c.busy}>
                      <Mail />
                      {live ? "Send invitation" : "Simulate invitation"}
                    </button>
                  </form>
                )}
              </>
            )}
            {job && (
              <>
                <h2>{job.title}</h2>
                <p>
                  {job.location} · {job.mode} · {job.type}
                </p>
                <p className="pre">{job.description}</p>
                <b>{job.skills}</b>
                {!!job.active && <JobLink job={job} />}
                <button
                  className="btn fullbtn"
                  onClick={() => change("applicants", job.id)}
                >
                  Review applicants <ArrowRight />
                </button>
                {!!job.active && (
                  <button
                    className="btn outline fullbtn"
                    onClick={() => {
                      close();
                      c.show({
                        kind: "confirm",
                        title: "Close this job?",
                        text: "It will no longer accept new applications.",
                        action: async () => {
                          if (live) {
                            await api("jobs/" + job.id + "/close", {});
                            await c.refresh();
                          } else
                            patch({
                              posted: posted.map((j) =>
                                j.id === job.id ? { ...j, active: 0 } : j,
                              ),
                            });
                        },
                      });
                    }}
                  >
                    Close job
                  </button>
                )}
              </>
            )}
            {popup.post && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const b = Object.fromEntries(new FormData(e.currentTarget));
                  patch({
                    posted: [
                      {
                        ...b,
                        id: Date.now(),
                        active: 1,
                        company: profile.company,
                        type: "Full-time",
                      },
                      ...posted,
                    ],
                  });
                  change("jobs");
                }}
              >
                <h2>Preview a job post</h2>
                <p>This example will only appear in your dashboard preview.</p>
                <label>
                  Job title
                  <input required name="title" maxLength={100} />
                </label>
                <label>
                  Location
                  <input
                    required
                    name="location"
                    maxLength={120}
                    defaultValue="Colombo"
                  />
                </label>
                <label>
                  Workplace
                  <select name="mode">
                    <option>Hybrid</option>
                    <option>Remote</option>
                    <option>On-site</option>
                  </select>
                </label>
                <label>
                  Skills
                  <input name="skills" maxLength={400} required />
                </label>
                <label>
                  Description
                  <textarea name="description" maxLength={5000} required />
                </label>
                <JobCriteria />
                <button className="btn fullbtn">Add preview job</button>
              </form>
            )}
            {error && (
              <p role="alert" className="hint">
                {error}
              </p>
            )}
          </Modal>
        )}
      </section>
    </MailProvider>
  );
}
