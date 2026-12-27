import React, { useState, useEffect } from "react";
import { Star, Search, Flag, MapPin, Pencil } from "lucide-react";
import { JobBadge } from "./job-badge.jsx";

const measures = {
  balance: "Work-life balance",
  pay: "Pay and benefits",
  growth: "Career growth",
  management: "Management",
};
function Breakdown({ reviews }) {
  const ratings = Object.entries(measures).flatMap(([key, label]) => {
    const scores = reviews.map((r) => r[key]).filter(Boolean);
    if (!scores.length) return [];
    const value = scores.reduce((n, s) => n + s, 0) / scores.length;
    return [
      <div className="scoreline" key={key}>
        <span>
          {label} <small>({scores.length})</small>
        </span>
        <meter value={value} min="0" max="5" aria-label={label} />
        <b>{value.toFixed(1)}</b>
      </div>,
    ];
  });
  return ratings.length ? (
    <article className="dashpanel">
      <h3>Ratings by category</h3>
      {ratings}
    </article>
  ) : null;
}
function CompanyOverview({ data, api }) {
  const [about, show] = useState("");
  const [expanded, more] = useState(false);
  const post = data.jobs.find(
    (j) =>
      j.sourceKey &&
      (!j.applyUrl ||
        j.applyUrl.startsWith("https://jobs.smartrecruiters.com/")),
  );
  useEffect(() => {
    let current = true;
    if (post)
      api("job/" + post.id + "/details")
        .then((d) => {
          const section = d.sections?.find(
            (s) => s.title === "About the company",
          );
          if (current && section) show(section.text);
        })
        .catch(() => {});
    return () => {
      current = false;
    };
  }, [post?.id]);
  if (!about && !data.workplaces?.length) return null;
  return (
    <article className="dashpanel employer-about">
      <h3>About {data.company}</h3>
      {about && (
        <>
          <p className="pre">
            {expanded || about.length <= 330
              ? about
              : about.slice(0, 330).replace(/\s+\S*$/, "") + "…"}
          </p>
          <div className="panelhead">
            {post.applyUrl && (
              <a href={post.applyUrl} target="_blank" rel="noreferrer">
                Source listing
              </a>
            )}
            {about.length > 330 && (
              <button
                className="accent"
                aria-expanded={expanded}
                onClick={() => more((v) => !v)}
              >
                {expanded ? "Show less" : "Read more"}
              </button>
            )}
          </div>
        </>
      )}
      {!!data.workplaces?.length && (
        <div className="row">
          <b>Open roles</b>
          {data.workplaces.map((m) => (
            <span className="tag" key={m.mode}>
              {m.mode === "See listing" ? "Workplace unspecified" : m.mode} ·{" "}
              {m.n.toLocaleString()}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
export const companyLink = (name) =>
  "#companies?name=" + encodeURIComponent(name);
function Rating({ company }) {
  return (
    <span className="rating">
      <Star size={16} fill="currentColor" />
      {company.reviews
        ? company.score.toFixed(1) +
          " · " +
          company.reviews +
          " review" +
          (company.reviews === 1 ? "" : "s")
        : "No reviews yet"}
    </span>
  );
}
export default function Companies({ c, api, Modal }) {
  const name = new URLSearchParams(c.route.split("?")[1]).get("name");
  const [data, fill] = useState(null),
    [text, search] = useState(""),
    [limit, setLimit] = useState(36),
    [editor, edit] = useState(null),
    [error, say] = useState(""),
    [rev, reload] = useState(0);
  const close = () => {
    say("");
    edit(null);
  };
  useEffect(() => {
    let ok = true;
    api(name ? "company?name=" + encodeURIComponent(name) : "companies")
      .then((d) => ok && fill(d))
      .catch((e) => {
        if (ok) {
          say(e.message);
          fill(null);
        }
      });
    return () => {
      ok = false;
    };
  }, [name, rev, c.u?.id]);
  function update(url, body, message) {
    c.run(async () => {
      try {
        await api(url, body);
        close();
        reload((n) => n + 1);
        c.say(message);
      } catch (e) {
        say(e.message);
      }
    });
  }
  if (!data)
    return (
      <section className="companies">
        <p>{error || "Loading companies…"}</p>
        <a href="#companies">Browse companies</a>
      </section>
    );
  if (!name) {
    const shown = data.filter((d) =>
      d.company.toLowerCase().includes(text.toLowerCase()),
    );
    return (
      <section className="companies">
        <h2>Company reviews</h2>
        <p>
          Explore hiring locations, open roles and experiences shared by
          employees.
        </p>
        <div className="search">
          <label>
            <Search />
            <input
              type="search"
              name="company-search"
              value={text}
              onChange={(e) => {
                search(e.target.value);
                setLimit(36);
              }}
              placeholder="Search companies"
              aria-label="Search companies"
            />
          </label>
        </div>
        <div className="jobgrid">
          {shown.slice(0, limit).map((d) => (
            <a
              key={d.company}
              className="companytile dashpanel"
              href={companyLink(d.company)}
            >
              <div className="row">
                <JobBadge job={d} />
                <h3>{d.company}</h3>
              </div>
              <Rating company={d} />
              <div className="panelhead">
                <span>
                  {d.openings.toLocaleString()} open{" "}
                  {d.openings === 1 ? "job" : "jobs"}
                </span>
              </div>
            </a>
          ))}
        </div>
        {shown.length > limit && (
          <div className="more-jobs">
            <button
              className="btn outline"
              onClick={() => setLimit((n) => n + 36)}
            >
              Show more companies
            </button>
            <small aria-live="polite">
              Showing {Math.min(limit, shown.length)} of{" "}
              {shown.length.toLocaleString()} companies
            </small>
          </div>
        )}
        {!shown.length && <p>No companies found.</p>}
      </section>
    );
  }
  const own = data.reviewsList.find((r) => r.mine);
  const write = () => (c.u ? edit(own || {}) : c.login(c.route));
  return (
    <section className="companies">
      <a className="backlink" href="#companies">
        All companies
      </a>
      <div className="dashhead">
        <div className="row">
          <JobBadge job={data} />
          <div>
            <h2>{data.company}</h2>
            <Rating company={data} />
          </div>
        </div>
        <button className="btn primary" onClick={write}>
          <Pencil />
          {own ? "Edit my review" : "Write a review"}
        </button>
      </div>
      <div className="dashcols">
        <div>
          <CompanyOverview data={data} api={api} />
          <div className="panelhead">
            <h3>Employee reviews</h3>
            {!!data.reviews && <b>{data.recommended}% recommend</b>}
          </div>
          <Breakdown reviews={data.reviewsList} />
          {!data.reviews && (
            <article className="dashpanel no-reviews">
              <Star size={30} />
              <h3>Be the first to review {data.company}</h3>
              <p>What would you want to know before starting a job here?</p>
              <button className="btn outline" onClick={write}>
                Share your experience
              </button>
            </article>
          )}
          {data.reviewsList.map((r) => (
            <article key={r.id} className="dashpanel review-card">
              <div className="panelhead">
                <span
                  className="starscore"
                  aria-label={r.rating + " out of 5 stars"}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      size={18}
                      fill={n <= r.rating ? "currentColor" : "none"}
                    />
                  ))}
                </span>
                <small>{new Date(r.updated).toLocaleDateString()}</small>
              </div>
              <h3>{r.title}</h3>
              <p>
                {r.role} · {r.employment}
                {!!r.mine && " · Your review"}
              </p>
              {[
                ["Pros", r.pros],
                ["Cons", r.cons],
                ["Advice to management", r.advice],
              ].map(([k, v]) =>
                v ? (
                  <div key={k}>
                    <b>{k}</b>
                    <p className="pre">{v}</p>
                  </div>
                ) : null,
              )}
              <div className="panelhead">
                <small>
                  {r.recommend
                    ? "Recommends this company"
                    : "Does not recommend"}
                </small>
                {r.mine ? (
                  <button onClick={() => edit({ remove: r.id })}>
                    Delete review
                  </button>
                ) : (
                  <button
                    disabled={!!r.flagged}
                    onClick={() =>
                      c.u ? edit({ flag: r.id }) : c.login(c.route)
                    }
                  >
                    <Flag size={14} />
                    {r.flagged ? "Reported" : "Report"}
                  </button>
                )}
              </div>
            </article>
          ))}
          <p className="fine">
            Reviews reflect individual experiences. Handpick has not verified
            employment.
          </p>
        </div>
        <aside>
          <article className="dashpanel">
            <h3>Hiring locations</h3>
            {data.locations.map((l) => (
              <div className="dashline" key={l.location}>
                <MapPin size={16} />
                <span>{l.location}</span>
                <b>{l.n}</b>
              </div>
            ))}
            {!data.locations.length && <p>No jobs open.</p>}
          </article>
          <article className="dashpanel">
            <div className="panelhead">
              <h3>Open jobs · {data.openings.toLocaleString()}</h3>
              {c.u ? (
                <a href={"#jobs?company=" + encodeURIComponent(name)}>
                  View all
                </a>
              ) : (
                <button
                  className="accent"
                  onClick={() =>
                    c.login("jobs?company=" + encodeURIComponent(name))
                  }
                >
                  Log in to view jobs
                </button>
              )}
            </div>
            {c.u &&
              data.jobs.map((j) => (
                <button
                  key={j.id}
                  className="dashline"
                  onClick={() => c.show({ kind: "job", job: j })}
                >
                  <span>
                    <b>{j.title}</b>
                    <small>
                      {j.location} · {j.mode}
                    </small>
                  </span>
                </button>
              ))}
          </article>
        </aside>
      </div>
      {error && !editor && <p role="alert">{error}</p>}
      {editor && (
        <Modal close={close}>
          {editor.remove ? (
            <>
              <h2>Delete your review?</h2>
              <p>
                This removes your rating and comments from the company page.
              </p>
              <button
                className="btn"
                onClick={() =>
                  update(
                    "review",
                    { company: name, remove: true },
                    "Review deleted.",
                  )
                }
              >
                Delete review
              </button>
            </>
          ) : editor.flag ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                update(
                  "report-review",
                  {
                    id: editor.flag,
                    reason: e.currentTarget.elements.reason.value,
                  },
                  "Report recorded for review.",
                );
              }}
            >
              <h2>Report a review</h2>
              <label>
                Reason
                <textarea name="reason" required maxLength={400} />
              </label>
              <button className="btn fullbtn">Submit report</button>
            </form>
          ) : (
            <form
              className="review-editor"
              onSubmit={(e) => {
                e.preventDefault();
                const b = Object.fromEntries(new FormData(e.currentTarget));
                update(
                  "review",
                  {
                    ...b,
                    rating: editor.rating,
                    company: name,
                    confirmed: !!b.confirmed,
                    recommend: b.recommend === "yes",
                  },
                  "Review published.",
                );
              }}
            >
              <h2>Review {data.company}</h2>
              <p>
                Your name and email stay private. Your role and comments will be
                public. Leave out personal names and confidential information.
              </p>
              <fieldset>
                <legend>Overall rating</legend>
                <div className="ratebuttons">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      type="button"
                      aria-label={n + (n === 1 ? " star" : " stars")}
                      key={n}
                      aria-pressed={editor.rating === n}
                      onClick={() => edit({ ...editor, rating: n })}
                    >
                      <Star
                        fill={n <= editor.rating ? "currentColor" : "none"}
                      />
                    </button>
                  ))}
                </div>
              </fieldset>
              <details
                className="category-editor"
                open={Object.keys(measures).some((k) => editor[k]) || undefined}
              >
                <summary>Rate workplace categories (optional)</summary>
                {Object.entries(measures).map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <select name={key} defaultValue={editor[key] || ""}>
                      <option value="">Skip</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n} / 5
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </details>

              <label>
                Your role
                <input
                  required
                  placeholder="e.g. Engineer or team member"
                  name="role"
                  defaultValue={editor.role}
                  maxLength={80}
                />
              </label>
              <label>
                Employment
                <select name="employment" defaultValue={editor.employment}>
                  <option>Current employee</option>
                  <option>Former employee</option>
                </select>
              </label>
              <label>
                Review title
                <input
                  name="title"
                  maxLength={100}
                  defaultValue={editor.title}
                  required
                />
              </label>
              {[
                ["pros", "Pros"],
                ["cons", "Cons"],
                ["advice", "Advice to management (optional)"],
              ].map(([k, v]) => (
                <label key={k}>
                  {v}
                  <textarea
                    rows="3"
                    maxLength={k === "advice" ? 1000 : 1800}
                    name={k}
                    defaultValue={editor[k]}
                    required={k !== "advice"}
                  />
                </label>
              ))}
              <label>
                Would you recommend this company?
                <select
                  name="recommend"
                  required
                  defaultValue={
                    editor.id ? (editor.recommend ? "yes" : "no") : ""
                  }
                >
                  <option value="">Choose an answer</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </label>
              <label className="consent">
                <input required type="checkbox" name="confirmed" />I worked here
                and this review reflects my own experience.
              </label>
              <button
                className="btn fullbtn"
                disabled={!editor.rating || c.busy}
              >
                Publish review
              </button>
            </form>
          )}
          {error && (
            <p className="hint" role="alert">
              {error}
            </p>
          )}
        </Modal>
      )}
    </section>
  );
}
