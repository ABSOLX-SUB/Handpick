import React, { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  BriefcaseBusiness,
  CircleHelp,
  CircleMinus,
  CircleCheck,
  MapPin,
  RotateCcw,
  Wallet,
  X,
  Database,
  LoaderCircle,
  LockKeyhole,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { defaults } from "./talent-ui.jsx";
import { currencies, money } from "../talent.js";
import { EmailCandidate } from "./outreach.jsx";
import { candidates } from "../company-sample.js";
import "./cv-review.css";

function DriveIcon() {
  return (
    <svg width="25" height="24" viewBox="0 0 26 24" aria-hidden="true">
      <path fill="#0F9D58" d="M0 16 9 1h8L4 23z" />
      <path fill="#FBBC04" d="M9 1h8l9 15h-8z" />
      <path fill="#4285F4" d="M8 16h18l-4 7H4z" />
      <path fill="#1967d2" d="M18 16h8l-4 7z" />
      <path fill="#188038" d="M9 1h8l-4 7z" />
    </svg>
  );
}
const title = {
  drive: "Google Drive",
  database: "Company database",
  upload: "Upload CVs",
};
const FileIcon = ({ type }) =>
  type === "drive" ? (
    <DriveIcon />
  ) : type === "database" ? (
    <Database size={21} />
  ) : (
    <UploadCloud size={22} />
  );
function read(file) {
  return new Promise((ok, no) => {
    const reader = new FileReader();
    reader.onload = () => ok(reader.result.split(",")[1]);
    reader.onerror = () => no(Error("Unable to read " + file.name));
    reader.readAsDataURL(file);
  });
}

const jobPrefs = (job) => ({
  ...defaults(job),
  location: job?.location || "",
  mode: job?.mode || "On-site",
});

function SkillEditor({ name, value, onChange, disabled, optional }) {
  const input = useRef(null);
  const inputId = React.useId();
  const tokens = value.split(/[,;\n]/);
  const draft = tokens.pop();
  const tags = tokens.map((t) => t.trim()).filter(Boolean);
  const update = (items, edit = "") => onChange([...items, edit].join(","));
  const commit = () => {
    if (!draft.trim()) return;
    update(
      tags.some((t) => t.toLowerCase() === draft.trim().toLowerCase())
        ? tags
        : [...tags, draft.trim()],
    );
  };
  return (
    <div className="cv-edit">
      <label htmlFor={inputId}>
        {name}
        {optional && <span> · optional</span>}
      </label>
      <div className="cv-tags" onClick={() => input.current?.focus()}>
        {tags.map((tag, i) => (
          <span key={i}>
            {tag}
            <button
              disabled={disabled}
              type="button"
              aria-label={"Remove " + tag + " from " + name}
              onClick={() =>
                update(
                  tags.filter((_, index) => index !== i),
                  draft,
                )
              }
            >
              <X size={13} />
            </button>
          </span>
        ))}
        <input
          id={inputId}
          ref={input}
          placeholder={
            tags.length
              ? "Add skill"
              : optional
                ? "e.g. Accessibility, HTML, CSS"
                : "e.g. Figma, Prototyping"
          }
          value={draft}
          disabled={disabled}
          maxLength={Math.max(0, 600 - value.length + draft.length)}
          onChange={(e) => update(tags, e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (["Enter", ",", ";"].includes(e.key)) {
              e.preventDefault();
              commit();
            }
            if (e.key === "Backspace" && !draft && tags.length) {
              e.preventDefault();
              update(tags.slice(0, -1), tags.at(-1));
            }
          }}
        />
      </div>
    </div>
  );
}

function ReviewFields({ prefs, change, disabled }) {
  const remote = prefs.mode === "Remote";
  const field = (key) => ({
    name: key,
    value: prefs[key],
    disabled,
    onChange: (e) => change({ ...prefs, [key]: e.target.value }),
  });
  return (
    <div className="cv-criteria">
      <div className="cv-fields">
        <label>
          Minimum experience
          <span className="cv-field">
            <BriefcaseBusiness size={17} />
            <input
              {...field("minYears")}
              min={0}
              max={80}
              type="number"
              inputMode="numeric"
              placeholder="Any"
              aria-label="Minimum experience in years"
            />
            <span>years</span>
          </span>
        </label>
        <label>
          Work mode
          <select {...field("mode")}>
            <option>On-site</option>
            <option>Hybrid</option>
            <option>Remote</option>
          </select>
        </label>
        <label>
          Job location
          <span className="cv-field">
            <MapPin size={17} />
            <input
              {...field("location")}
              maxLength={120}
              placeholder={remote ? "Anywhere" : "City, country"}
              disabled={disabled || remote}
              value={remote ? "" : prefs.location}
              list="review-cities"
            />
          </span>
          <datalist id="review-cities">
            {[
              "Colombo, Sri Lanka",
              "Kandy, Sri Lanka",
              "Galle, Sri Lanka",
              "Negombo, Sri Lanka",
              "Jaffna, Sri Lanka",
              "Bengaluru, India",
              "Chennai, India",
              "Mumbai, India",
              "Hyderabad, India",
              "Dubai, UAE",
              "Abu Dhabi, UAE",
              "Riyadh, Saudi Arabia",
              "Doha, Qatar",
              "Muscat, Oman",
              "Manama, Bahrain",
              "Kuwait City, Kuwait",
            ].map((city) => (
              <option key={city} value={city} />
            ))}
          </datalist>
        </label>
        <label>
          Radius
          <span className="cv-field">
            <input
              {...field("radius")}
              type="number"
              aria-label="Radius in km"
              disabled={disabled || remote}
              min={1}
              max={1000}
              inputMode="numeric"
              placeholder={remote || !prefs.location ? "Off" : "City"}
              value={remote ? "" : prefs.radius}
            />
            <span>km</span>
          </span>
        </label>
        <div className="cv-salary">
          <label htmlFor="cv-budget">Monthly salary cap</label>
          <span className="cv-field">
            <select {...field("currency")} aria-label="Salary currency">
              {currencies.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
            <input
              {...field("budget")}
              id="cv-budget"
              min={1}
              max={1000000000}
              type="number"
              inputMode="numeric"
              placeholder="Any amount"
            />
          </span>
        </div>
      </div>
      <small>
        {remote
          ? "Remote roles skip location and distance checks."
          : !prefs.location
            ? "Clear the radius to review candidates from any location."
            : prefs.radius
              ? "Distance is estimated between city centers. Leave the radius blank to match the city."
              : "Only the selected area is compared. Clear the location to include any city."}{" "}
        Changes apply only to this review.
      </small>
    </div>
  );
}

const factLabels = {
  years: "Experience",
  location: "Location",
  pay: "Monthly pay",
  notice: "Availability",
  position: "Role",
};

function Detail({ kind, icon: Icon, value, note, row }) {
  const check = row.evidence.find((e) => e.kind === kind);
  const Status =
    check?.ok == null ? CircleHelp : check.ok ? CircleCheck : CircleMinus;
  const state = !check
    ? ""
    : check.ok == null
      ? "unknown"
      : check.ok
        ? "passed"
        : "outside";
  return (
    <div className={"cv-detail " + state}>
      <dt>
        <Icon size={16} />
        {factLabels[kind]}
        {check && (
          <Status
            size={16}
            aria-label={
              check.ok == null
                ? "Could not verify"
                : check.ok
                  ? "Within preference"
                  : "Outside preference"
            }
          />
        )}
      </dt>
      <dd>{value || "Not provided"}</dd>
      <dd className="cv-target">
        <small>{note}</small>
      </dd>
    </div>
  );
}

function CandidateDetails({ row: x, result }) {
  const { prefs, requirements, preferred } = result;
  const distance =
    x.km == null
      ? "Distance unknown"
      : x.km === 0
        ? "Same city"
        : "~" + x.km + " km away";
  const place =
    prefs.mode === "Remote"
      ? "Remote · distance ignored"
      : !prefs.location
        ? "Any location"
        : prefs.radius
          ? distance +
            " · " +
            (x.km > prefs.radius ? "outside " : "") +
            prefs.radius +
            " km radius"
          : "Target · " + prefs.location;
  const pay = x.expected ? money(x.expected, x.currency) : null;
  const different = pay && prefs.budget && x.currency !== prefs.currency;
  const years =
    x.years == null
      ? null
      : x.years +
        (x.minimumOnly ? "+" : "") +
        (x.years === 1 ? " year" : " years");
  const gap =
    prefs.minYears && x.years != null && !x.minimumOnly
      ? Math.round((prefs.minYears - x.years) * 10) / 10
      : 0;
  const over =
    prefs.budget && !different && x.expected > prefs.budget
      ? x.expected - prefs.budget
      : 0;
  const entries = Object.entries(x.facts);
  const proof = new Map();
  for (const { skill, source, quote } of x.proof) {
    const key = JSON.stringify([source, quote]);
    if (!proof.has(key)) proof.set(key, { source, quote, skills: [] });
    proof.get(key).skills.push(skill);
  }
  const group = (label, targets, found) => (
    <div className="cv-skill-group">
      <b>
        {label}{" "}
        <span>
          {found.length}/{targets.length}
        </span>
      </b>
      <div className="skill-chips">
        {targets.map((s) => (
          <span className={found.includes(s) ? "found" : "verify"} key={s}>
            {found.includes(s) ? (
              <Check size={14} aria-label="Found" />
            ) : (
              <CircleHelp size={14} aria-label="Verify" />
            )}
            {s}
          </span>
        ))}
      </div>
    </div>
  );
  return (
    <>
      {x.experience && <p className="cv-summary">{x.experience}</p>}
      <dl className="cv-metrics">
        <Detail
          row={x}
          kind="years"
          icon={BriefcaseBusiness}
          value={years}
          note={
            prefs.minYears
              ? "Minimum " +
                prefs.minYears +
                (prefs.minYears === 1 ? " year" : " years") +
                (gap > 0
                  ? " · " + gap + (gap === 1 ? " year" : " years") + " short"
                  : "")
              : "No minimum"
          }
        />
        <Detail
          row={x}
          kind="location"
          icon={MapPin}
          value={x.location}
          note={place}
        />
        <Detail
          row={x}
          kind="pay"
          icon={Wallet}
          value={pay}
          note={
            prefs.budget
              ? (different ? "Different currency · " : "") +
                "Cap " +
                money(prefs.budget, prefs.currency) +
                (over ? " · " + money(over, prefs.currency) + " over" : "")
              : "No salary cap"
          }
        />
      </dl>
      {x.facts.notice && <p>Availability · {x.facts.notice.value}</p>}
      {group("Required skills", requirements, x.matches)}
      {!!preferred.length && group("Preferred skills", preferred, x.extras)}
      {!!x.otherSkills.length && (
        <p className="cv-more">
          <b>Other skills</b> {x.otherSkills.join(", ")}
        </p>
      )}
      {!!x.conflicts.length && (
        <p className="hint">
          Conflicting CV details · Check{" "}
          {x.conflicts.map((k) => factLabels[k].toLowerCase()).join(", ")}{" "}
          manually.
        </p>
      )}
      {x.related.map((r) => (
        <p key={r.skill}>
          Check related skill · {r.evidence} may be relevant to {r.skill}.{" "}
          <br />
          {r.source} · “{r.quote}”
        </p>
      ))}
      {(proof.size > 0 || entries.length > 0) && (
        <details open={x.best || undefined}>
          <summary>View supporting evidence</summary>
          {[...proof.values()].map((line) => (
            <div className="cv-proof" key={line.skills.join(",")}>
              <b>
                {line.source} · {line.skills.join(", ")}
              </b>
              <p>{line.quote}</p>
            </div>
          ))}
          {entries.map(([key, fact]) => (
            <div className="cv-proof" key={key}>
              <b>
                {fact.source} · {factLabels[key]}
              </b>
              <p>{fact.quote}</p>
            </div>
          ))}
        </details>
      )}
    </>
  );
}

function startingSkills(job) {
  return job?.skills?.trim()
    ? job.skills.trim().replace(/[,;]+$/, "") + ","
    : "";
}
export default function CVReview({
  initialJob,
  c,
  api,
  live,
  jobs,
  applicants,
  open,
  bookmark,
  supported,
  Modal,
  Avatar,
}) {
  const [id, choose] = useState(
      jobs.find((j) => String(j.id) === initialJob)?.id ??
        jobs.find((j) => j.active)?.id ??
        jobs[0]?.id,
    ),
    job = jobs.find((j) => j.id === id);
  const [pool, scope] = useState("applicants"),
    [required, requireSkills] = useState(() => startingSkills(job)),
    [prefs, setPrefs] = useState(() => jobPrefs(job)),
    [preferred, prefer] = useState(""),
    [source, select] = useState(null),
    [options, config] = useState(null),
    [dialog, popup] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(""),
    [result, show] = useState(null),
    [folder, setFolder] = useState("");
  const stop = useRef(false),
    cancel = useRef(false);
  const call = (path, data = {}) =>
    api("cv/" + path, { ...data, preview: !live });
  useEffect(() => {
    stop.current = false;
    if (supported)
      call("options")
        .then(config)
        .catch((e) => fail(e.message));
    return () => {
      stop.current = true;
    };
  }, [supported, live]);
  function reset() {
    show(null);
    fail("");
  }
  const clear = async (data) => {
    if (data?.ids?.length) await call("clear", { ids: data.ids });
  };
  const sourceRef = useRef(null);
  useEffect(
    () => () => {
      clear(sourceRef.current).catch(() => {});
    },
    [],
  );
  useEffect(() => {
    if (!source) return;
    const timer = setTimeout(
      () => {
        sourceRef.current = null;
        select(null);
        if (pool === "import") {
          scope("applicants");
          show(null);
          fail("The private import expired. Connect your source again.");
        }
      },
      Math.max(1, source.until - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [source, pool]);
  async function accept(items) {
    const next = {
      type: items[0].source,
      ids: items.map((x) => x.id),
      count: items.reduce((n, x) => n + x.count, 0),
      manual: items.reduce((n, x) => n + x.manual, 0),
      more: items.some((x) => x.more),
      until: Math.min(...items.map((x) => x.until)),
    };
    if (stop.current) {
      await clear(next);
      return;
    }
    await clear(source);
    sourceRef.current = next;
    select(next);
    scope("import");
    popup("");
    reset();
  }
  async function connect(files) {
    cancel.current = false;
    fail("");
    wait("Connecting…");
    const items = [];
    let win, driveState;
    try {
      if (dialog === "upload") {
        if (
          !files?.length ||
          files.length > 25 ||
          files.some(
            (f) =>
              f.size > 5242880 ||
              !f.size ||
              !/[.](pdf|docx|txt)$/i.test(f.name),
          )
        )
          throw Error("Select 1–25 PDF, DOCX or TXT files, up to 5 MB each.");
        for (const file of files) {
          if (stop.current) throw Error("Canceled");
          wait("Reading " + (items.length + 1) + " of " + files.length + "…");
          items.push(
            await call("upload", { label: file.name, file: await read(file) }),
          );
        }
      } else if (dialog === "database") items.push(await call("database"));
      else {
        if (!options?.example) {
          win = window.open(
            "about:blank",
            "_blank",
            "popup,width=540,height=700",
          );
          if (!win)
            throw Error("Allow the Google sign-in window and try again.");
          win.opener = null;
        }
        const value = await call("drive", { folder });
        if (value.url) {
          driveState = value.state;
          win.location.replace(value.url);
          wait("Waiting for Google Drive…");
          for (let i = 0; i < 290 && !stop.current; i++) {
            await new Promise((r) => setTimeout(r, 2100));
            if (cancel.current || stop.current)
              throw Error("Drive connection canceled.");
            const status = await call("drive-status", { state: value.state });
            if (status.id) {
              items.push(status);
              if (cancel.current) throw Error("Drive connection canceled.");
              break;
            }
          }
          if (!items.length)
            throw Error("Drive connection expired. Try again.");
        } else items.push(value);
      }
      await accept(items);
    } catch (e) {
      if (driveState)
        await call("drive-cancel", { state: driveState }).catch(() => {});
      if (items.length)
        await clear({ ids: items.map((x) => x.id) }).catch(() => {});
      fail(e.message);
    } finally {
      wait("");
      try {
        win?.close();
      } catch {}
    }
  }
  function restore(j) {
    choose(j.id);
    requireSkills(startingSkills(j));
    prefer("");
    setPrefs(jobPrefs(j));
    reset();
  }
  async function compare() {
    reset();
    wait("Comparing…");
    try {
      show(
        await call("review", {
          job: id,
          mode: job.mode,
          location: job.location,
          pool,
          ids: source?.ids,
          required: required.replace(/,+$/, ""),
          preferred: preferred.replace(/,+$/, ""),
          prefs,
        }),
      );
    } catch (e) {
      fail(e.message);
    } finally {
      wait("");
    }
  }
  const resultsRef = useRef(null);
  useEffect(() => {
    if (result)
      resultsRef.current?.scrollIntoView({
        block: "start",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }, [result]);
  if (!supported)
    return <p>Sign in with a recruiter plan to compare resumes.</p>;
  if (!job) return <p>Post a job before comparing applicants.</p>;
  const imported = pool === "import",
    rows = result?.rows || [],
    leaders = rows.filter((x) => x.best).length,
    leader = rows.find((x) => x.best);
  function view(x) {
    const p = live
      ? applicants.find((a) => a.id === x.id && a.job === job.id)
      : candidates.find((a) => a.id === x.id);
    if (p) return open({ person: p });
    c.run(async () =>
      open({ person: await api("candidate/" + encodeURIComponent(x.id)) }),
    );
  }
  return (
    <section className="cv-review">
      <div className="cv-setup dashpanel">
        <div className="cv-head">
          <div className="cv-title">
            <span>
              <Sparkles size={23} />
            </span>
            <div>
              <h3>Set up your comparison</h3>
              <small>
                Compare skills, experience, location and salary expectations.
              </small>
            </div>
          </div>
          <span className="cv-local">
            <LockKeyhole size={14} />
            {options?.ai ? "Local + OpenAI review" : "Local Python agent"}
          </span>
        </div>
        <div className="cv-cols">
          <div>
            <div className="cv-subhead">
              <h4>Job requirements</h4>
              <button
                className="cv-restore"
                onClick={() => restore(job)}
                disabled={!!busy}
              >
                <RotateCcw size={14} />
                Reset to job
              </button>
            </div>
            <label>
              Job
              <select
                value={id}
                disabled={!!busy}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  restore(jobs.find((j) => j.id === n));
                }}
              >
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title}
                    {j.active ? "" : " (closed)"}
                  </option>
                ))}
              </select>
            </label>
            <SkillEditor
              name="Required skills"
              value={required}
              disabled={!!busy}
              onChange={(v) => {
                requireSkills(v);
                reset();
              }}
            />
            <SkillEditor
              name="Preferred skills"
              value={preferred}
              optional
              disabled={!!busy}
              onChange={(v) => {
                prefer(v);
                reset();
              }}
            />
            <small>Press Enter or use commas to separate skills.</small>
          </div>
          <div>
            <h4>Candidate source</h4>
            <label>
              Candidate pool
              <select
                disabled={!!busy}
                value={pool}
                onChange={(e) => {
                  scope(e.target.value);
                  reset();
                }}
              >
                <option value="applicants">Applicants for this job</option>
                <option value="directory">All discoverable profiles</option>
                {source && (
                  <option value="import">
                    {title[source.type]} · {source.count} CV
                    {source.count !== 1 ? "s" : ""}
                  </option>
                )}
              </select>
            </label>
            <div className="cv-sources">
              {[
                ["drive", "Import CVs from a folder"],
                ["database", "Read from PostgreSQL or SQLite"],
                ["upload", "PDF, DOCX or TXT"],
              ].map(([key, help]) => (
                <button
                  key={key}
                  disabled={!!busy || !options}
                  onClick={() => {
                    popup(key);
                    fail("");
                  }}
                >
                  <i>
                    <FileIcon type={key} />
                  </i>
                  <span>
                    <b>{title[key]}</b>
                    <small>{help}</small>
                  </span>
                  <strong>
                    {key === "upload"
                      ? "Browse"
                      : source?.type === key
                        ? "Refresh"
                        : "Connect"}
                    <ArrowUpRight size={15} />
                  </strong>
                </button>
              ))}
            </div>
            {source && (
              <div className="cv-import">
                <div>
                  <b>
                    {source.count} CV{source.count !== 1 ? "s" : ""} ·{" "}
                    {title[source.type]}
                  </b>
                  <small>
                    Expires at{" "}
                    {new Date(source.until).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    or when you leave this review.
                  </small>
                  {!!source.manual && (
                    <small>{source.manual} need manual review.</small>
                  )}
                  {source.more && (
                    <small>
                      Only the first {source.count} records loaded. Narrow your
                      source for the rest.
                    </small>
                  )}
                </div>
                <button
                  disabled={!!busy}
                  onClick={async () => {
                    try {
                      await clear(source);
                      sourceRef.current = null;
                      select(null);
                      scope("applicants");
                      reset();
                    } catch (e) {
                      fail(e.message);
                    }
                  }}
                >
                  Clear
                </button>
              </div>
            )}
          </div>
        </div>
        <form
          id="cv-preferences"
          onSubmit={(e) => {
            e.preventDefault();
            compare();
          }}
        >
          <ReviewFields
            prefs={prefs}
            change={(next) => {
              setPrefs(next);
              reset();
            }}
            disabled={!!busy}
          />
        </form>
        <div className="cv-run">
          <small>
            Related skills are suggestions to check. Review the original CV
            before deciding.
          </small>
          <button
            className="btn primary"
            form="cv-preferences"
            type="submit"
            disabled={!!busy || !required.replace(/[,;]+/g, "").trim()}
          >
            {busy && !dialog ? (
              <LoaderCircle className="cv-spin" />
            ) : (
              <Sparkles />
            )}
            {busy && !dialog ? busy : "Compare resumes"}
          </button>
        </div>
        {options?.ai && (
          <small>
            Comparing sends CV text to OpenAI after removing contact details.
            Names inside uploaded files may remain. Only use CVs you are
            allowed to share.
          </small>
        )}
        {error && !dialog && (
          <p role="alert" className="hint">
            {error}
          </p>
        )}
      </div>
      {dialog && (
        <Modal
          close={() => {
            if (!busy) {
              popup("");
              fail("");
            }
          }}
        >
          <div className="cv-connect">
            <FileIcon type={dialog} />
            <h2>{title[dialog]}</h2>
            {dialog === "upload" ? (
              <>
                <p>
                  Select up to 25 CVs. Each file can be up to 5 MB. Scanned or
                  unreadable files may need manual review.
                </p>
                <input
                  type="file"
                  aria-label="Choose CV files"
                  accept=".pdf,.docx,.txt"
                  disabled={!!busy}
                  multiple
                  onChange={(e) => {
                    if (e.target.files.length) connect([...e.target.files]);
                    e.target.value = "";
                  }}
                />
              </>
            ) : options?.example ? (
              <p>
                This preview uses fictional CVs{" "}
                {dialog === "drive"
                  ? "in a simulated Drive folder"
                  : "from a temporary SQLite database"}
                . No external account is accessed.
              </p>
            ) : dialog === "database" ? (
              options?.database ? (
                <p>
                  Your administrator has configured a read-only{" "}
                  {options.database === "postgres" ? "PostgreSQL" : "SQLite"}{" "}
                  connection. Load up to 100 candidate records from the approved
                  view.
                </p>
              ) : (
                <>
                  <p>
                    Ask your administrator to link a read-only PostgreSQL or
                    SQLite view named <b>handpick_cvs</b>. Include candidate_id,
                    display_name and resume_text.
                  </p>
                  <small>Recruiter ID</small>
                  <code>{options?.account}</code>
                  <p>Keep passwords and connection strings on the server.</p>
                </>
              )
            ) : options?.drive ? (
              <>
                <p>
                  Paste a folder link to import up to 25 recent CVs. Google asks
                  for read access to all Drive files. Handpick reads supported
                  files directly inside this folder and discards the access
                  token after import.
                </p>
                <label>
                  Drive folder
                  <input
                    type="text"
                    placeholder="https://drive.google.com/drive/folders/…"
                    value={folder}
                    onChange={(e) => setFolder(e.target.value)}
                  />
                </label>
              </>
            ) : (
              <p>
                Google Drive needs OAuth configuration by your administrator.
              </p>
            )}
            <p className="cv-disclosure">
              Use only CVs you have permission to review. Imported text stays in
              server memory for up to 30 minutes. It is never published in the
              talent directory.
              {source
                ? " A new import replaces this review’s current source."
                : ""}
            </p>
            {error && (
              <p role="alert" className="hint">
                {error}
              </p>
            )}
            {dialog !== "upload" && (options?.example || options?.[dialog]) && (
              <button
                className="btn primary fullbtn"
                disabled={
                  !!busy || (!options.example && dialog === "drive" && !folder)
                }
                onClick={() => connect()}
              >
                {busy ||
                  (options.example
                    ? "Load sample CVs"
                    : dialog === "drive"
                      ? "Continue with Google"
                      : "Import CVs")}{" "}
                <ArrowRight />
              </button>
            )}
            {dialog === "drive" && busy && (
              <button
                className="btn"
                onClick={() => {
                  cancel.current = true;
                }}
              >
                Cancel connection
              </button>
            )}
            {dialog === "upload" && busy && <p role="status">{busy}</p>}
          </div>
        </Modal>
      )}
      {result && (
        <section ref={resultsRef} className="cv-results" aria-live="polite">
          <div className="cv-head">
            <h3>
              {rows.length} profile{rows.length !== 1 ? "s" : ""} reviewed
            </h3>
            <small>
              {job.title} · {result.prefs.mode}
              {result.prefs.location ? " · " + result.prefs.location : ""}
            </small>
          </div>
          {result.ignored.length > 0 && (
            <p className="hint">
              Check manually · These terms were not scored —{" "}
              {result.ignored.join(", ")}
            </p>
          )}
          {!rows.length ? (
            <p>No candidates in this pool yet. Choose another source.</p>
          ) : (
            <>
              <p>
                {leaders === 1 ? (
                  <>
                    <b>{leader.name}</b> matches {result.requirements.length} of{" "}
                    {result.requirements.length} required{" "}
                    {result.requirements.length === 1 ? "skill" : "skills"}
                    {result.preferred.length
                      ? " and " +
                        leader.extras.length +
                        " of " +
                        result.preferred.length +
                        " preferred skills"
                      : ""}
                    {leader.evidence.length > 0
                      ? " and meets all selected job preferences"
                      : ""}
                    . Check the evidence before deciding.
                  </>
                ) : leaders > 1 ? (
                  "The leading profiles are tied on the selected criteria."
                ) : (
                  "Check the outstanding requirements manually before choosing a profile."
                )}
              </p>
              {imported && (
                <small>
                  {result.ai?.read > 0
                    ? "Years may be estimated from job dates. Other details are extracted only when stated. "
                    : "Only explicitly stated details are extracted. "}
                  Verify the
                  source passages, especially for pay and experience.
                </small>
              )}
              <details className="cv-method">
                <summary>How profiles are compared</summary>
                <p>
                  {result.ai?.read > 0
                    ? "Direct required skill matches come first, followed by skills shown in described work, job preferences met, preferred skills and related skills. OpenAI looked for evidence in " +
                      result.ai.read +
                      " of " +
                      rows.length +
                      " profiles, and Handpick kept only quotes found in the CV. Profiles marked Basic match use keywords only. "
                    : "Direct required skill matches come first, followed by the number of job preferences met, preferred skills and related skills. Skills are found by keyword, with related skills suggested by a local model. "}
                  The badge requires direct matches
                  for all required skills and all selected job preferences.
                  Unknowns, unsupported requirements and unreadable CVs need
                  manual review. Handpick profile fields take priority over CV
                  text. Pay is compared in the same currency only. City
                  distances are straight-line estimates. A missing keyword does
                  not establish a lack of experience. No one is automatically
                  rejected or contacted.
                </p>
              </details>
              {rows.map((x) => {
                const avatarName =
                  (x.name || "CV").replace(/^[\d._\s-]+/, "") ||
                  x.name ||
                  "CV";
                return (
                <article
                  key={x.id}
                  className={"dashpanel cv-result" + (x.best ? " lead" : "")}
                >
                  <div className="cv-head">
                    <div className="cv-title">
                      <Avatar name={avatarName} />
                      <div>
                        <b>{x.name}</b>
                        <small>
                          {x.role}
                          {x.role !== x.status ? " · " + x.status : ""}
                        </small>
                      </div>
                    </div>
                    <div className="row">
                      {x.best && (
                        <span className="fit-badge">
                          <Sparkles size={14} />
                          {leaders > 1 ? "Joint best fit" : "AI best fit"}
                        </span>
                      )}
                      <b>
                        {x.matches.length} / {result.requirements.length}{" "}
                        required
                        {x.proven != null &&
                          " · " + x.proven + " shown in work"}
                      </b>
                      {!imported && bookmark(x)}
                    </div>
                  </div>
                  <CandidateDetails row={x} result={result} />
                  {!imported && (
                    <div className="row">
                      <button className="accent" onClick={() => view(x)}>
                        Review profile <ArrowRight size={16} />
                      </button>
                      <EmailCandidate person={x} job={job} winner={x.best} />
                    </div>
                  )}
                </article>
                );
              })}
            </>
          )}
        </section>
      )}
    </section>
  );
}
