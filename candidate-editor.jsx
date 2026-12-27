import React, { useState } from "react";
import {
  BriefcaseBusiness,
  Check,
  FileText,
  GraduationCap,
  Eye,
  Paperclip,
  UserRound,
  MailCheck,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import { Field, Modal } from "./web-common.jsx";
import { currencies } from "./talent.js";
import { fields, exampleField } from "./resume-flow.jsx";
import { itQuestions, searchITRoles, resolveITRole } from "./it-roles.js";
import { careerOf, options, textLimits } from "./career.js";
import { photoURL } from "./profile-details.js";
import { LinkedInField, ProfilePhoto, AlertNote } from "./profile-details.jsx";
import { DigitalResume } from "./digital-resume.jsx";
import "./candidate-editor.css";

const titles = [
  ...new Set([
    ...Object.values(fields).flatMap((f) => f.roles || []),
    ...searchITRoles().map((item) => item.title),
  ]),
];
function tokens(value) {
  return (value || "")
    .split(/[,;\n]/)
    .map((v) => v.trim())
    .filter(Boolean);
}

function Choices({ label, items, value = [], setValue }) {
  return (
    <div className="full resume-choices" role="group" aria-label={label}>
      <span>{label}</span>
      <div>
        {items.map((item) => {
          const selected = value.find(
            (v) => v.toLowerCase() === item.toLowerCase(),
          );
          return (
            <button
              key={item}
              type="button"
              aria-pressed={!!selected}
              onClick={() =>
                setValue(
                  selected
                    ? value.filter((v) => v !== selected)
                    : [...value, item],
                )
              }
            >
              {selected && <Check size={14} />}
              {item}
            </button>
          );
        })}
      </div>
    </div>
  );
}
function Block({ icon: Icon, title, children }) {
  return (
    <section className="gridform resume-block">
      <h3 className="full">
        <Icon size={21} />
        {title}
      </h3>
      {children}
    </section>
  );
}

export function CandidateEditor({ c, joining, submit, returnTo }) {
  const u = c.u;
  const [details, edit] = useState({ ...u });
  const [career, update] = useState(() => careerOf(u));
  const [picture, setPicture] = useState(undefined);
  const [remove, setRemove] = useState(false);
  const [preview, show] = useState(false);
  const photo = picture === undefined ? photoURL(u) : picture;
  const draft = { ...details, career };
  const role = details.role || "";
  const specialty =
    career.field || (resolveITRole(role) ? "IT" : exampleField(role));
  const hints =
    specialty === "IT" ? itQuestions(role, fields.IT) : fields[specialty];
  const change = (key, value) => edit((prev) => ({ ...prev, [key]: value }));
  const set = (key, value) => update((prev) => ({ ...prev, [key]: value }));
  const entry = (name) => ({
    name,
    value: details[name] ?? "",
    onChange: (e) => change(name, e.target.value),
  });
  function select(name, label) {
    return (
      <label>
        {label}
        <select
          name={name}
          value={career[name] || ""}
          onChange={(e) => set(name, e.target.value)}
        >
          <option value="">Select an option</option>
          {options[name].map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </label>
    );
  }
  function text(name, label, placeholder, area) {
    return (
      <Field
        span
        area={area}
        label={label}
        name={name}
        placeholder={placeholder}
        maxLength={textLimits[name]}
        value={career[name] || ""}
        onChange={(e) => set(name, e.target.value)}
      />
    );
  }
  const filled = ["name", "role", "location", "skills"].filter((k) =>
    details[k]?.trim(),
  ).length;
  return (
    <>
      {joining && (
        <div className="profile-welcome">
          <div>
            <h1>
              Your next opportunity <em>is waiting.</em>
            </h1>
            <p>
              {returnTo
                ? returnTo.startsWith("job?")
                  ? "Save your free profile to return to the full job description. You decide who can find you."
                  : "Save your free profile to return to your job search and read full descriptions."
                : "Build your digital resume and see jobs that fit your experience. You decide who can find you."}
            </p>
          </div>
          <div className="welcome-mail" aria-hidden="true">
            <Sparkles size={27} />
            <MailCheck size={50} />
            <Sparkles size={18} />
          </div>
        </div>
      )}
      <div className="editor-heading">
        <div>
          <h2>
            {joining ? "Create your free profile" : "Your candidate profile"}
          </h2>
          <p>
            Start with your name, role, location and skills. Everything else is
            optional.
          </p>
        </div>
        <button className="btn outline" onClick={() => show(true)}>
          <Eye size={17} />
          Preview resume
        </button>
      </div>
      <div className="candidate-layout">
        <form
          onSubmit={(e) =>
            submit(e, {
              career,
              picture,
              remove,
              linkedin: details.linkedin || "",
            })
          }
        >
          <Block title="About you" icon={UserRound}>
            <ProfilePhoto Modal={Modal} photo={photo} onChange={setPicture} />
            <Field label="Full name" {...entry("name")} required />
            <Field label="Contact email" value={u.email} readOnly />
            <Field
              label="City and country"
              {...entry("location")}
              placeholder="e.g. Colombo, Sri Lanka"
              required
            />
            {select("field", "Field of work")}
            <LinkedInField
              value={details.linkedin || ""}
              change={(value) => change("linkedin", value)}
            />
            <div className="full cv-file">
              <label htmlFor="profile-cv">
                <Paperclip size={18} />
                {u.hasFile && !remove ? "Replace CV" : "Upload a CV (optional)"}
                <small>PDF up to 5 MB</small>
              </label>
              {!!u.hasFile && !remove && (
                <p>
                  <a href={"/api/file/" + u.id}>Current resume</a> ·{" "}
                  <button type="button" onClick={() => setRemove(true)}>
                    Remove
                  </button>
                </p>
              )}
              <input
                id="profile-cv"
                name="file"
                type="file"
                accept=".pdf,application/pdf"
              />
              <small>
                Your PDF stays attached separately from your digital resume.
              </small>
            </div>
          </Block>
          <Block title="Your next role" icon={BriefcaseBusiness}>
            <label className="full">
              What role are you looking for?
              <input
                {...entry("role")}
                list="target-roles"
                maxLength={120}
                placeholder="Choose or type a job title"
                required
              />
              <datalist id="target-roles">
                {(fields[career.field]?.roles?.length
                  ? fields[career.field].roles
                  : titles
                ).map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </label>
            {select("stage", "Career stage")}
            {select("availability", "When can you start?")}
            <Choices
              label="Workplace"
              items={options.modes}
              value={career.modes}
              setValue={(v) => set("modes", v)}
            />
            <Choices
              label="Job types"
              items={options.types}
              value={career.types}
              setValue={(v) => set("types", v)}
            />
            <Field
              label="Years in this field"
              type="number"
              min="0"
              max="80"
              {...entry("years")}
              placeholder="e.g. 4"
            />
            <div className="payfield">
              <Field
                label="Expected pay per month"
                name="expected"
                type="number"
                min="1"
                max="1000000000"
                defaultValue={u.expected ?? ""}
                placeholder="Amount"
              />
              <Field
                label="Currency"
                name="currency"
                list={currencies}
                defaultValue={u.currency || "LKR"}
              />
            </div>
          </Block>
          <Block title="Skills & experience" icon={FileText}>
            <Field
              label="Skills"
              {...entry("skills")}
              area={2}
              span
              maxLength={400}
              placeholder="Separate skills with commas"
              required
            />
            <Choices
              label="Suggested skills"
              items={tokens(hints.skills)}
              value={tokens(details.skills)}
              setValue={(items) => {
                const value = items.join(", ");
                if (value.length <= 400) change("skills", value);
                else c.say("Keep skills under 400 characters.");
              }}
            />
            {text(
              "summary",
              "Professional summary",
              "What do you do best? Include a result that matters to your next employer.",
              3,
            )}
            <Field
              label="Work experience"
              area={5}
              span
              maxLength={1200}
              {...entry("experience")}
              placeholder={"Add a job title, company and dates. " + hints.work}
            />
            {text("projects", "Projects & achievements", hints.projectHint, 3)}
          </Block>
          <Block title="Education & training" icon={GraduationCap}>
            {select("qualification", "Highest qualification")}
            <Field
              label="Languages"
              name="languages"
              maxLength={textLimits.languages}
              placeholder="e.g. English, Sinhala"
              value={career.languages || ""}
              onChange={(e) => set("languages", e.target.value)}
            />
            {text(
              "education",
              "Education",
              hints.course + " · Institution and year",
              3,
            )}
            {text("training", "Courses & certifications", hints.training, 2)}
          </Block>
          <Block title="Privacy & alerts" icon={ShieldCheck}>
            <label className="consent full hp-alert-choice">
              <input
                type="checkbox"
                name="visible"
                defaultChecked={!!u.visible}
              />
              <span>
                <b>Let recruiters find me</b>
                <small>
                  Subscribed recruiters can see my profile and email, download
                  any CV I add and invite me to interview. I can turn this off
                  anytime.
                </small>
              </span>
            </label>
            <label className="consent full hp-alert-choice">
              <input
                type="checkbox"
                name="emailAlerts"
                defaultChecked={!!c.info.alerts?.enabled}
              />
              <span>
                <b>Email me matching jobs</b>
                <AlertNote c={c} />
              </span>
            </label>
            {c.info.aiReview && (
              <label className="consent full hp-alert-choice">
                <input
                  type="checkbox"
                  name="aiConsent"
                  defaultChecked={!!u.aiConsent}
                />
                <span>
                  <b>Let AI read my resume for job matches</b>
                  <small>
                    Sends my profile and resume text to OpenAI, without my
                    contact details, when a recruiter compares candidates. A
                    person makes the decision. Optional, and I can switch it off
                    anytime.
                  </small>
                </span>
              </label>
            )}
            <small className="full profile-note">
              Employers you apply to and recruiters you let find you can see
              your digital resume, pay expectations, photo and LinkedIn link.
              They can compare your location with the workplace and use local AI
              to match your skills and any CV to the role.{" "}
              <a
                className="accent"
                target="_blank"
                rel="noopener noreferrer"
                href="#privacy"
              >
                Privacy policy
              </a>
            </small>
          </Block>
          <div className="profile-save">
            <span>
              {returnTo
                ? "Save to continue. You can leave these boxes unchecked."
                : "Save to see jobs that match your profile, even if you leave these boxes unchecked."}
            </span>
            <button
              className="btn outline"
              type="button"
              onClick={() => show(true)}
            >
              Preview resume <Eye />
            </button>
            <button className="btn primary" disabled={c.busy}>
              Save profile <Check />
            </button>
          </div>
        </form>
        <aside className="resume-rail">
          <div>
            <b>Digital resume</b>
            <button type="button" onClick={() => show(true)}>
              Enlarge
            </button>
          </div>
          <div className="resume-paper">
            <DigitalResume person={draft} photo={photo} />
          </div>
          <div>
            <small>{filled} of 4 essentials added</small>
            <progress max="4" value={filled} aria-label="Profile essentials" />
          </div>
        </aside>
      </div>
      {preview && (
        <Modal close={() => show(false)}>
          <DigitalResume person={draft} photo={photo} />
        </Modal>
      )}
    </>
  );
}
