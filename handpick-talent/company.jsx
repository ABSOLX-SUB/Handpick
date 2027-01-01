import { JobLink } from "../job-links.jsx";
import {CareerSections} from "../digital-resume.jsx";
import Review from "./cv-review.jsx";
import React, { useState, useEffect, useRef } from "react";
import {
  BadgeCheck,
  Bookmark,
  BriefcaseBusiness,
  Mail,
  Search,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import { DataPager } from "../pagination.jsx";
import { candidates, roles, initial, demoCompany } from "../company-sample.js";
import "../company.css";
import { MailProvider, EmailHistory } from "./outreach.jsx";
import { TalentBrowser, TalentSearch, JobCriteria } from "./talent-ui.jsx";
import { parseSearch, matchesSearch, money } from "../talent.js";
import Workspace, { tabs } from "./workspace.jsx";
import Interviews from "./meetings.jsx";
import JobTable from "./job-table.jsx";
import Post from "./post.jsx";
import LinkedInPosts, { LinkedInIcon } from "./linkedin.jsx";
import { linkedInDraft } from "../linkedin-text.js";
import { SampleFace } from "./showcase.jsx";
import { photoURL } from "../profile-details.js";
import { LinkedInLink } from "../profile-details.jsx";
import {
  ApplicantPipelinePanel,
  EmployerVerificationBanner,
  StatusPill,
} from "./pipeline-controls.jsx";
function Avatar({ name, person }) {
  if (/^sample\d+$/.test(person?.id))
    return <SampleFace index={Number(person.id.slice(6))} />;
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
  const [guest, setGuest] = useState(null);
  const [directory, fill] = useState([]),
    [query, setSearch] = useState({ q: "", years: "" }),
    [sentSearch, setSentSearch] = useState(""),
    [sentPageSize, setSentPageSize] = useState(10),
    [sentOffset, setSentOffset] = useState(0),
    [auto, startAI] = useState(false),
    [offset, move] = useState(0),
    [popup, open] = useState(null),
    [error, setError] = useState("");
  const params = new URLSearchParams(c.route.split("?")[1]);
  const filter = params.get("job") || "";
  const stageParam = params.get("stage") || "all";
  const tab =
    c.route === "post"
      ? "post"
      : Object.hasOwn(tabs, params.get("tab"))
        ? params.get("tab")
        : "overview";
  const prevTab = useRef(tab);
  useEffect(() => {
    if (prevTab.current !== tab) {
      prevTab.current = tab;
      if (live && tab === "post" && c.u?.plan?.jobs != null)
        c.refresh().catch(() => {});
    }
  }, [live, tab]);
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
  const published = params.get("published");
  const justPublished = published && active.find(
    (j) => (live ? j.shareKey : String(j.id)) === published,
  );
  const saved = (p) => shortlist.some((x) => x.id === p.id);
  const invited = (p) => sent.find((x) => x.target === p.id);
  const close = () => {
    open(null);
    setError("");
  };
  const change = (page, job = "", ai = false, stage = "") => {
    close();
    startAI(ai);
    if (!(tab === "overview" && page === "talent"))
      setSearch({ q: "", years: "" });
    move(0);
    c.go(
      "company?tab=" +
        page +
        (job ? "&job=" + encodeURIComponent(job) : "") +
        (stage ? "&stage=" + encodeURIComponent(stage) : ""),
    );
  };
  const patch = (values) => {
    const next = { ...preview, ...values };
    update(next);
    sessionStorage.setItem("company-example", JSON.stringify(next));
  };
  const saveLinkedInDraft = async (job, body) => {
    if (live) {
      await api("jobs/" + job.id + "/linkedin-draft", { body });
      await c.refresh();
    } else {
      patch({ posted: posted.map((j) => j.id === job.id ? { ...j, linkedinDraft: body } : j) });
    }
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
              await api("shortlist/" + p.id, {
                remove: saved(p),
                ...(p.job ? { jobId: p.job } : {}),
              });
              await c.refresh();
              c.say(
                saved(p)
                  ? "Removed from shortlist."
                  : p.job
                    ? "Candidate shortlisted and notified."
                    : "Candidate added to shortlist.",
              );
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
  const table = (
    <JobTable
      key={params.get("status")}
      initialStatus={params.get("status") === "active" ? "active" : "all"}
      jobs={posted}
      applicants={applicants}
      shortlist={shortlist}
      open={open}
      change={change}
      overview={tab === "overview"}
      canCompare={live || c.info.demo}
    />
  );
  const person = popup?.person,
    job = popup?.job;
  const offerCount = applicants.filter(
    (p) =>
      p.offerStatus === "pending" ||
      p.offerStatus === "accepted" ||
      p.status === "offer",
  ).length;
  const stats = [
    ["Active jobs", active.length, BriefcaseBusiness, "jobs"],
    ["Applications", applicants.length, Users, "applicants"],
    ["Offers", offerCount, BadgeCheck, "offers"],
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
      <Workspace
        c={c}
        profile={profile}
        tab={tab}
        change={change}
        createJob={() => (live ? c.go("post") : open({ post: true }))}
      >
        {tab === "post" && <Post c={c} />}
        {tab === "linkedin" && (
          <LinkedInPosts key={filter} c={c} jobs={active} selected={filter} demo={!live || c.info.demo}
            onSave={saveLinkedInDraft}
            connection={params.get("connection")} onCreate={() => live ? c.go("post") : open({post:true})} />
        )}
        {tab === "overview" && (
          <>
            {live && (
              <EmployerVerificationBanner c={c} api={api} profile={profile} />
            )}
            <div className="work-stats">
              {stats.map(([label, value, Icon, page], i) => (
                <button
                  key={page}
                  onClick={() =>
                    page === "jobs"
                      ? c.go("company?tab=jobs&status=active")
                      : page === "offers"
                        ? change("applicants", "", false, "offer")
                        : change(page)
                  }
                >
                  <i className={"tone" + i}>
                    <Icon size={21} />
                  </i>
                  <span>
                    <small>{label}</small>
                    <b>{value}</b>
                  </span>
                </button>
              ))}
            </div>
            {table}
            <div className="work-lower">
              <article className="dashpanel">
                <div className="panelhead">
                  <h3>Discover talent</h3>
                  <button onClick={() => change("talent")}>
                    View all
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
              <article className="dashpanel">
                <div className="panelhead">
                  <h3>Applicants</h3>
                  <button onClick={() => change("applicants")}>
                    View all
                  </button>
                </div>
                <div className="work-review">
                  <Sparkles size={22} />
                  <div>
                    <b>AI resume review</b>
                    <small>Check how each CV matches the role.</small>
                  </div>
                  <button className="btn" onClick={() => change("ai")}>
                    Compare resumes
                  </button>
                </div>
                {applicants.slice(0, 5).map((p) => personRow(p))}
                {!applicants.length && (
                  <p>
                    New applicants will appear here when they apply on Handpick.
                  </p>
                )}
              </article>
            </div>
          </>
        )}
        {tab === "jobs" && (
          <>
            {justPublished && (
              <>
                <div className="new-opening">
                  <div>
                    <b>{justPublished.title} {live ? "is live" : "preview created"}</b>
                    <small>
                      {live ? "Share the job link or review the LinkedIn post below." : "This sample job and its LinkedIn post are private to this tab."}
                    </small>
                  </div>
                  <JobLink job={justPublished} />
                </div>
                <LinkedInPosts
                  key={published}
                  c={c}
                  jobs={active}
                  selected={String(justPublished.id)}
                  demo={!live || c.info.demo}
                  fresh
                  onSave={saveLinkedInDraft}
                  onDone={() => change("jobs")}
                />
              </>
            )}
            {table}
            {live && (
              <p className="fine">
                Jobs, share links and application records expire 30 days after
                publication.
              </p>
            )}
          </>
        )}
        {tab === "sent" && (
          <>
            <EmailHistory />
            {(() => {
              const sq = sentSearch.trim().toLowerCase();
              const filteredSent = sq
                ? sent.filter((m) =>
                    [m.name, m.message].some((v) =>
                      String(v || "").toLowerCase().includes(sq),
                    ),
                  )
                : sent;
              const safeSentOffset =
                sentOffset >= filteredSent.length ? 0 : sentOffset;
              const shownSent = filteredSent.slice(
                safeSentOffset,
                safeSentOffset + sentPageSize,
              );
              return (
                <article className="dashpanel">
                  <div className="panelhead hp-sent-head">
                    <h3>Sent invitations ({filteredSent.length})</h3>
                    {sent.length > 0 && (
                      <label className="hp-inline-search">
                        <Search size={15} aria-hidden="true" />
                        <input
                          type="search"
                          aria-label="Search sent invitations"
                          placeholder="Search invitations…"
                          value={sentSearch}
                          onChange={(e) => {
                            setSentSearch(e.target.value);
                            setSentOffset(0);
                          }}
                        />
                      </label>
                    )}
                  </div>
                  {shownSent.map((m) => (
                    <div className="dashline" key={m.target + "-" + m.created}>
                      <Avatar name={m.name} />
                      <span>
                        <b>
                          {m.name} · {new Date(m.created).toLocaleDateString()}
                        </b>
                        <small className="pre">{m.message}</small>
                      </span>
                    </div>
                  ))}
                  {!shownSent.length && (
                    <p>
                      {sent.length
                        ? "No sent invitations match your search."
                        : "Invite a candidate from Find talent."}
                    </p>
                  )}
                  <DataPager
                    total={filteredSent.length}
                    limit={sentPageSize}
                    offset={safeSentOffset}
                    onPageChange={setSentOffset}
                    onLimitChange={(next) => {
                      setSentPageSize(next);
                      setSentOffset(0);
                    }}
                    pageSizes={[10, 25, 50]}
                    itemLabel="invitations"
                  />
                </article>
              );
            })()}
          </>
        )}
        {["applicants", "shortlist", "talent"].includes(tab) && (
          <TalentBrowser
            key={tab + "-" + filter + "-" + stageParam}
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
            initialStage={stageParam}
            auto={auto}
            personRow={personRow}
            bookmark={bookmark}
            open={open}
            say={c.say}
            supported={c.info.demo || live}
          />
        )}
        {tab === "interviews" && (
          <Interviews
            live={live}
            c={c}
            jobs={posted}
            people={[...applicants, ...shortlist]}
            guest={guest}
            clearGuest={() => setGuest(null)}
          />
        )}
        {tab === "ai" && (
          <Review
            key={filter}
            initialJob={filter}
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
        {!live && tab !== "interviews" && (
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
                sessionStorage.removeItem("hp-linkedin-preview");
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
                    <CareerSections person={person}/>
                    <LinkedInLink value={person.linkedin} />
                    <a className="email" href={"mailto:" + person.email}>
                      {person.email}
                    </a>
                    {!!person.hasFile && (
                      <a
                        className="row download"
                        href={"/api/file/" + person.id}
                      >
                        Resume PDF
                      </a>
                    )}
                  </>
                )}
                {live && !!person.job && (
                  <ApplicantPipelinePanel
                    c={c}
                    api={api}
                    person={person}
                    job={posted.find((j) => j.id === person.job)}
                    onSchedule={() => {
                      setGuest({
                        ...person,
                        jobId: person.job,
                        candidateUid: person.id,
                      });
                      close();
                      c.go("company?tab=interviews&mode=call");
                    }}
                  />
                )}
                {(live || c.info.demo) && (
                  <button
                    className="btn outline fullbtn"
                    onClick={() => {
                      setGuest({
                        ...person,
                        ...(person.job ? { jobId: person.job } : {}),
                        candidateUid: person.id,
                      });
                      close();
                      c.go("company?tab=interviews&mode=call");
                    }}
                  >
                    Schedule interview
                  </button>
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
                            ? "Invitation sent to their Handpick inbox."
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
                {!!job.active && (
                  <button className="li-job-action" onClick={() => change("linkedin",job.id)}>
                    <LinkedInIcon size={17} /> Post or schedule on LinkedIn
                  </button>
                )}
                {!!job.active && (live || c.info.demo) && (
                  <button
                    className="btn primary fullbtn"
                    onClick={() => change("interviews", job.id)}
                  >
                    Create AI interview <Sparkles size={17} />
                  </button>
                )}
                <button
                  className="btn fullbtn"
                  onClick={() => change("applicants", job.id)}
                >
                  Review applicants
                </button>
                {!!job.active && (
                  <button
                    className="btn outline fullbtn"
                    onClick={() => {
                      close();
                      c.show({
                        kind: "confirm",
                        title: "Close this job?",
                        text: "Applications will close and any scheduled LinkedIn post for this job will be cancelled.",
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
                  const job = {
                    ...b,
                    id: Date.now(),
                    active: 1,
                    company: profile.company,
                    type: "Full-time",
                  };
                  patch({ posted: [{ ...job, linkedinDraft: linkedInDraft(job) }, ...posted] });
                  close();
                  c.go("company?tab=jobs&published=" + job.id);
                }}
              >
                <h2>Preview a job post</h2>
                <p>Handpick will also create a LinkedIn draft. Both stay in this preview.</p>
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
      </Workspace>
    </MailProvider>
  );
}
