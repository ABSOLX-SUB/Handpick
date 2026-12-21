import { linkedinProfile, linkedinHint, photoURL } from "./profile-details.js";
import {
  AlertNote,
  EmailSettings,
  Unsubscribe,
  ProfilePhoto,
  LinkedInField,
  LinkedInLink,
} from "./profile-details.jsx";
import { ResumePayment } from "./resume-payment.jsx";
import { Policy } from "./privacy.jsx";
import { OfferChoice, OfferPanel } from "./job-offers.jsx";
import { JobLink, SharedOpening } from "./job-links.jsx";
import React, {
  useState as state,
  useEffect as effect,
  useRef as ref,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Globe2,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Search,
  MapPin,
  Sparkles,
  Bookmark,
  X,
  Menu,
  Check,
  Download,
  Mail,
  BriefcaseBusiness,
  Users,
  ChevronDown,
  CalendarDays,
  Building2,
  GraduationCap,
  Plus,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import {
  templates,
  layouts,
  pdfPriceUSD,
  resumeHTML,
  resumeSnapshot,
} from "./resume.js";
import { hasPhoto } from "./reference-resume.js";
import { countries, gulf, preferCountry, regionCode } from "./regions.js";
import "./style.css";
import { ResumeStudio } from "./resume-studio.jsx";
import { ResumeFlow, exampleField, lastStep } from "./resume-flow.jsx";
import { currencies, money } from "./talent.js";
import { JobCriteria } from "./talent-ui.jsx";
import Companies, { companyLink } from "./companies.jsx";
import Company from "./company.jsx";
import { ScrollTop, reveal, pressCard, scrollBehavior } from "./motion.jsx";
import { JobBadge } from "./job-badge.jsx";
const complete = (u) => !!(u?.role || u?.recruiter);
const hiring = (to) =>
  ["post", "talent", "recruiter"].includes(to.split("?")[0]);

async function api(path, body) {
  let r = await fetch(
    "/api/" + path,
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  let d = await r
    .json()
    .catch(() => ({ error: "Service unavailable. Please try again." }));
  if (!r.ok || d.error) throw Error(d.error);
  return d;
}
const types = ["Full-time", "Part-time", "Contract", "Freelance", "Internship"],
  modes = ["Remote", "Hybrid", "On-site"];
const link = (page) => {
  location.hash = page;
};
const form = (e) => Object.fromEntries(new FormData(e.currentTarget));
const stored = (k) => {
  try {
    return JSON.parse(sessionStorage.getItem(k));
  } catch {
    return null;
  }
};
const save = (k, d) => sessionStorage.setItem(k, JSON.stringify(d));
const path = () => location.hash.slice(1) || "home";
function Brand() {
  return (
    <a className="brand" href="#home">
      <img src="/handpick.svg" alt="Handpick" width="176" height="36" />
    </a>
  );
}
function Field({ label, area, list, span = false, ...p }) {
  return (
    <label className={span ? "full" : ""}>
      {label}
      {list ? (
        <select {...p}>
          {list.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      ) : area ? (
        <textarea rows={area} {...p} />
      ) : (
        <input maxLength={120} {...p} />
      )}
    </label>
  );
}
function Modal({ children, close }) {
  const el = ref();
  effect(() => {
    let d = el.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={el}
      aria-label="Handpick"
      onCancel={close}
      onClick={(e) => {
        if (e.target === el.current) close();
      }}
    >
      <div className="modal">
        <button className="icon exit" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
function App() {
  let [route, setRoute] = state(path),
    [info, setInfo] = state({}),
    [modal, show] = state(null),
    [menu, toggle] = state(false),
    [notice, say] = state(""),
    [busy, setBusy] = state(false),
    [version, update] = state(0);
  const [page, query] = route.split("?"),
    u = info.user;
  const close = () => show(null);
  async function refresh() {
    let d = await api("me");
    setInfo(d);
    update((n) => n + 1);
    return d;
  }
  async function run(fn) {
    if (busy) return;
    setBusy(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(e.message);
    } finally {
      setBusy(false);
    }
  }
  function go(to) {
    close();
    toggle(false);
    link(to);
  }
  function login(to = route, intent) {
    toggle(false);
    show({ kind: "login", to, intent });
  }
  async function resumeAction(to, intent, user) {
    if (to.startsWith("companies")) return go(to);
    if (to === "setup") {
      sessionStorage.removeItem("nextStep");
      return go("setup");
    }
    if (intent?.pdf && stored("draft")) {
      if (path() === "builder?edit=1") return checkout("pdf", stored("draft"));
      return go("builder?download=1");
    }
    if (!complete(user)) {
      save("nextStep", { to, intent, id: user.id });
      return go("setup");
    }
    go(to);
    if (intent?.save) {
      await api("jobs/" + intent.save + "/save", {});
      await refresh();
      say("Job saved in your account.");
    }
  }
  async function created(kind) {
    const { user } = await refresh();
    const pending = stored("nextStep");
    sessionStorage.removeItem("nextStep");
    const next = pending?.id === user.id ? pending : null;
    if (next?.intent?.save) {
      await api("jobs/" + next.intent.save + "/save", {});
      await refresh();
      say("Job saved in your account.");
    } else say("Profile saved.");
    if (next?.intent?.pdf && stored("draft")) return go("builder?download=1");
    if (kind === "recruiter")
      return go(
        next?.to === "post"
          ? "post"
          : next?.to === "pricing"
            ? "pricing"
            : "talent",
      );
    if (next?.to?.startsWith("profile?job=")) return go(next.to + "&review=1");
    go(
      next?.to === "pricing"
        ? "pricing"
        : next?.to?.startsWith("jobs") || next?.to?.startsWith("job?")
          ? next.to
          : "account",
    );
  }
  function open(to) {
    if (!u) login(to);
    else if (!complete(u)) {
      save("nextStep", { to, id: u.id });
      go("setup");
    } else go(to);
  }
  function checkout(plan, draft) {
    say("");
    show({ kind: "pay", plan, draft });
  }
  function beginPayment() {
    run(async () => {
      save("afterPay", page === "pricing" ? "talent" : route);
      if (modal.plan === "pdf")
        save("resumeFormat", modal.draft.format || "pdf");
      await finish(
        await api("checkout", {
          plan: modal.plan,
          monthlyUSD:
            modal.plan === "pro" ? info.recruiterRate.monthlyUSD : undefined,
          draft: modal.draft ? resumeSnapshot(modal.draft) : undefined,
        }),
      );
    });
  }
  async function finish(result) {
    if (result.url) {
      location.assign(result.url);
      return;
    }
    await refresh();
    close();
    if (result.download) {
      go("account");
      const format = stored("resumeFormat") === "docx" ? "docx" : "pdf";
      sessionStorage.removeItem("resumeFormat");
      say("Your clean PDF and Word files are ready in your account.");
      location.assign("/api/download/" + result.download + "?format=" + format);
    } else {
      say("Recruiter access is active.");
      go(stored("afterPay") === "post" ? "post" : "company");
    }
    sessionStorage.removeItem("afterPay");
  }
  effect(() => {
    const change = () => {
      setRoute(path());
      toggle(false);
      close();
      if (!path().startsWith("builder?guide=")) window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    run(async () => {
      const args = new URLSearchParams(location.search);
      if (location.search)
        history.replaceState(null, "", location.pathname + location.hash);
      const current = await refresh();
      if (args.has("checkout"))
        await finish(await api("confirm", { id: args.get("checkout") }));
      if (args.has("signed") && current.user) {
        await resumeAction(
          stored("afterLogin") || "account",
          stored("intent"),
          current.user,
        );
        sessionStorage.removeItem("intent");
        sessionStorage.removeItem("afterLogin");
      }
      if (args.has("cancel")) {
        go(stored("afterPay") || "pricing");
        say("Checkout canceled.");
      }
      if (args.has("error")) say("Sign-in canceled or unavailable. Try again.");
    });
    return () => window.removeEventListener("hashchange", change);
  }, []);
  effect(() => {
    if (!notice) return;
    let t = setTimeout(() => say(""), 4800);
    return () => clearTimeout(t);
  }, [notice]);
  effect(() => {
    document.title =
      ({
        home: "Find a job that fits your life",
        jobs: "Find jobs",
        job: "Job details",
        talent: "Find talent",
        company: "Company dashboard",
        companies: "Company reviews",
        builder: "AI resume builder",
        post: "Post a job",
        profile: "Your profile",
        pricing: complete(u) ? "Pricing" : "Your profile",
        setup: "Create your profile",
        recruiter: "Recruiter profile",
        account: "Your account",
        privacy: "Privacy policy",
        cookies: "Cookies",
      }[page] || "Careers") + " · Handpick";
  }, [page, u]);
  const c = {
    info,
    u,
    go,
    open,
    login,
    show,
    run,
    refresh,
    close,
    say,
    busy,
    checkout,
    created,
    version,
    route,
  };
  let body;
  if (
    [
      "account",
      "profile",
      "post",
      "talent",
      "setup",
      "recruiter",
      "pricing",
    ].includes(page) &&
    !u
  )
    body = (
      <section className="narrow center">
        <h2>
          {page === "talent"
            ? "Find your next hire"
            : page === "post"
              ? "Post a job"
              : "Your Handpick account"}
        </h2>
        <p>
          {page === "talent" || page === "post"
            ? "Sign in and create a recruiter profile to start hiring."
            : "Sign in to manage your profile, applications and downloads."}
        </p>
        <button className="btn" onClick={() => login()}>
          Sign in <ArrowRight />
        </button>
      </section>
    );
  else if (
    page === "setup" ||
    (!complete(u) && ["pricing", "talent", "post", "account"].includes(page))
  )
    body = <Setup c={c} />;
  else if (hiring(page) && !u.recruiter) body = <Recruiter c={c} />;
  else if (["post", "talent"].includes(page) && !u.pro)
    body = <Pricing c={c} locked={page} />;
  else
    body = {
      home: <Home c={c} />,
      job: (
        <SharedOpening
          key={query}
          c={c}
          query={query}
          api={api}
          Detail={JobDetail}
        />
      ),
      jobs: <Jobs key={query} c={c} query={query} />,
      pricing: <Pricing c={c} />,
      recruiter: <Recruiter c={c} />,
      builder: <Builder c={c} />,
      profile: <Profile c={c} query={query} />,
      account: <Account c={c} />,
      post: <Post c={c} />,
      talent: <Talent c={c} />,
      companies: <Companies key={route} c={c} api={api} Modal={Modal} />,
      company: (
        <Company
          key={u?.pro ? "active" : "preview"}
          c={c}
          api={api}
          Modal={Modal}
        />
      ),
      unsubscribe: <Unsubscribe key={query} query={query} api={api} c={c} />,
      privacy: <Policy info={info} />,
      cookies: <Policy info={info} cookies />,
    }[page] || <Home c={c} />;
  return (
    <>
      <header className="shell top">
        <Brand />
        <nav className={menu ? "open" : ""} onClick={() => toggle(false)}>
          <a href="#jobs">Find jobs</a>
          <a
            href="#companies"
            aria-current={page === "companies" ? "page" : undefined}
          >
            Companies
          </a>
          <a
            href="#company"
            aria-current={page === "company" ? "page" : undefined}
          >
            Find talent
          </a>
          <a href="#builder">
            Resume builder{" "}
            <Sparkles className="accent" size={16} fill="currentColor" />
          </a>
          {complete(u) && <a href="#pricing">Pricing</a>}
          {!u && (
            <button className="mobile" onClick={() => login()}>
              Log in
            </button>
          )}
        </nav>
        <div className="actions">
          {u ? (
            <a className="avatar" title="My account" href="#account">
              {photoURL(u) ? (
                <img className="hp-nav-photo" src={photoURL(u)} alt={u.name} />
              ) : (
                u.name.slice(0, 1).toUpperCase()
              )}
              {info.inbox.length > 0 && <i />}
            </a>
          ) : (
            <button className="log" onClick={() => login()}>
              Log in
            </button>
          )}
          {page === "company" && !u?.pro ? (
            <button className="btn" onClick={() => open("talent")}>
              {u?.recruiter ? "See plans" : "Start hiring"} <ArrowUpRight />
            </button>
          ) : (
            <button
              className="btn"
              onClick={() => {
                if (!u) return login("setup");
                sessionStorage.removeItem("nextStep");
                go("setup");
              }}
            >
              Sign up <ArrowUpRight />
            </button>
          )}
          <button
            className="icon mobile"
            aria-label="Menu"
            aria-expanded={menu}
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main className="shell" key={page}>
        {body}
      </main>
      <ScrollTop />
      <footer>
        <div className="shell row">
          <Brand />
          <span>© {new Date().getFullYear()} Handpick</span>
          <a href="#privacy">Privacy policy</a>
          <a href="#cookies">Cookies</a>
          {complete(u) && <a href="#pricing">Pricing</a>}
          {info.demo && <small>Local demo</small>}
        </div>
      </footer>
      {modal && (
        <Modal close={close} key={modal.kind}>
          {modal.kind === "login" && (
            <>
              <Brand />
              <h2>
                {modal.to === "setup"
                  ? "Sign up for Handpick"
                  : "Welcome to Handpick"}
              </h2>
              <p>
                {modal.to === "setup"
                  ? "Create an account to find a job or hire talent. You can use both profiles with one account."
                  : ["talent", "post"].includes(modal.to)
                    ? "Sign in to create your hiring profile and find talent."
                    : "Sign in to save jobs, share your resume and manage your career."}
              </p>
              <button
                className="btn outline fullbtn"
                onClick={() => {
                  if (!info.google)
                    return say("Google sign-in needs OAuth credentials.");
                  save("afterLogin", modal.to);
                  save("intent", modal.intent || null);
                  location.assign("/api/google");
                }}
                disabled={!info.google}
              >
                <b className="google">G</b> Continue with Google
              </button>
              {!info.google && <small>Google sign-in awaits setup.</small>}
              {info.demo && (
                <>
                  <hr />
                  <h3>Try the local demo</h3>
                  <p>
                    Use sample details only. Demo accounts are shared on this
                    computer.
                  </p>
                  {[false, true].map((r) => (
                    <button
                      className={"btn fullbtn " + (r ? "outline" : "")}
                      key={String(r)}
                      onClick={() =>
                        run(async () => {
                          await api("demo", { recruiter: r });
                          const current = await refresh();
                          await resumeAction(
                            modal.to,
                            modal.intent,
                            current.user,
                          );
                        })
                      }
                    >
                      {r ? "Recruiter" : "Job seeker"} demo <ArrowRight />
                    </button>
                  ))}
                </>
              )}
              <p className="fine">
                Read our <a href="#privacy">privacy policy</a> and{" "}
                <a href="#cookies">cookie notice</a>.
              </p>
            </>
          )}
          {modal.kind === "pay" && modal.plan === "pdf" && (
            <ResumePayment
              draft={modal.draft}
              info={info}
              ready={complete(u)}
              busy={busy}
              close={close}
              pay={beginPayment}
              signIn={() => login("builder?edit=1", { pdf: true })}
              createProfile={(fields) =>
                run(async () => {
                  await api("profile", { ...fields, visible: false });
                  await refresh();
                  say("Private profile saved. Confirm payment to download.");
                })
              }
            />
          )}
          {complete(u) && modal.kind === "pay" && modal.plan === "pro" && (
            <>
              <h2>Recruiter plan</h2>
              <h2>{"$" + info.recruiterRate.monthlyUSD + " / month"}</h2>
              <span className="rate-place">
                <MapPin size={15} />
                {u.recruiter.location} · USD
              </span>
              <p>
                Post jobs, review applicants and contact candidates. Renews
                monthly until canceled.
              </p>
              {info.demo && (
                <p className="hint">
                  Demo checkout · No money will be charged.
                </p>
              )}
              {!info.billing && <p>Payments are awaiting configuration.</p>}
              <button
                className="btn fullbtn"
                disabled={busy || !info.billing}
                onClick={beginPayment}
              >
                {info.demo ? "Simulate payment" : "Continue to Stripe"}{" "}
                <ArrowRight />
              </button>
            </>
          )}
          {modal.kind === "job" && <JobDetail c={c} j={modal.job} />}
          {modal.kind === "invite" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = form(e);
                run(async () => {
                  await api("invite/" + modal.person.id, data);
                  await refresh();
                  close();
                  say(
                    modal.person.id.startsWith("example")
                      ? "Demo invitation recorded."
                      : "Invitation sent to their Handpick inbox.",
                  );
                });
              }}
            >
              <h2>Invite {modal.person.name}</h2>
              <p>
                Include your company, role and why they’d be a good fit. They’ll
                see your name and email.
              </p>
              <Field
                label="Message"
                area={5}
                required
                maxLength={1200}
                name="message"
              />
              <button className="btn fullbtn">
                Send invitation <ArrowRight />
              </button>
            </form>
          )}
          {modal.kind === "confirm" && (
            <>
              <h2>{modal.title}</h2>
              <p>{modal.text}</p>
              <button
                className="btn"
                onClick={() =>
                  run(async () => {
                    await modal.action();
                    close();
                  })
                }
              >
                Confirm
              </button>{" "}
              <button className="btn outline" onClick={close}>
                Cancel
              </button>
            </>
          )}
          {notice && (
            <div className="alert" role="status">
              {notice}
            </div>
          )}
        </Modal>
      )}
      {!modal && notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </>
  );
}
function SearchBox({ params = new URLSearchParams() }) {
  return (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault();
        const search = new URLSearchParams(form(e));
        for (const k of ["region", "company", "type", "mode", "scope"])
          if (params.get(k)) search.set(k, params.get(k));
        for (const k of ["q", "location"]) {
          const raw = search.get(k)?.trim();
          if (!raw) {
            search.delete(k);
            continue;
          }
          if (/^remote( jobs?)?$/i.test(raw)) {
            search.set("mode", "Remote");
            search.delete(k);
          } else if (regionCode(raw)) {
            search.set("region", regionCode(raw));
            search.delete(k);
            search.delete("scope");
          }
        }
        link("jobs?" + search);
      }}
    >
      <label>
        <Search />
        <input
          name="q"
          aria-label="Job title, keyword or company"
          placeholder="Job title, keyword or company"
          defaultValue={params.get("q") || ""}
        />
      </label>
      <label>
        <MapPin />
        <input
          aria-label="City or remote"
          placeholder="City, country or remote"
          name="location"
          defaultValue={params.get("location") || ""}
        />
      </label>
      <button className="btn primary">
        Search jobs <ArrowRight />
      </button>
    </form>
  );
}
function ResumeArt() {
  return (
    <div className="art" aria-hidden="true">
      <div className="paper back" />
      <div className="paper">
        <div className="person">
          <i />
          <div>
            <b>Olivia Bennett</b>
            <small>Product Designer</small>
          </div>
        </div>
        {["Profile", "Experience", "Education"].map((s) => (
          <div className="lines" key={s}>
            {s}
            <i />
            <i />
            <i />
          </div>
        ))}
      </div>
      <svg viewBox="0 0 80 84" className="stars">
        <path d="M30 15Q34 43 59 46Q34 50 30 78Q26 50 1 46Q26 42 30 15M62 0Q64 15 78 17Q64 19 62 34Q60 19 46 17Q60 15 62 0" />
      </svg>
    </div>
  );
}
function Home({ c }) {
  return (
    <>
      <section className="hero">
        <h1>
          <em>Handpick</em> a job <br />
          that fits your life.
        </h1>
        <p>
          Search local and remote jobs for free.{" "}
          <span>
            Make your profile visible so recruiters can reach out first.
          </span>
        </p>
        <SearchBox />
        <div className="popular">
          Popular{" "}
          {[
            "Sri Lanka",
            "India",
            "Gulf countries",
            "Canada",
            "USA",
            "Remote",
          ].map((v) => (
            <a
              key={v}
              href={
                "#jobs?" +
                {
                  "Sri Lanka": "region=lk",
                  India: "region=in",
                  "Gulf countries": "region=gulf",
                  Canada: "region=ca",
                  USA: "region=us",
                  Remote: "mode=Remote",
                }[v]
              }
            >
              {v}
            </a>
          ))}
        </div>
      </section>
      <div className="features">
        {[
          [
            "profile",
            "Upload your resume",
            "Get discovered by recruiters",
            "seeker",
          ],
          [
            "builder",
            "AI resume builder",
            "Choose from " + layouts.length + " templates",
            "art",
          ],
          [
            "companies",
            "Explore companies",
            "Read employee reviews",
            "employer",
          ],
        ].map(([url, title, copy, pic]) => (
          <button
            key={url}
            ref={reveal}
            className={"feature " + pic + "Card"}
            onClick={() => (url === "profile" ? c.open(url) : c.go(url))}
          >
            {pic === "art" ? (
              <ResumeArt />
            ) : (
              <img src={"/" + pic + ".webp"} alt="" />
            )}
            <span className="caption">
              <span>
                <b>{title}</b>
                <small>{copy}</small>
              </span>
              <i>
                <ArrowUpRight />
              </i>
            </span>
          </button>
        ))}
      </div>
      <Jobs c={c} home />
      <section className="banner" ref={reveal}>
        <h2>
          Let your next job <em>find you.</em>
        </h2>
        <p>
          Add your skills and turn on profile discovery to get invitations from
          recruiters, even when you haven’t applied.
        </p>
        <button className="btn" onClick={() => c.open("profile")}>
          Create a free profile <ArrowUpRight />
        </button>
      </section>
    </>
  );
}
function Preference({ value, suggested, onChange }) {
  const code = value || suggested;
  return (
    <label className="preference">
      <MapPin size={17} />
      <span>
        {countries[code] ? countries[code] + " first" : "Newest worldwide"}
      </span>
      <ChevronDown size={16} />
      <select
        aria-label="Prioritize jobs by country"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">
          Automatic · {countries[suggested] || "Worldwide"}
        </option>
        <option value="world">Newest worldwide</option>
        {Object.entries(countries).map(([k, label]) => (
          <option key={k} value={k}>
            {label} first
          </option>
        ))}
      </select>
    </label>
  );
}
function Jobs({ c, query, home }) {
  const params = new URLSearchParams(query);
  const region = params.get("region") || "";
  const mode = params.get("mode") || "";
  const anywhere = params.get("scope") === "worldwide";
  function updateFilter(key, value) {
    if (key === "region") {
      params.delete("location");
      if (regionCode(params.get("q"))) params.delete("q");
      params.delete("scope");
    }
    if (key === "mode" && value !== "Remote") params.delete("scope");
    if (key === "scope" && value) {
      params.delete("region");
      params.delete("location");
      params.set("mode", "Remote");
    }
    if (value) params.set(key, value);
    else params.delete(key);
    link(params.size ? "jobs?" + params : "jobs");
  }
  const selectRegion = (code) => updateFilter("region", code);
  const [preference, setPreference] = state(() => {
    try {
      return localStorage.getItem("handpick-country") || "";
    } catch {
      return "";
    }
  });
  const suggested = preferCountry(
    c.u?.location || c.u?.recruiter?.location,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  const customSearch = !!(
    anywhere ||
    region ||
    params.get("location") ||
    regionCode(params.get("q"))
  );
  const prefer = customSearch ? "" : preference || suggested;
  const [loading, setLoading] = state(false);
  const grid = ref(null),
    pendingRow = ref(null);
  const priority = !customSearch && (
    <Preference
      value={preference}
      suggested={suggested}
      onChange={(code) => {
        move(0);
        setPreference(code);
        try {
          localStorage.setItem("handpick-country", code);
        } catch {}
      }}
    />
  );
  const [data, fill] = state(null),
    [offset, move] = state(0);
  effect(() => {
    let active = true;
    const search = new URLSearchParams({
      ...Object.fromEntries(params),
      prefer,
      offset: home ? 0 : offset,
    });
    setLoading(true);
    api("jobs?" + search)
      .then((d) => active && fill({ ...d, prefer, next: d.jobs.length }))
      .catch((e) => c.say(e.message))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, home ? 0 : offset, prefer, home ? 0 : c.version]);
  effect(() => {
    const index = pendingRow.current;
    if (index === null) return;
    pendingRow.current = null;
    const first = grid.current?.children[index];
    if (!first) return;
    const { top } = first.getBoundingClientRect();
    if (top < innerHeight && top > 0)
      first.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  }, [data]);
  async function loadMore() {
    if (loading) return;
    setLoading(true);
    try {
      const result = await api(
        "jobs?" + new URLSearchParams({ prefer, offset: data.next }),
      );
      pendingRow.current = data.jobs.length;
      fill((old) => {
        if (old?.prefer !== prefer) return old;
        const ids = new Set(old.jobs.map((j) => j.id));
        return {
          ...old,
          total: result.total,
          jobs: [...old.jobs, ...result.jobs.filter((j) => !ids.has(j.id))],
          next: old.next + result.jobs.length,
        };
      });
    } catch (e) {
      c.say(e.message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <section className={"jobs " + (home ? "" : "inner")}>
      {!home && (
        <>
          <h2>
            {params.get("company")
              ? "Jobs at " + params.get("company")
              : "Find jobs"}
          </h2>
          <SearchBox params={params} />
          <div className="regions">
            {[
              ["", "All locations"],
              ["lk", "Sri Lanka"],
              ["in", "India"],
              ["gulf", "Gulf countries"],
              ["ca", "Canada"],
              ["us", "USA"],
            ].map(([code, name]) => (
              <button
                key={code}
                aria-pressed={region === code}
                onClick={() => selectRegion(code)}
              >
                {name}
              </button>
            ))}
            <select
              value={gulf.includes(region) ? region : ""}
              aria-label="Gulf country"
              onChange={(e) => selectRegion(e.target.value || "gulf")}
            >
              <option value="">Select Gulf country</option>
              {gulf.map((k) => (
                <option key={k} value={k}>
                  {countries[k]}
                </option>
              ))}
            </select>
            <button
              className="remote-filter"
              aria-pressed={mode === "Remote"}
              onClick={() =>
                updateFilter("mode", mode === "Remote" ? "" : "Remote")
              }
            >
              <Globe2 size={16} /> Remote only
            </button>
          </div>
          {mode === "Remote" && (
            <div className="remote-explainer">
              <div>
                <strong>
                  {anywhere ? "Work from anywhere" : "Remote jobs"}
                </strong>
                <p>
                  {anywhere
                    ? "These listings specify worldwide eligibility. Check each role for time zone and work authorization requirements."
                    : "Some employers hire remotely only in certain countries. Check the location on each listing."}
                </p>
              </div>
              <button
                className="btn outline"
                onClick={() =>
                  updateFilter("scope", anywhere ? "" : "worldwide")
                }
              >
                {anywhere ? "See all remote jobs" : "Work from anywhere"}
                <ArrowRight />
              </button>
            </div>
          )}
        </>
      )}
      <div className="row heading">
        <h2>
          {home
            ? "Latest jobs"
            : data
              ? data.total.toLocaleString("en-US") +
                " open role" +
                (data.total === 1 ? "" : "s")
              : "Searching…"}
        </h2>
        {home ? (
          <div className="row latest-tools">
            {priority}
            <a className="btn outline" href="#jobs">
              View all jobs <ArrowUpRight />
            </a>
          </div>
        ) : (
          <div className="row filters">
            {priority}
            {[modes, types].map((vals, i) => {
              let k = i ? "type" : "mode";
              return (
                <select
                  aria-label={k}
                  key={k}
                  value={params.get(k) || ""}
                  onChange={(e) => updateFilter(k, e.target.value)}
                >
                  <option value="">
                    {i ? "All job types" : "All workplaces"}
                  </option>
                  {vals.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              );
            })}
          </div>
        )}
      </div>
      {data && (
        <>
          {!!data.jobs.length ? (
            <div className="jobgrid" ref={grid}>
              {data.jobs.map((j) => (
                <Job key={j.id} j={j} c={c} />
              ))}
            </div>
          ) : (
            <div className="empty">
              <h3>No jobs match this search</h3>
              <p>Try another keyword or broaden your location.</p>
              <button
                className="btn"
                onClick={() => {
                  move(0);
                  link("jobs");
                }}
              >
                Clear search
              </button>
            </div>
          )}
          {home && data.total > data.next && (
            <div className="more-jobs">
              <button
                className="btn outline"
                disabled={loading}
                onClick={loadMore}
              >
                <Plus size={18} />
                {loading ? "Loading…" : "Show more jobs"}
              </button>
              <small aria-live="polite">
                Showing {data.jobs.length} of{" "}
                {data.total.toLocaleString("en-US")} jobs
              </small>
            </div>
          )}
          {!home && (
            <Pager
              offset={offset}
              move={(n) => {
                move(n);
                window.scrollTo({ top: 0, behavior: scrollBehavior() });
              }}
              more={data.total > offset + 12}
            />
          )}
        </>
      )}
    </section>
  );
}
function Pager({ offset, move, more }) {
  return (
    (more || offset > 0) && (
      <div className="row pager">
        {offset > 0 && (
          <button className="btn outline" onClick={() => move(offset - 12)}>
            Previous
          </button>
        )}
        {more && (
          <button className="btn" onClick={() => move(offset + 12)}>
            Next <ArrowRight />
          </button>
        )}
      </div>
    )
  );
}
function acted(c, j, k) {
  return c.info.activity?.some((a) => a.id === j.id && a.kind === k);
}
function Save({ c, j }) {
  let saved = acted(c, j, "save");
  return (
    <button
      className="icon"
      title={saved ? "Remove saved job" : "Save job"}
      aria-label={saved ? "Remove saved job" : "Save job"}
      onClick={() =>
        !c.u
          ? c.login(c.route, { save: j.id })
          : c.run(async () => {
              await api("jobs/" + j.id + "/save", { remove: !!saved });
              await c.refresh();
              c.say(
                saved
                  ? "Removed from saved jobs."
                  : "Job saved in your account.",
              );
            })
      }
    >
      <Bookmark fill={saved ? "currentColor" : "none"} size={20} />
    </button>
  );
}
function Job({ c, j }) {
  return (
    <article className="job listing" ref={reveal} onPointerDown={pressCard}>
      <div className="row">
        <JobBadge job={j} />
        <span>
          {j.owner || j.applyUrl ? (
            <a className="employer-profile" href={companyLink(j.company)}>
              {j.company}
            </a>
          ) : (
            j.company
          )}
          {j.applyUrl ? (
            <small>
              {new Date(j.created).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
              {j.feed === "Jobicy:remote" && (
                <>
                  {" "}
                  ·{" "}
                  <a
                    className="job-source"
                    href={j.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    via Jobicy
                  </a>
                </>
              )}
            </small>
          ) : (
            !j.owner && <small>Sample job</small>
          )}
        </span>
        <Save c={c} j={j} />
      </div>
      <button
        className="jobtitle"
        onClick={() => c.show({ kind: "job", job: j })}
      >
        {j.title}
      </button>
      <p>
        {j.location} · {j.mode}
      </p>
      {j.applyUrl && (j.description || j.skills) && (
        <div className="specialty">
          {[j.description, j.skills?.split(" · ")[0]]
            .filter(Boolean)
            .join(" · ")}
        </div>
      )}
      <div className="row">
        <small className="tag">{j.type}</small>
        {j.applyUrl ? (
          <button
            className="outbound"
            onClick={() => c.show({ kind: "job", job: j })}
          >
            {j.active ? "View details" : "Closed"} <ArrowRight size={16} />
          </button>
        ) : (
          <b>{j.salary}</b>
        )}
      </div>
    </article>
  );
}
function ListingDetail({ c, j }) {
  const [data, fill] = state(null),
    [retry, again] = state(0);
  effect(() => {
    let active = true;
    fill(null);
    if (j.active)
      api("job/" + j.id + "/details")
        .then((d) => active && fill(d))
        .catch(() => active && fill({ unavailable: true }));
    else fill({ closed: true });
    return () => {
      active = false;
    };
  }, [j.id, retry]);
  const date = (n) =>
    new Date(n).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  const jobicy = j.feed === "Jobicy:remote";
  const provider = jobicy
    ? "Jobicy"
    : j.applyUrl.startsWith("https://jobs.lever.co/")
      ? "Lever"
      : "SmartRecruiters";
  return (
    <article className="jobview">
      <div className="jobscroll" tabIndex={0} aria-label="Job details">
        <div className="row companyline">
          <JobBadge job={j} />
          <div>
            <strong>{j.company}</strong>{" "}
            <a
              className="review-link"
              href={companyLink(j.company)}
              onClick={c.close}
            >
              Company reviews
            </a>
            <small>Posted {date(j.created)}</small>
          </div>
        </div>
        <h2>{j.title}</h2>
        <div className="facts">
          <span>
            <MapPin />
            {j.location}
          </span>
          <span>
            <BriefcaseBusiness />
            {j.type}
          </span>
          {j.mode !== "See listing" && (
            <span>
              <Building2 />
              {j.mode}
            </span>
          )}
          {j.description && (
            <span>
              <GraduationCap />
              {j.description}
            </span>
          )}
          {!!j.created && (
            <span>
              <CalendarDays />
              Listed until{" "}
              {date(
                Math.min(data?.closes || Infinity, j.created + 30 * 86400000),
              )}
            </span>
          )}
        </div>
        {j.mode === "Remote" && (
          <p className="eligibility">
            Remote hiring location · <strong>{j.location}</strong>. Check the
            full posting for residence, time zone and work authorization
            requirements.
          </p>
        )}
        {j.skills && <p className="category">{j.skills}</p>}
        {!data && <p role="status">Loading job description…</p>}
        {data?.unavailable && (
          <p className="hint">
            The full details are available on the employer site.{" "}
            <button onClick={() => again((n) => n + 1)}>Try again</button>
          </p>
        )}
        {data?.closed && (
          <p className="hint">
            This position is no longer accepting applications.
          </p>
        )}
        {data?.stale && (
          <p>
            Showing the last available description. Check the original posting
            for updates.
          </p>
        )}
        {data?.sections?.map(({ title, text }, i) => (
          <section className="jobcopy" key={i}>
            <h3>{title}</h3>
            {text.split(/\n{2,}/).map((part, n) => (
              <p dir="auto" key={n}>
                {part}
              </p>
            ))}
          </section>
        ))}
        <p className="fine">
          Source ·{" "}
          {jobicy ? (
            <a href={j.applyUrl} target="_blank" rel="noopener noreferrer">
              Jobicy
            </a>
          ) : (
            provider
          )}
          {data?.reference && " · " + data.reference} · Last checked{" "}
          {date(j.checkedAt)}.{" "}
          {jobicy
            ? "Open Jobicy for application instructions."
            : "Apply directly with " + j.company + "."}{" "}
          Handpick does not send your profile or resume.
        </p>
        {!!j.active && !data?.closed && (
          <OfferChoice external c={c} api={api} />
        )}
      </div>
      <div className="detailbar">
        <Save c={c} j={j} />
        {!data?.closed && !!j.active ? (
          <a
            className="btn primary"
            href={j.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {jobicy ? "Apply on Jobicy" : "Apply on employer site"}{" "}
            <ArrowUpRight />
          </a>
        ) : (
          <b>Listing closed</b>
        )}
      </div>
    </article>
  );
}
function JobDetail({ c, j }) {
  return <JobApplication key={j.id} c={c} j={j} />;
}
function JobApplication({ c, j }) {
  const [matches, setMatches] = state(false);
  let applied = acted(c, j, "apply");
  const published = !!(j.owner || j.shareKey),
    mine = !!j.mine || (!!j.owner && j.owner === c.u?.id);
  if (j.applyUrl) return <ListingDetail c={c} j={j} />;

  return (
    <>
      <div className="row companyline">
        <JobBadge job={j} />
        <strong>{j.company}</strong>
        {published && (
          <a
            className="review-link"
            href={companyLink(j.company)}
            onClick={c.close}
          >
            Company reviews
          </a>
        )}
      </div>
      <h2>{j.title}</h2>
      <p>
        {j.location} · {j.mode} · {j.type}
      </p>
      <b>{j.salary}</b>
      {!!j.created && !j.preview && !!j.active && (
        <small className="expires-at">
          Listing expires{" "}
          {new Date(j.created + 30 * 86400000).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </small>
      )}
      {(j.minYears > 0 || j.budget > 0 || j.radius > 0) && (
        <p>
          {[
            j.minYears > 0 && j.minYears + "+ years of experience",
            j.budget > 0 &&
              "Monthly budget up to " + money(j.budget, j.currency),
            j.radius > 0 &&
              j.mode !== "Remote" &&
              "Preferred radius of " + j.radius + " km",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      <hr />
      <p className="pre">{j.description}</p>
      <h3>Skills</h3>
      <p>{j.skills}</p>
      {j.shareKey && !!j.active && !c.route.startsWith("job?") && (
        <JobLink job={j} compact />
      )}
      {!published && !j.preview && (
        <p className="hint">Sample job. Applications stay in this demo.</p>
      )}
      {!mine && !j.preview && (
        <>
          {!applied && !!j.active && (
            <>
              <p>
                Applying shares your current profile, email and resume with this
                employer. You can withdraw in your account.
              </p>
              <OfferChoice
                c={c}
                api={api}
                checked={matches}
                onChange={setMatches}
              />
            </>
          )}
          <div className="row">
            <button
              className="btn"
              disabled={!j.active && !applied}
              onClick={() => {
                if (!c.u && c.route.startsWith("job?")) return c.login(c.route);
                if (!c.u?.role) return c.open("profile?job=" + j.id);
                c.run(async () => {
                  await api(
                    "jobs/" + j.id + "/apply",
                    applied
                      ? { remove: true }
                      : { offers: matches && !c.info.offers?.enabled },
                  );
                  await c.refresh();
                  c.close();
                  c.say(
                    applied
                      ? "Application withdrawn."
                      : "Application submitted.",
                  );
                });
              }}
            >
              {applied
                ? "Withdraw application"
                : !j.active
                  ? "Closed"
                  : !c.u
                    ? "Sign in to apply"
                    : !c.u.role
                      ? "Complete profile to apply"
                      : "Submit application"}{" "}
              <ArrowRight />
            </button>
            {!!j.active && <Save c={c} j={j} />}
          </div>
        </>
      )}
    </>
  );
}

function Setup({ c }) {
  const pending = stored("nextStep");
  const choose = (kind) => {
    if (kind === "profile" && c.u.role) return c.go("profile");
    if (kind === "recruiter" && c.u.recruiter) return c.go("company");
    if (c.route !== "setup" || pending?.id !== c.u.id)
      save("nextStep", { to: c.route, id: c.u.id });
    c.go(kind + "?new=1");
  };
  return (
    <section className="onboard narrow center">
      <span className="eyebrow">
        {complete(c.u) ? "Signed in as " : "Step 1 of 2 · "}
        {c.u.email}
      </span>
      <h2>What brings you to Handpick?</h2>
      <p>
        {complete(c.u)
          ? "Open an existing profile or add another to your account."
          : "Choose your first profile. You can add the other one later."}
      </p>
      <div className="choices">
        <button onClick={() => choose("profile")}>
          <BriefcaseBusiness />
          <b>{c.u.role ? "My job seeker profile" : "Job seeker"}</b>
          <span>
            Find work, share your resume and get discovered by recruiters.
          </span>
          <ArrowRight />
        </button>
        <button onClick={() => choose("recruiter")}>
          <Users />
          <b>{c.u.recruiter ? "Company dashboard" : "Find talent"}</b>
          <span>Build a company profile, post jobs and invite candidates.</span>
          <ArrowRight />
        </button>
      </div>
      <button
        onClick={() =>
          c.run(async () => {
            await api("logout", {});
            sessionStorage.clear();
            await c.refresh();
            c.go("home");
          })
        }
      >
        Log out
      </button>
    </section>
  );
}
function Step() {
  return (
    <div className="row heading">
      <a href="#setup" className="row">
        <ArrowLeft size={17} />
        Change profile type
      </a>
      <span className="eyebrow">Step 2 of 2</span>
    </div>
  );
}
function Recruiter({ c }) {
  const u = c.u,
    r = u.recruiter;
  return (
    <section className="narrow">
      {c.route.includes("new=1") && <Step />}
      <h2>Your hiring profile</h2>
      <p>
        Introduce yourself and your company. Candidates will see your name and
        company on invitations.
      </p>
      <form
        className="gridform"
        onSubmit={(e) => {
          e.preventDefault();
          const data = form(e);
          c.run(async () => {
            await api("recruiter", data);
            if (!r && ["post", "talent"].includes(c.route)) {
              await c.refresh();
              return c.say("Profile saved.");
            }
            if (!r) return c.created("recruiter");
            await c.refresh();
            c.go("account");
            c.say("Profile saved.");
          });
        }}
      >
        <Field
          label="Full name"
          required
          name="name"
          defaultValue={r?.name || u.name}
        />
        <Field label="Work email" value={u.email} readOnly />
        <Field
          label="Company"
          required
          name="company"
          defaultValue={r?.company}
        />
        <Field
          label="Your position"
          required
          name="title"
          placeholder="e.g. Hiring manager"
          defaultValue={r?.title}
        />
        <Field
          label="Company location"
          span
          required
          name="location"
          defaultValue={r?.location}
          placeholder="City, country"
        />
        <small className="full company-rate-note">
          Include the country. Your company location determines the monthly Find
          talent rate.
        </small>
        <button className="btn full" disabled={c.busy}>
          {r ? "Save changes" : "Save profile"}
          <ArrowRight />
        </button>
      </form>
    </section>
  );
}
function Profile({ c, query }) {
  const params = new URLSearchParams(query);
  effect(() => {
    if (params.has("review") && c.u.role)
      c.run(async () => {
        const job = await api("job/" + params.get("job"));
        c.show({ kind: "job", job });
      });
  }, [query]);
  const u = c.u,
    [remove, set] = state(false);
  const [picture, setPicture] = state(undefined);
  const [linkedin, setLinkedin] = state(u.linkedin || "");
  function submit(e) {
    e.preventDefault();
    const b = form(e);
    if (linkedin.trim() && !linkedinProfile(linkedin))
      return c.say(linkedinHint);
    c.run(async () => {
      let pdf;
      if (b.file.size) {
        if (b.file.size > 5242880) throw Error("Choose a PDF under 5 MB.");
        pdf = await new Promise((ok, fail) => {
          let reader = new FileReader();
          reader.onload = () => ok(reader.result.split(",")[1]);
          reader.onerror = () => fail(Error("Could not read file"));
          reader.readAsDataURL(b.file);
        });
      }
      await api("profile", {
        ...b,
        pdf,
        photo: picture,
        linkedin: linkedin.trim(),
        emailAlerts: !!b.emailAlerts,
        visible: !!b.visible,
        remove,
      });
      if (params.has("new")) return c.created("seeker");
      await c.refresh();
      const job = new URLSearchParams(query).get("job");
      if (job) {
        const j = await api("job/" + job);
        c.show({ kind: "job", job: j });
        c.say("Profile saved. Review and submit your application.");
      } else {
        c.go("account");
        c.say("Profile saved.");
      }
    });
  }
  return (
    <section className="narrow">
      {params.has("new") && <Step />}
      <h2>Your candidate profile</h2>
      <p>Give recruiters a way to find you, even when you’re not applying.</p>
      <form className="gridform" onSubmit={submit}>
        <ProfilePhoto
          Modal={Modal}
          photo={picture === undefined ? photoURL(u) : picture}
          onChange={setPicture}
        />
        <Field label="Full name" name="name" defaultValue={u.name} required />
        <Field
          label="Job title"
          name="role"
          defaultValue={u.role}
          required
          placeholder="e.g. Product designer"
        />
        <Field
          label="Location"
          name="location"
          defaultValue={u.location}
          required
        />
        <Field label="Contact email" value={u.email} readOnly />
        <LinkedInField value={linkedin} change={setLinkedin} />
        <Field
          label="Skills"
          name="skills"
          area={3}
          span
          maxLength={400}
          defaultValue={u.skills}
          placeholder="Research, Figma, usability testing"
          required
        />
        <div className="full">
          <Field
            label="Relevant work experience (optional)"
            area={3}
            maxLength={1200}
            name="experience"
            defaultValue={u.experience || ""}
            placeholder="Describe your work, projects and results."
          />
        </div>
        <Field
          label="Years in this field (optional)"
          type="number"
          min="0"
          max="80"
          name="years"
          defaultValue={u.years ?? ""}
          placeholder="e.g. 4"
        />
        <div className="payfield">
          <Field
            label="Expected pay per month (optional)"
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
        <div className="full">
          {!!u.hasFile && !remove && (
            <p>
              <a href={"/api/file/" + u.id}>Current resume</a> ·{" "}
              <button type="button" onClick={() => set(true)}>
                Remove
              </button>
            </p>
          )}
          <Field
            label="Upload your resume · PDF up to 5 MB"
            name="file"
            type="file"
            accept="application/pdf"
          />
        </div>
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
        <label className="consent full">
          <input type="checkbox" name="visible" defaultChecked={!!u.visible} />
          Allow subscribed recruiters to find my profile, see my email, download
          my resume and send me invitations. I can switch this off anytime.
        </label>
        <small className="full">
          Your picture and LinkedIn link are shared with employers you apply to
          and recruiters who can see your profile. Employers you apply to and
          recruiters with discovery access can use local AI to compare skills
          and resume text with job requirements. They can also see the
          experience and expected pay you share and compare your city with the
          workplace.{" "}
          <a
            className="accent"
            target="_blank"
            rel="noopener noreferrer"
            href="#privacy"
          >
            Privacy policy
          </a>
        </small>
        <button className="btn full" disabled={c.busy}>
          Save profile <Check />
        </button>
      </form>
    </section>
  );
}
function Pricing({ c, locked }) {
  const rate = c.info.recruiterRate;
  return (
    <section className="inner center">
      <h2>{locked ? "Start hiring with Handpick" : "Simple pricing"}</h2>
      <p>
        {locked
          ? "Post an opening or search the directory for your next hire."
          : "Finding work is free. Pay only for a finished resume or a recruiting plan."}
      </p>
      <div className="plans">
        {[
          [
            "Job seeker",
            "$0",
            "Free forever",
            [
              "Search, save and apply for jobs",
              "Upload your own resume",
              "Get discovered by recruiters",
            ],
            c.u?.role ? "Edit your profile" : "Create your profile",
            "profile",
          ],
          [
            "Resume builder",
            "$" + pdfPriceUSD,
            "Per resume version",
            [
              layouts.length + " templates in five colors",
              "AI writing assistant",
              "PDF and Word with repeat downloads",
            ],
            "Build a resume",
            "builder",
          ],
          [
            "Recruiter",
            rate ? "$" + rate.monthlyUSD : "Local rate",
            rate
              ? "Per month · " + rate.market
              : "Complete your hiring profile",
            [
              "Post jobs and share direct links",
              "Find talent in the candidate directory",
              "Invite talent and review applicants",
            ],
            c.u?.pro
              ? "Company dashboard"
              : c.u?.recruiter
                ? "Subscribe"
                : "Create hiring profile",
            c.u?.pro ? "company" : locked || "talent",
          ],
        ].map(([title, price, label, benefits, cta, url], i) => (
          <article className="plan" key={title}>
            <h3>{title}</h3>
            <h2>{price}</h2>
            <p>{label}</p>
            <hr />
            {benefits.map((v) => (
              <div className="row benefit" key={v}>
                <Check size={18} />
                {v}
              </div>
            ))}
            <button
              className="btn fullbtn"
              onClick={() =>
                i === 1
                  ? c.go(url)
                  : i === 2 && c.u?.recruiter && !c.u.pro
                    ? c.checkout("pro")
                    : c.open(url)
              }
            >
              {cta}
              <ArrowUpRight />
            </button>
          </article>
        ))}
      </div>
      <p>
        All prices in USD. The recruiter plan renews monthly until canceled.
        {c.u.pro && (
          <span className="rate-context">
            Recruiter pricing is for new subscriptions. Check your billing
            account for your current rate.
          </span>
        )}
        {c.u.recruiter && !c.u.pro && (
          <span className="rate-context">
            <MapPin size={15} />
            Rate based on {c.u.recruiter.location}{" "}
            <a href="#recruiter">Edit company location</a>
          </span>
        )}
        {!c.u.recruiter && (
          <span className="rate-context">
            Your company location determines your rate when you create a hiring
            profile.
          </span>
        )}
      </p>
    </section>
  );
}
function Post({ c }) {
  return (
    <section className="narrow">
      <h2>Post a job</h2>
      <p>Describe the work, who you’re looking for and what you’ll pay.</p>
      <form
        className="gridform"
        onSubmit={(e) => {
          e.preventDefault();
          const data = form(e);
          c.run(async () => {
            const posted = await api("jobs", data);
            await c.refresh();
            c.go("company?tab=jobs&published=" + posted.shareKey);
            c.say("Job published.");
          });
        }}
      >
        <Field label="Job title" name="title" required />
        <Field
          label="Company"
          name="company"
          defaultValue={c.u?.recruiter?.company}
          required
        />
        <Field label="Location" name="location" required />
        <Field label="Salary range and currency" name="salary" required />
        <Field label="Job type" name="type" list={types} />
        <Field label="Workplace" name="mode" list={modes} />
        <Field
          label="Description and requirements"
          name="description"
          span
          area={6}
          maxLength={5000}
          required
        />
        <Field label="Skills" span name="skills" maxLength={400} required />
        <JobCriteria />
        <small className="full">
          Handpick deletes this job, its application records and its public link
          30 days after publication. You can close applications earlier.
        </small>
        <button className="btn full">
          Publish job <ArrowUpRight />
        </button>
      </form>
    </section>
  );
}
function Person({ p, c, invite }) {
  return (
    <div className="job">
      {photoURL(p) && (
        <img alt="" className="hp-headshot" src={photoURL(p)} loading="lazy" />
      )}
      <h3>{p.name}</h3>
      <LinkedInLink value={p.linkedin} />
      <p>
        {p.role} · {p.location}
      </p>
      <p>{p.skills}</p>
      <a className="email" href={"mailto:" + p.email}>
        {p.email}
      </a>
      {!!p.hasFile && (
        <a className="row download" href={"/api/file/" + p.id}>
          <Download size={16} />
          Resume PDF
        </a>
      )}
      {invite && (
        <button
          className="btn fullbtn"
          disabled={!!p.invited}
          onClick={() => c.show({ kind: "invite", person: p })}
        >
          {p.invited ? "Invitation sent" : "Send invitation"}
          <Mail />
        </button>
      )}
    </div>
  );
}
function Talent({ c }) {
  const [people, fill] = state([]),
    [query, set] = state(""),
    [offset, move] = state(0);
  effect(() => {
    let ok = true;
    api("talent?" + new URLSearchParams({ q: query, offset }))
      .then((x) => ok && fill(x))
      .catch((e) => c.say(e.message));
    return () => {
      ok = false;
    };
  }, [query, c.version, offset]);
  return (
    <section className="inner">
      <a className="row" href="#company">
        <ArrowLeft size={17} /> Company dashboard
      </a>
      <h2>Find talent</h2>
      <p>
        Search candidates who are open to being contacted. Use their details
        only for hiring.
      </p>
      <form
        className="search"
        onSubmit={(e) => {
          e.preventDefault();
          move(0);
          set(form(e).q);
        }}
      >
        <label>
          <Search />
          <input
            name="q"
            aria-label="Search candidates"
            placeholder="Name, role, skills or location"
          />
        </label>
        <button className="btn primary">
          Search <ArrowRight />
        </button>
      </form>
      {c.info.demo && <p>Profiles with example.com addresses are samples.</p>}
      <div className="jobgrid">
        {people.slice(0, 12).map((p) => (
          <Person key={p.id} p={p} c={c} invite />
        ))}
      </div>
      {!people.length && <p>No matching candidates. Try a different skill.</p>}
      <Pager more={people.length > 12} offset={offset} move={move} />
    </section>
  );
}
function Account({ c }) {
  const { u, info } = c;
  const end = async (endpoint) => {
    await api(endpoint, {});
    sessionStorage.clear();
    await c.refresh();
    c.go("home");
  };
  return (
    <section className="inner account">
      <div className="heading row">
        <div className="hp-account-person">
          {photoURL(u) && (
            <img alt="" className="hp-headshot" src={photoURL(u)} />
          )}
          <div>
            <h2>{u.name}</h2>
            <LinkedInLink value={u.linkedin} />
          </div>
        </div>
        <button
          className="btn outline"
          onClick={() => c.run(() => end("logout"))}
        >
          Log out
        </button>
      </div>
      <p>
        {u.email} · {u.pro ? "Recruiter plan active" : "Free account"} ·{" "}
        {u.recruiter?.company || ""}{" "}
        {u.role ? (u.visible ? "Discoverable" : "Private profile") : ""}
      </p>
      <div className="row">
        <a className="btn" href="#profile">
          {u.role ? "Edit profile" : "Create job seeker profile"}
        </a>
        <a className="btn outline" href="#recruiter">
          {u.recruiter ? "Edit hiring profile" : "Create hiring profile"}
        </a>
        <a className="btn" href="#company">
          Company dashboard
        </a>
        <a className="btn outline" href="#builder">
          Resume builder
        </a>
        {!!u.customer && (
          <button
            className="btn outline"
            onClick={() =>
              c.run(async () => location.assign((await api("manage", {})).url))
            }
          >
            Manage billing
          </button>
        )}
      </div>
      {!!u.role && (
        <>
          <EmailSettings c={c} api={api} />
          <OfferPanel c={c} api={api} Job={Job} />
        </>
      )}
      {info.downloads.length > 0 && (
        <>
          <h3>Purchased resumes</h3>
          {info.downloads.map((d, i) => (
            <div className="rf-purchase" key={d.id}>
              <span>
                Resume #{info.downloads.length - i} ·{" "}
                {new Date(d.created).toLocaleString()}
              </span>
              <a
                className="btn outline"
                href={"/api/download/" + d.id + "?format=pdf"}
              >
                <Download size={16} />
                PDF
              </a>
              <a
                className="btn outline"
                href={"/api/download/" + d.id + "?format=docx"}
              >
                <Download size={16} />
                Word
              </a>
            </div>
          ))}
        </>
      )}
      {(!!info.posted.length || u.pro) && (
        <>
          <h3>Your job posts</h3>
          {info.posted.map((j) => (
            <div key={j.id} className="job">
              <div className="row heading">
                <b>
                  {j.title} · {j.company}
                </b>
                {j.active ? (
                  <button
                    onClick={() =>
                      c.show({
                        kind: "confirm",
                        title: "Close this job?",
                        text: "The job will no longer appear in search.",
                        action: async () => {
                          await api("jobs/" + j.id + "/close", {});
                          await c.refresh();
                        },
                      })
                    }
                  >
                    Close job
                  </button>
                ) : (
                  "Closed"
                )}
              </div>
              {!!j.active && j.shareKey && <JobLink job={j} compact />}
              {u.pro && (
                <>
                  <p>
                    {info.applicants.filter((a) => a.job === j.id).length}{" "}
                    applicants
                  </p>
                  <div className="jobgrid">
                    {info.applicants
                      .filter((a) => a.job === j.id)
                      .map((a) => (
                        <Person key={a.id} p={a} c={c} />
                      ))}
                  </div>
                </>
              )}
            </div>
          ))}
          <div className="row">
            <a className="btn" href="#post">
              Post a job
            </a>
            <a href="#talent">Find talent ↗</a>
          </div>
        </>
      )}
      {!!u.role && (
        <>
          <h3>Invitations</h3>
          {info.inbox.map((m, i) => (
            <div className="job" key={i}>
              <b>{m.name}</b>
              <p className="pre">{m.message}</p>
              <a className="email" href={"mailto:" + m.email}>
                Reply to {m.email}
              </a>
            </div>
          ))}
          {!info.inbox.length && (
            <p>
              No invitations yet.{" "}
              {u.visible
                ? "Your profile is visible to recruiters."
                : "Turn on discovery in your profile to receive invitations."}
            </p>
          )}
        </>
      )}
      {["apply", "save"].map((k, i) => {
        const a = info.activity.filter((x) => x.kind === k);
        return (
          <div key={k}>
            <h3>{i ? "Saved jobs" : "Applications"}</h3>
            {a.length ? (
              <div className="jobgrid">
                {a.map((j) => (
                  <Job j={j} key={j.id} c={c} />
                ))}
              </div>
            ) : (
              <p>
                No {i ? "saved jobs" : "applications"} yet.{" "}
                <a href="#jobs">Browse jobs</a>
              </p>
            )}
          </div>
        );
      })}
      <hr />
      <button
        className="delete"
        onClick={() =>
          c.show({
            kind: "confirm",
            title: "Delete account?",
            text: "Your profile, job match preferences, jobs, applications, reviews, invitations, uploads and access to purchased documents will be permanently removed.",
            action: () => end("delete"),
          })
        }
      >
        Delete account
      </button>
    </section>
  );
}
function Preview({
  draft,
  sampleIndex,
  watermark = false,
  label = "Resume preview",
}) {
  const box = ref(),
    [scale, set] = state(0.5),
    [height, tall] = state(1123);
  effect(() => {
    let ro = new ResizeObserver(([e]) => set(e.contentRect.width / 794));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="preview" style={{ height: height * scale }}>
      <iframe
        tabIndex={-1}
        title={label}
        width="794"
        height={height}
        style={{ transform: "scale(" + scale + ")" }}
        srcDoc={resumeHTML(draft, sampleIndex, watermark)}
        sandbox="allow-same-origin"
        onLoad={(e) =>
          tall(Math.max(1123, e.target.contentDocument.body.offsetHeight + 1))
        }
      />
    </div>
  );
}
function Builder({ c }) {
  effect(() => {
    if (c.route === "builder?download=1" && c.u && stored("draft")) {
      c.checkout("pdf", stored("draft"));
      history.replaceState(null, "", "#builder?edit=1");
    }
  }, [c.u?.id, c.route]);
  const requested = new URLSearchParams(c.route.split("?")[1]);
  const savedDraft = stored("draft");
  const hasTemplate =
    Number.isInteger(savedDraft?.template) && !!templates[savedDraft.template];
  const editing =
    hasTemplate && (requested.has("edit") || requested.has("download"));
  const blank = {
    name: c.u?.name || "",
    email: c.u?.email || "",
    role: c.u?.role || "",
    location: c.u?.location || "",
    skills: c.u?.skills || "",
    experience: c.u?.experience || "",
    template: layouts[0].preferred,
  };
  let [d, set] = state(() => (hasTemplate ? savedDraft : blank));
  const choose = (index, content = hasTemplate ? d : blank) => {
    const next = { ...content, template: index };
    set(next);
    save("draft", next);
    c.go("builder?edit=1");
    if (editing) window.scrollTo({ top: 0, behavior: scrollBehavior() });
  };
  function loadExample(content) {
    const load = () => {
      choose(content.template ?? d.template, {
        ...content,
        stage: lastStep,
        major: exampleField(content.role),
        specialty: content.role,
      });
      c.say("Example loaded. Replace the sample details with your own.");
    };
    if (
      hasTemplate &&
      Object.entries(d).some(
        ([field, value]) =>
          field !== "template" && typeof value === "string" && value.trim(),
      )
    ) {
      c.show({
        kind: "confirm",
        title: "Replace your current draft?",
        text:
          content.template !== undefined
            ? "This will replace the draft in this tab with the example and its layout." +
              (hasPhoto(templates[content.template].layout)
                ? " The sample portrait is for illustration only."
                : "")
            : "Loading the sample will replace the details in this tab. Your template and color will stay the same.",
        action: load,
      });
    } else load();
  }
  const change = (delta) => {
    let next = { ...d, ...delta };
    set(next);
    save("draft", next);
  };
  function write(whole = false) {
    c.run(async () => {
      if (!d.role || !d.skills)
        throw Error("Enter a job title and skills first.");
      let r = await api("write", {
        whole,
        role: d.role,
        skills: d.skills,
        experience: d.experience || d.projects,
      });
      if (JSON.stringify(stored("draft")) !== JSON.stringify(d)) {
        c.say(
          "You edited your resume while the draft was being written. Your edits are safe. Try generating again.",
        );
        return;
      }
      if (whole) {
        const { experience, ...copy } = r.draft;
        change({
          ...copy,
          ...(d.experience && !r.sample
            ? { experience, experienceRows: undefined }
            : {}),
        });
        c.say(
          r.sample
            ? "Sample draft created. Check the details."
            : "Draft created. Review every section for accuracy.",
        );
        return;
      }
      change({ summary: r.text });
      c.say(
        r.sample
          ? "Sample summary added. Review and personalize it."
          : "AI summary added. Check the facts before downloading.",
      );
    });
  }
  return (
    <ResumeStudio
      editing={editing}
      guideLink={requested.get("guide")}
      showGuide={(id) =>
        c.go("builder?guide=" + id + (editing ? "&edit=1" : ""))
      }
      complete={complete(c.u)}
      useExample={loadExample}
      draft={d}
      select={choose}
      resume={hasTemplate ? () => choose(d.template) : null}
      Preview={Preview}
      Modal={Modal}
    >
      <ResumeFlow
        c={c}
        d={d}
        change={change}
        loadExample={loadExample}
        write={write}
        complete={complete(c.u)}
        Preview={Preview}
        Modal={Modal}
        Field={Field}
        ResumePhoto={ProfilePhoto}
        clear={() =>
          c.show({
            kind: "confirm",
            title: "Clear this draft?",
            text: "Your answers and customizations will be removed from this tab. You can keep the template.",
            action: async () => {
              choose(d.template, {});
            },
          })
        }
        checkout={() => {
          save("draft", d);
          c.checkout("pdf", d);
        }}
      />
    </ResumeStudio>
  );
}
createRoot(document.getElementById("root")).render(<App />);
