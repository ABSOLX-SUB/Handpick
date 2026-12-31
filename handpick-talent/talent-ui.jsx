import React, { useState, useEffect } from "react";
import {
  Search,
  SlidersHorizontal,
  Sparkles,
  MapPin,
  CheckCircle2,
  MinusCircle,
  HelpCircle,
  X,
} from "lucide-react";
import {
  parseSearch,
  matchesSearch,
  topFit,
  money,
  currencies,
} from "../talent.js";
import { EmailCandidate, QuickEmail } from "./outreach.jsx";
import { candidates } from "../company-sample.js";
import { STAGE_META, StatusPill } from "./pipeline-controls.jsx";

export const defaults = (j) => ({
  minYears: j?.minYears ?? "",
  budget: j?.budget ?? "",
  currency: j?.currency || "LKR",
  radius: j?.mode === "Remote" ? "" : (j?.radius ?? ""),
});
export function JobCriteria({ job }) {
  return (
    <fieldset className="fit-fields full">
      <legend>
        {job ? "Match preferences" : "Matching criteria (optional)"}
      </legend>
      <div>
        <label>
          Minimum years
          <input
            type="number"
            min="0"
            max="80"
            name="minYears"
            defaultValue={job?.minYears ?? ""}
            placeholder="Any"
          />
        </label>
        <label>
          Monthly budget
          <input
            type="number"
            min="1"
            max="1000000000"
            name="budget"
            defaultValue={job?.budget ?? ""}
            placeholder="Maximum"
          />
        </label>
        <label>
          Currency
          <select name="currency" defaultValue={job?.currency || "LKR"}>
            {currencies.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        {job?.mode !== "Remote" && (
          <label>
            Radius (km)
            <input
              type="number"
              min="1"
              max="1000"
              name="radius"
              defaultValue={job?.radius ?? ""}
              placeholder="Any"
            />
          </label>
        )}
      </div>
      <small>
        {job
          ? "These preferences apply to this comparison only."
          : "These details appear on the posting. Use the same pay range as the listing."}{" "}
        Distance is ignored for remote jobs.
      </small>
    </fieldset>
  );
}
export function TalentSearch({ query, setQuery, submit }) {
  return (
    <form
      className="talent-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        submit?.();
      }}
    >
      <label>
        <Search size={18} />
        <input
          type="search"
          name="q"
          aria-label="Search candidates"
          placeholder="Role, skill, experience or city"
          value={query.q}
          maxLength={140}
          onChange={(e) => setQuery({ ...query, q: e.target.value })}
        />
      </label>
      <select
        name="years"
        value={query.years}
        aria-label="Minimum experience"
        onChange={(e) => setQuery({ ...query, years: e.target.value })}
      >
        <option value="">Any experience</option>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20].map((y) => (
          <option value={y} key={y}>
            {y}+ {y === 1 ? "year" : "years"}
          </option>
        ))}
      </select>
      {submit && (
        <button className="btn" aria-label="View matching candidates">
          <Search size={18} />
        </button>
      )}
    </form>
  );
}
export function requestFit(api, live, job, pool, prefs = defaults(job)) {
  return api(live ? "match" : "demo-match", {
    job: job.id,
    pool,
    prefs,
    ...(!live && {
      skills: job.skills,
      location: job.location,
      mode: job.mode,
    }),
  });
}
export function Evidence({ row }) {
  return (
    <div className="fit-lines">
      {row.evidence?.map((e, i) => {
        const Icon =
          e.ok == null ? HelpCircle : e.ok ? CheckCircle2 : MinusCircle;
        return (
          <div
            className={e.ok == null ? "unknown" : e.ok ? "yes" : "check"}
            key={i}
          >
            <Icon
              aria-label={
                e.ok == null
                  ? "Unknown"
                  : e.ok
                    ? "Meets preference"
                    : "Outside preference"
              }
              size={15}
            />
            <span>{e.label}</span>
            <small>{e.target}</small>
          </div>
        );
      })}
    </div>
  );
}
export function FitNote({ ai }) {
  return (
    <details className="fit-note">
      <summary>How matches work</summary>
      <p>
        We compare the recognized skills in the job with the profile and
        readable resume text. A best-fit badge requires a direct match on at
        least half of those skills. Direct skill matches come first. Ties are
        ordered by how many experience, pay and distance preferences are met,
        then by related skills identified by AI.{" "}
        {ai?.read > 0 &&
          "OpenAI looked for evidence in " +
            ai.read +
            " of these profiles, and Handpick kept only quotes found in the resume. Between equal matches, skills shown in described work come first. Profiles marked Basic match use keywords only. "}
        Meeting a threshold
        counts once. Higher experience or a lower salary does not add points.
        Missing information and different currencies cannot confirm a
        preference.
      </p>
      <p>
        Distances are approximate straight lines between city centers using{" "}
        <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
          GeoNames
        </a>{" "}
        data. They do not measure travel time. Verify work history, salary
        expectations and availability with the candidate before deciding.
      </p>
    </details>
  );
}
export function TalentBrowser({
  tab,
  live,
  api,
  posted,
  applicants,
  shortlist,
  people,
  query,
  setQuery,
  offset,
  move,
  initialJob,
  auto,
  personRow,
  open,
  say,
  supported,
}) {
  const directory = tab === "talent",
    applied = tab === "applicants",
    saved = tab === "shortlist";
  const [jobId, select] = useState(
    initialJob ||
      (directory || posted.length === 1
        ? String(posted.find((j) => j.active)?.id || posted[0]?.id || "")
        : ""),
  );
  const [stageFilter, setStageFilter] = useState("all");
  const job = posted.find((j) => j.id === Number(jobId));
  const [results, show] = useState(null),
    [busy, wait] = useState(false),
    [prefs, changePrefs] = useState(defaults(job)),
    [settings, toggle] = useState(false),
    [error, fail] = useState("");
  async function match(options = prefs) {
    if (!job || busy || !supported) return;
    wait(true);
    fail("");
    show(null);
    move(0);
    try {
      show(
        await requestFit(
          api,
          live,
          job,
          directory ? "directory" : "applicants",
          options,
        ),
      );
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if ((auto || (!live && applied)) && job && supported) match();
  }, [jobId, supported]);
  const filters = parseSearch(query.q, query.years);
  const pool = saved
    ? shortlist
    : applied
      ? applicants.filter(
          (p) =>
            (!job || p.job === job.id) &&
            (stageFilter === "all" || (p.status || "applied") === stageFilter),
        )
      : people;
  const ranked = results?.requirements?.length > 0;
  const rows = ranked
    ? results.rows.filter((p) => matchesSearch(p, filters))
    : directory
      ? pool
      : pool.filter((p) => matchesSearch(p, filters));
  const best = ranked && topFit(rows[0], rows[0]) ? rows[0] : null;
  const ties = best ? rows.filter((x) => topFit(x, best)).length : 0;
  const paged = directory || ranked;
  const start = ranked ? offset : 0;
  const shown = paged ? rows.slice(start, start + 12) : rows;
  const activeQuery = query.q || query.years;
  const review = async (p) => {
    if (!live) return open({ person: candidates.find((x) => x.id === p.id) });
    const applicant =
      applied && applicants.find((a) => a.id === p.id && a.job === job?.id);
    if (applicant || p.email) return open({ person: applicant || p });
    try {
      open({ person: await api("candidate/" + encodeURIComponent(p.id)) });
    } catch (e) {
      say(e.message);
    }
  };
  return (
    <>
      <div className="talent-bar">
        {!saved && (
          <select
            name="job"
            aria-label="Filter by job"
            value={jobId}
            disabled={busy}
            onChange={(e) => {
              select(e.target.value);
              show(null);
              fail("");
              move(0);
              changePrefs(
                defaults(posted.find((j) => j.id === Number(e.target.value))),
              );
            }}
          >
            <option value="">
              {directory ? "Choose a job for AI" : "All jobs"}
            </option>
            {posted.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
                {j.active ? "" : " (closed)"}
              </option>
            ))}
          </select>
        )}
        {applied && (
          <select
            name="stage"
            aria-label="Filter by stage"
            value={stageFilter}
            onChange={(e) => {
              setStageFilter(e.target.value);
              move(0);
            }}
          >
            <option value="all">All stages</option>
            {Object.entries(STAGE_META).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
        )}
        <TalentSearch query={query} setQuery={setQuery} />
        {!saved && job && supported && (
          <div className="fit-actions">
            <button
              className="icon settings"
              aria-label="Match preferences"
              title="Match preferences"
              aria-expanded={settings}
              onClick={() => toggle(!settings)}
            >
              <SlidersHorizontal size={19} />
            </button>
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => match()}
            >
              <Sparkles />
              {busy
                ? "Comparing…"
                : ranked
                  ? "Refresh matches"
                  : "Find best fit"}
            </button>
          </div>
        )}
      </div>
      {!saved && job && settings && (
        <form
          key={job.id}
          className="fit-options"
          onSubmit={(e) => {
            e.preventDefault();
            const options = Object.fromEntries(new FormData(e.currentTarget));
            changePrefs(options);
            toggle(false);
            match(options);
          }}
        >
          <JobCriteria job={{ ...job, ...prefs }} />
          <button disabled={busy} className="btn">
            Apply and compare
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {!saved && !job && (
        <p>
          {posted.length
            ? "Select a job to compare candidates."
            : "Add a job to compare candidates with its requirements."}
        </p>
      )}
      {results && !ranked && (
        <p className="hint">
          No recognized skills in this job. Review the profiles manually.
        </p>
      )}
      <div className="fit-context" aria-live="polite">
        <div>
          {ranked ? (
            <>
              <span>
                <Sparkles size={17} /> {rows.length}{" "}
                {rows.length === 1 ? "profile" : "profiles"} compared for{" "}
                {job.title}
              </span>
              <small>
                {!best
                  ? "No profile in this search matches half the recognized skills."
                  : ties > 1
                    ? ties + " profiles share the strongest match."
                    : best.name +
                      " matches " +
                      best.matches.length +
                      " of " +
                      results.requirements.length +
                      " recognized skills." +
                      (best.evidence.length
                        ? " Meets " +
                          best.met +
                          " of " +
                          best.evidence.length +
                          " preferences."
                        : "")}{" "}
                {job.mode === "Remote"
                  ? "Remote role. Distance ignored."
                  : job.location + " · " + job.mode}
              </small>
            </>
          ) : (
            <span>
              {applied ? "Applicants" : saved ? "Shortlist" : "Discover talent"}
              {!directory && " · " + rows.length}
            </span>
          )}
        </div>
        <div className="fit-actions">
          {activeQuery && (
            <button onClick={() => setQuery({ q: "", years: "" })}>
              Clear search
            </button>
          )}
          {ranked && (
            <button
              onClick={() => {
                show(null);
                move(0);
              }}
            >
              <X size={14} /> Clear AI
            </button>
          )}
        </div>
      </div>
      <div className="jobgrid fit-grid">
        {shown.map((p) => {
          const winner = !!best && topFit(p, best);
          const matched = ranked ? p.matches : [];
          const skills = ranked
            ? results.requirements
            : String(p.skills || "")
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
          return (
            <article
              key={p.id + "-" + (p.job || jobId)}
              className={"dashpanel fit-card" + (winner ? " winner" : "")}
            >
              {ranked && (
                <div className="scorehead">
                  {winner ? (
                    <span className="fit-badge">
                      <Sparkles size={15} />
                      {ties > 1 ? "AI · Joint best fit" : "AI best fit"}
                    </span>
                  ) : (
                    <small>Skill match</small>
                  )}
                  <b>
                    {matched.length} / {skills.length} skills
                  </b>
                </div>
              )}
              {personRow(p, () => review(p))}
              <div className="fit-city">
                <MapPin size={15} /> {p.location}
                {ranked &&
                  p.km != null &&
                  !results.prefs.radius &&
                  " · " + (p.km === 0 ? "Same city" : "~" + p.km + " km away")}
              </div>
              {applied && (
                <div className="hp-card-stage-row">
                  <StatusPill status={p.status || "applied"} />
                  {!ranked && (
                    <small>
                      {posted.find((j) => j.id === p.job)?.title}
                    </small>
                  )}
                  {!!p.feedbackRating && (
                    <small className="hp-rating-chip">
                      {p.feedbackRating}/5{p.feedbackShared ? " · Shared" : ""}
                    </small>
                  )}
                </div>
              )}
              {ranked && (
                <b className="why">
                  {winner ? "Why this profile fits" : "Skills for this role"}
                </b>
              )}
              <div className="skill-chips">
                {[...new Set(skills)].map((s) => (
                  <span key={s} className={matched.includes(s) ? "found" : ""}>
                    {matched.includes(s) && <CheckCircle2 size={13} />}
                    {s}
                  </span>
                ))}
              </div>
              {ranked && <Evidence row={p} />}
              {(!ranked || !Number(results.prefs.minYears)) &&
                p.years != null && (
                  <small>
                    {p.years} {Number(p.years) === 1 ? "year" : "years"} of
                    experience
                  </small>
                )}
              {(!ranked || !results.prefs.budget) && !!p.expected && (
                <small>
                  Expected pay · {money(p.expected, p.currency)} / mo
                </small>
              )}
              {ranked ? (
                <details className="evidence-details">
                  <summary>View evidence</summary>
                  <p>
                    {p.status}
                    {p.fromPDF?.length
                      ? " · PDF mentions " + p.fromPDF.join(", ")
                      : ""}
                  </p>
                  {p.proof?.map((q) => (
                    <p key={q.skill}>
                      {q.skill} · “{q.quote}”
                    </p>
                  ))}
                  {!!p.missing.length && (
                    <p>Confirm with candidate · {p.missing.join(", ")}</p>
                  )}
                  {p.related.map((r) => (
                    <p key={r.skill}>
                      AI suggests checking {r.evidence} for {r.skill}.
                    </p>
                  ))}
                  {p.experience && <p>{p.experience}</p>}
                </details>
              ) : (
                p.experience && (
                  <p className="experience-summary">{p.experience}</p>
                )
              )}
              <div className="fit-contact">
                <button className="btn outline" onClick={() => review(p)}>
                  View profile
                </button>
                {!saved && (
                  <EmailCandidate
                    person={p}
                    job={
                      applied && !job ? posted.find((j) => j.id === p.job) : job
                    }
                    winner={winner}
                  />
                )}
              </div>
              {winner && <QuickEmail person={p} job={job} />}
            </article>
          );
        })}
      </div>
      {!shown.length && (
        <p>
          {busy
            ? "Comparing profiles…"
            : activeQuery
              ? "No matching profiles. Try fewer keywords or a lower experience minimum."
              : saved
                ? "Bookmark candidates to add them here."
                : "No candidates in this group yet."}
        </p>
      )}
      {paged && (
        <div className="row pager">
          {offset > 0 && (
            <button className="btn outline" onClick={() => move(offset - 12)}>
              Previous
            </button>
          )}
          {rows.length > start + 12 && (
            <button className="btn" onClick={() => move(offset + 12)}>
              Next
            </button>
          )}
        </div>
      )}
      {ranked && <FitNote ai={results.ai} />}
    </>
  );
}
