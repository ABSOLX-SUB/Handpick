import React, { useState, useEffect } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Check,
  BookOpen,
  BriefcaseBusiness,
  Sparkles,
  GraduationCap,
  Layers,
  TrendingUp,
  ChevronDown,
} from "lucide-react";
import {
  example,
  layouts,
  templates,
  palettes,
  pdfPriceUSD,
} from "./resume.js";
import { scrollBehavior } from "./motion.jsx";
import { resumeExamples, exampleDraft } from "./resume-examples.js";
import { firstReference } from "./reference-resume.js";
import { CareerGuide, isGuide } from "./career-guide.jsx";
import "./resume-studio.css";

const examples = [
  {
    ...example,
    name: "Olivia Bennett",
    email: "olivia@example.com",
    location: "London, UK",
    phone: "+44 7700 900432",
    experience:
      example.experience +
      "\n\nDesign Intern  /  Canvas     2019 – 2020\nTested mobile prototypes with customers and documented accessibility issues for the design team.",
  },
  {
    name: "Daniel Brooks",
    role: "Operations Manager",
    email: "daniel@example.com",
    phone: "+1 416 555 0110",
    location: "Toronto, Canada",
    skills: "Capacity planning, Excel, Lean, Supplier management, Coaching",
    summary:
      "Operations manager with seven years in retail distribution. I help teams improve delivery times and reduce the cost of returns.",
    experience:
      "Operations Manager  /  Northline     2022 – Present\nReorganized picking routes with a team of 18. Cut the time from order to dispatch by 20% and maintained a 98% accuracy rate.\n\nTeam Lead  /  Parcel Lane     2019 – 2022\nIntroduced weekly training for 12 warehouse staff. Reduced monthly stock discrepancies by 15% in two quarters.\n\nLogistics Coordinator  /  Oak Supply     2018 – 2019\nCoordinated daily schedules for six drivers and introduced a shared log for damaged goods.",
    education:
      "Bachelor of Commerce, Supply Chain Management\nToronto Metropolitan University  /  2018",
  },
  {
    name: "Emma Clarke",
    role: "Brand Designer",
    email: "emma@example.com",
    phone: "+1 415 555 0150",
    location: "Oakland, CA",
    skills:
      "Art direction, Brand strategy, Illustrator, Photography, Figma, Typography",
    summary:
      "Brand designer with six years of experience building visual identities for food, fashion and independent retail brands.",
    experience:
      "Brand Designer  /  Studio Six     2023 – Present\nDesigned a modular identity for a regional bakery opening four new locations. Built a photo library and trained store teams to create weekly menus.\n\nGraphic Designer  /  Common     2020 – 2023\nDeveloped packaging for 18 products and worked with suppliers to reduce paper use by 12%.\n\nDesign Assistant  /  West Print     2019 – 2020\nPrepared launch materials for six exhibitions and coordinated print production.",
    education: "BFA, Graphic Design\nCalifornia College of the Arts  /  2019",
  },
  {
    name: "William Turner",
    role: "Data Analyst",
    email: "william@example.com",
    phone: "+1 206 555 0146",
    location: "Seattle, WA",
    skills: "SQL, Python, Tableau, Excel, Data visualization, Forecasting",
    summary:
      "Data analyst who turns sales and customer data into forecasts and dashboards for regional retail teams. Experienced in automating recurring reports.",
    experience:
      "Data Analyst  /  Lake Tools     2022 – Present\nBuilt a sales dashboard for 30 stores. Automated weekly reporting with Python and SQL, saving the planning team six hours each week.\n\nReporting Analyst  /  Birch     2020 – 2022\nCombined survey results and order history to identify the three most common causes of product returns. Helped the support team update its returns guide.\n\nAnalyst Intern  /  Hazel     2019 – 2020\nCleaned customer records and documented monthly quality checks for the operations team.",
    education: "BS, Statistics\nUniversity of Washington  /  2019",
  },
];
const referenceSample = (index) =>
  [0, 1, 2, 0, 3, 4, 2, 1][templates[index]?.layout - firstReference];
export const demoFor = (index) => {
  const profile = resumeExamples[referenceSample(index)];
  if (profile && templates[index].layout >= 40) {
    const d = exampleDraft(profile);
    const { experience, project } = profile;
    d.experience = experience
      .map(({ heading, bullets }, i) =>
        [heading, ...bullets.slice(0, i === 0 ? 3 : 2)].join("\n"),
      )
      .join("\n\n");
    d.projects = project.slice(0, 2).join("\n");
    d.languages = "English · Native\nFrench · Intermediate";
    d.linkedin = profile.name.toLowerCase().replaceAll(" ", "-") + "-example";
    return d;
  }
  return profile
    ? exampleDraft(profile)
    : examples[templates[index]?.layout % examples.length] || example;
};
export function ResumeStudio({
  free,
  editing,
  guideLink,
  showGuide,
  complete,
  useExample,
  draft,
  select,
  resume,
  Preview,
  Modal,
  children,
}) {
  const [group, filter] = useState("All templates");
  const [limit, show] = useState(8);
  const guide = isGuide(guideLink) ? guideLink : "examples";
  const available = layouts.filter(
    (l) => group === "All templates" || group === l.category,
  );
  function learn(which) {
    if (which === guideLink) scrollToGuide();
    else showGuide(which);
  }
  function scrollToGuide() {
    document
      .getElementById("resume-guidance")
      ?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  }
  useEffect(() => {
    if (!isGuide(guideLink)) return;
    const frame = requestAnimationFrame(scrollToGuide);
    return () => cancelAnimationFrame(frame);
  }, [guideLink]);
  useEffect(() => {
    if (!editing) show(8);
  }, [editing]);
  return (
    <section className="rs-studio inner">
      {!editing && (
        <>
          <div className="rs-label-row">
            <div className="rs-kicker">
              <Sparkles size={17} /> AI resume builder
            </div>
            <ol className="rs-steps" aria-label="Resume progress">
              {["Choose template", "Build resume", "PDF & Word"].map(
                (label, i) => (
                  <li key={label} aria-current={i === 0 ? "step" : undefined}>
                    <span>{i + 1}</span>
                    {label}
                  </li>
                ),
              )}
            </ol>
          </div>
          <div className="rs-intro">
            <div>
              <h2>
                Choose your <em>template.</em>
              </h2>
              <p>
                {layouts.length +
                  " layouts in five colors. Add a photo and LinkedIn link, or keep it simple."}{" "}
                {(free || complete) && (
                  <>
                    Get PDF and Word for{" "}
                    <b>{free ? "free" : "$" + pdfPriceUSD}</b>.
                  </>
                )}
              </p>
            </div>
            {resume && (
              <button className="btn" onClick={resume}>
                Continue editing <ArrowRight />
              </button>
            )}
          </div>
        </>
      )}
      {editing ? (
        children
      ) : (
        <>
          <div className="rs-controls">
            <div
              className="rs-filters"
              role="group"
              aria-label="Template style"
            >
              {[
                "All templates",
                "Simple",
                "Modern",
                "Professional",
                "Creative",
              ].map((name) => (
                <button
                  key={name}
                  aria-pressed={group === name}
                  onClick={() => {
                    filter(name);
                    show(8);
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <div className="rs-reading">
              <button onClick={() => learn("examples")}>
                <BookOpen /> CV examples
              </button>
              <button onClick={() => learn("jobs")}>
                <BriefcaseBusiness /> Job search
              </button>
              <button onClick={() => learn("internships")}>
                <GraduationCap /> Internships
              </button>
              <button onClick={() => learn("skills")}>
                <TrendingUp /> Trending skills
              </button>
            </div>
          </div>
          <div className="rs-templates">
            {available
              .slice(0, limit)
              .map(({ id, name, category, preferred }) => {
                const selected =
                  resume && templates[draft.template]?.layout === id;
                const pick = selected ? draft.template : preferred;
                return (
                  <button
                    key={id}
                    className="rs-card"
                    aria-label={"Use " + name + " template"}
                    aria-pressed={!!selected}
                    onClick={() => select(pick)}
                  >
                    <span
                      className="rs-sheet"
                      aria-hidden="true"
                      style={{ "--tint": templates[pick].color }}
                    >
                      <Preview
                        sampleIndex={referenceSample(pick)}
                        draft={{ ...demoFor(pick), template: pick }}
                      />
                      <span className="rs-choose">
                        Use template <ArrowRight size={16} />
                      </span>
                      {selected && (
                        <span className="rs-picked">
                          <Check size={15} />
                          Selected
                        </span>
                      )}
                    </span>
                    <span className="rs-caption">
                      <span>
                        <b>{name}</b>
                        <small>{category}</small>
                      </span>
                      <span className="rs-circle">
                        <ArrowUpRight size={18} />
                      </span>
                    </span>
                  </button>
                );
              })}
          </div>
          <div className="rs-more">
            <small role="status">
              Showing {Math.min(limit, available.length)} of {available.length}{" "}
              templates
            </small>
            {limit < available.length && (
              <button
                className="btn outline"
                onClick={() => show((n) => n + 8)}
              >
                Show more templates <ChevronDown size={16} />
              </button>
            )}
          </div>
        </>
      )}
      <CareerGuide
        Preview={Preview}
        Modal={Modal}
        current={guide}
        study={learn}
        useExample={useExample}
      />
    </section>
  );
}
export function DesignOptions({ draft, change, browse }) {
  const index = draft.template,
    style = templates[index].layout,
    palette = index % palettes.length;
  const n = layouts.findIndex((t) => t.id === style);
  function step(delta) {
    const next = layouts[(n + delta + layouts.length) % layouts.length];
    change({ template: next.id * palettes.length + palette });
  }
  return (
    <>
      <div className="row heading">
        <b>Customize</b>
        <button className="btn outline" onClick={browse}>
          <Layers size={16} />
          Browse templates
        </button>
      </div>
      <div className="rs-layout-select">
        <button aria-label="Previous layout" onClick={() => step(-1)}>
          <ArrowLeft size={18} />
        </button>
        <select
          aria-label="Template layout"
          value={style}
          onChange={(e) =>
            change({
              template: Number(e.target.value) * palettes.length + palette,
            })
          }
        >
          {layouts.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <button aria-label="Next layout" onClick={() => step(1)}>
          <ArrowRight size={18} />
        </button>
      </div>
      <div className="rs-swatches" role="group" aria-label="Resume color">
        {palettes.map((label, i) => (
          <button
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={i === palette}
            key={label}
            onClick={() => change({ template: style * palettes.length + i })}
            style={{ "--color": templates[i].color }}
          >
            {i === palette && <Check size={15} />}
          </button>
        ))}
        <small>{palettes[palette]}</small>
      </div>
    </>
  );
}
