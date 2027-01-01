import { linkedinProfile, linkedinHint, photoURL } from "./profile-details.js";
import {
  EmailSettings,
  Unsubscribe,
  ProfilePhoto,
  LinkedInLink,
} from "./profile-details.jsx";
import { ResumePayment } from "./resume-payment.jsx";
import { Policy } from "./privacy.jsx";
import { Terms } from "./terms.jsx";
import { OfferChoice, OfferPanel } from "./job-offers.jsx";
import { JobLink, SharedOpening } from "./job-links.jsx";
import {
  ApplicationsTracker,
  NotificationsPanel,
  ReportJobControl,
  VerifiedBadge,
} from "./candidate-pipeline.jsx";
import React, {
  useState as state,
  useEffect as effect,
  useRef as ref,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Bell,
  Globe2,
  Search,
  MapPin,
  Sparkles,
  Bookmark,
  X,
  Menu,
  Check,
  BriefcaseBusiness,
  Users,
  CalendarDays,
  Building2,
  GraduationCap,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import { templates, layouts, resumeHTML, resumeSnapshot } from "./resume.js";
import { hasPhoto } from "./reference-resume.js";
import {
  allCountries as countries,
  preferCountry,
  regionCode,
} from "./regions.js";
import "./style.css";
import { ResumeStudio } from "./resume-studio.jsx";
import { ResumeFlow, exampleField, lastStep } from "./resume-flow.jsx";
import { money } from "./talent.js";
import { CandidateEditor } from "./candidate-editor.jsx";
import { DigitalResume } from "./digital-resume.jsx";
import { ProfileJobs } from "./job-offers.jsx";
import Companies, { companyLink } from "./companies.jsx";
import "./company.css";
import {
  api,
  types,
  modes,
  form,
  Field,
  Modal,
  PlatformCredit,
  TalentBrand,
  shortDate,
  site,
  useAccount,
  jobAllowance,
  PlanCard,
} from "./web-common.jsx";
import { ScrollTop, reveal, pressCard, scrollBehavior } from "./motion.jsx";
import { JobBadge } from "./job-badge.jsx";
import { ReviewMotion, ProfileMotion, WritingPill } from "./feature-motion.jsx";
import { HomeClosing } from "./home-closing.jsx";
import { LatestJobRows } from "./latest-job-rows.jsx";
import { About, HowItWorks, Locations } from "./discover.jsx";
const complete = (u) => !!(u?.role || u?.recruiter);
const jobDestination = (route) =>
  typeof route === "string" && /^(jobs|job)(\?|$)/.test(route) ? route : "";
const hiring = (to) =>
  ["post", "talent", "plans", "recruiter"].includes(to.split("?")[0]);

const link = (page) => {
  location.hash = page;
};
const stored = (k) => {
  try {
    return JSON.parse(sessionStorage.getItem(k));
  } catch {
    return null;
  }
};
const save = (k, d) => sessionStorage.setItem(k, JSON.stringify(d));
const path = () => {
  const route = location.hash.slice(1);
  return !route || route.split("?")[0] === "pricing" ? "home" : route;
};
function Brand({ talent }) {
  if (talent) return <TalentBrand />;
  return (
    <a className="brand" href="#home">
      <img src="/handpick.svg" alt="Handpick" width="176" height="36" />
    </a>
  );
}
function TalentRedirect({ page, query }) {
  effect(() => {
    const route =
      page === "talent"
        ? "#company?tab=talent"
        : page === "post"
          ? "#post"
          : query
            ? "#company?" + query
            : "#company";
    location.replace(site.talent + route);
  }, [page, query]);
  return <p role="status">Opening Handpick Talent…</p>;
}
function App() {
  let [route, setRoute] = state(path),
    [modal, show] = state(null),
    [menu, toggle] = state(false);
  const { info, notice, say, busy, version, refresh, run } = useAccount();
  const [page, query] = route.split("?"),
    u = info.user;
  const companyPage =
    page === "talent" ||
    page === "post" ||
    page === "plans" ||
    route === "recruiter?from=talent";
  const close = () => show(null);
  function go(to) {
    close();
    toggle(false);
    link(to);
  }
  function login(to = route, intent) {
    toggle(false);
    show({ kind: "login", to, intent });
  }
  function profileFor(target, user = u) {
    const returnTo = jobDestination(target) || "jobs";
    if (!user) return login("profile", { returnTo });
    sessionStorage.removeItem("nextStep");
    if (user.role) return go(returnTo);
    go("profile?" + new URLSearchParams({ returnTo }));
  }
  async function resumeAction(to, intent, user) {
    if (to === "profile" && intent?.returnTo)
      return profileFor(intent.returnTo, user);
    if (to === "talent") {
      if (user.pro) return location.replace(site.talent + "#company");
      return go("talent");
    }
    if (to.startsWith("companies")) return go(to);
    if (to === "profile" || (to.split("?")[0] === "jobs" && !intent?.save)) {
      sessionStorage.removeItem("nextStep");
      return go(to);
    }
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
      return go(next?.to === "post" ? "post" : "talent");
    if (next?.to?.startsWith("profile?job=")) return go(next.to + "&review=1");
    go(
      next?.to?.startsWith("jobs") || next?.to?.startsWith("job?")
        ? next.to
        : "account?matches=1",
    );
  }
  function open(to) {
    if (!u) login(to);
    else if (!complete(u)) {
      save("nextStep", { to, id: u.id });
      go("setup");
    } else go(to);
  }
  function checkout(plan, draft, tier) {
    say("");
    show({ kind: "pay", plan, draft, tier });
  }
  function beginTrial() {
    run(async () => {
      await api("trial", {});
      location.replace(
        page === "post" ? site.talent + "#post" : site.talent + "#company",
      );
    });
  }
  function beginPayment() {
    run(async () => {
      save("afterPay", route);
      if (modal.plan === "pdf")
        save("resumeFormat", modal.draft.format || "pdf");
      await finish(
        await api("checkout", {
          plan: modal.plan,
          tier: modal.tier?.id,
          monthlyUSD: modal.tier?.monthlyUSD,
          priceUSD:
            modal.plan === "pdf"
              ? info.pdfPriceUSD
              : modal.plan === "seeker_pro"
                ? modal.tier?.priceUSD
                : undefined,
          draft: modal.draft ? resumeSnapshot(modal.draft) : undefined,
          free: modal.plan === "pdf" && info.freeResumes,
        }),
      );
    });
  }
  async function finish(result) {
    if (result.url) {
      location.assign(result.url);
      return;
    }
    close();
    if (result.download) {
      await refresh();
      go("account");
      const format = stored("resumeFormat") === "docx" ? "docx" : "pdf";
      sessionStorage.removeItem("resumeFormat");
      say("Your clean PDF and Word files are ready in your account.");
      location.assign("/api/download/" + result.download + "?format=" + format);
    } else if (result.seekerPro) {
      await refresh();
      go("account");
      say("Job Seeker Pro is now active on your account.");
    } else {
      location.replace(
        stored("afterPay") === "post"
          ? site.talent + "#post"
          : site.talent + "#company",
      );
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
      if (args.has("onepay"))
        await finish(
          await api("confirm", {
            provider: "onepay",
            orderId: args.get("onepay"),
          }),
        );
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
        go(stored("afterPay") || "home");
        say("Checkout canceled.");
      }
      if (args.has("error")) {
        sessionStorage.removeItem("intent");
        sessionStorage.removeItem("afterLogin");
        const code = args.get("error");
        say(
          code === "canceled"
            ? "Google sign-in was canceled."
            : code === "unverified"
              ? "Please verify your Google account email address before signing in."
              : code === "config"
                ? "Google sign-in is not configured yet."
                : "Sign-in canceled or unavailable. Try again.",
        );
      }
    });
    return () => window.removeEventListener("hashchange", change);
  }, []);
  effect(() => {
    document.title =
      ({
        home: "Let companies Handpick you.",
        about: "About us",
        "how-it-works": "How it works",
        locations: "Jobs by location",
        jobs: "Find jobs",
        job: "Job details",
        talent: "Handpick Talent",
        companies: "Company reviews",
        builder: "AI resume builder",
        post: "Post a job",
        profile: "Your profile",
        setup: "Create your profile",
        recruiter: "Recruiter profile",
        account: "Your account",
        privacy: "Privacy policy",
        terms: "Terms and conditions",
        refunds: "Refund policy",
        cookies: "Cookies",
      }[page] || "Careers") + " · Handpick";
  }, [page, u]);
  const c = {
    info,
    u,
    go,
    open,
    login,
    join: () => (u ? go("profile") : login("profile")),
    profileFor,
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
      "plans",
      "setup",
      "recruiter",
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
        {companyPage ? (
          <a className="btn" href={site.talent + "#signin"}>
            Sign in
          </a>
        ) : (
          <button className="btn" onClick={() => login()}>
            Sign in
          </button>
        )}
      </section>
    );
  else if (page === "setup" || (!complete(u) && page === "account"))
    body = <Setup c={c} />;
  else if (hiring(page) && !u.recruiter) body = <Recruiter c={c} />;
  else if (page === "plans" || (["post", "talent"].includes(page) && !u.pro))
    body = <RecruiterPlan c={c} />;
  else if (page === "company" || page === "post" || page === "talent")
    body = <TalentRedirect page={page} query={query} />;
  else
    body = {
      home: <Home c={c} />,
      about: <About c={c} />,
      "how-it-works": <HowItWorks c={c} />,
      locations: <Locations />,
      job: (
        <SharedOpening
          key={query}
          c={c}
          query={query}
          api={api}
          Detail={JobDetail}
        />
      ),
      jobs: u ? (
        <Jobs key={query} c={c} query={query} />
      ) : (
        <GuestJobs c={c} query={query} />
      ),
      recruiter: <Recruiter c={c} />,
      builder: <Builder c={c} />,
      profile: <Profile c={c} query={query} />,
      account: (
        <Account c={c} instant={new URLSearchParams(query).has("matches")} />
      ),
      companies: <Companies key={route} c={c} api={api} Modal={Modal} />,
      unsubscribe: <Unsubscribe key={query} query={query} api={api} c={c} />,
      privacy: <Policy info={info} />,
      terms: <Terms info={info} />,
      refunds: <Terms info={info} refunds />,
      cookies: <Policy info={info} cookies />,
    }[page] || <Home c={c} />;
  return (
    <>
      {!!info.announcement && (
        <div
          role="status"
          style={{
            background: "#141414",
            color: "#ffffff",
            fontSize: "13.5px",
            textAlign: "center",
            padding: "9px 16px",
          }}
        >
          {info.announcement}
        </div>
      )}
      <header className="shell top">
        <Brand talent={hiring(page)} />
        {companyPage ? (
          <a className="btn outline" href={site.talent}>
            Talent home
          </a>
        ) : (
          <>
            <nav className={menu ? "open" : ""} onClick={() => toggle(false)}>
              <a href="#jobs">Find jobs</a>
              <a
                href="#companies"
                aria-current={page === "companies" ? "page" : undefined}
              >
                Companies
              </a>
              <a href="#builder">
                Resume builder{" "}
                <Sparkles className="accent" size={16} fill="currentColor" />
              </a>
              <a
                href="#how-it-works"
                aria-current={page === "how-it-works" ? "page" : undefined}
              >
                How it works
              </a>
              <a
                href="#about"
                aria-current={page === "about" ? "page" : undefined}
              >
                About us
              </a>
              {!u && (
                <button className="mobile" onClick={() => login()}>
                  Log in
                </button>
              )}
            </nav>
            <div className="actions">
              {!u && (
                <button className="log" onClick={() => login()}>
                  Log in
                </button>
              )}
              {u && (info.unreadNotifications > 0 || info.notificationsTotal > 0) && (
                <button
                  type="button"
                  className={
                    "hp-bell-btn" +
                    (info.unreadNotifications > 0 ? " has-unread" : "")
                  }
                  aria-label={
                    info.unreadNotifications > 0
                      ? `${info.unreadNotifications} unread notifications`
                      : "Notification history"
                  }
                  onClick={() => {
                    if (page === "account") {
                      document
                        .getElementById("account-notifications")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    } else {
                      go("account");
                    }
                  }}
                >
                  <Bell size={18} />
                  {info.unreadNotifications > 0 && (
                    <span>{info.unreadNotifications}</span>
                  )}
                </button>
              )}
              <button
                className="btn"
                onClick={() => {
                  if (!u) return login("setup");
                  sessionStorage.removeItem("nextStep");
                  go(complete(u) ? "account" : "setup");
                }}
              >
                {u ? "My profiles" : "Sign up"}
              </button>
              <button
                className="icon mobile"
                aria-label="Menu"
                aria-expanded={menu}
                onClick={() => toggle(!menu)}
              >
                {menu ? <X /> : <Menu />}
              </button>
            </div>
          </>
        )}
      </header>
      <main className="shell" key={page}>
        {body}
      </main>
      <ScrollTop />
      {page === "home" ? (
        <HomeClosing c={c} />
      ) : (
        <footer>
          <div className="shell row">
            <Brand talent={hiring(page)} />
            <span>
              © {new Date().getFullYear()}{" "}
              {companyPage ? "Handpick Talent" : "Handpick"}
              <PlatformCredit />
            </span>
            {!companyPage && <a href={site.talent}>Handpick Talent</a>}
            <a href="#privacy">Privacy policy</a>
            <a href="#cookies">Cookies</a>
            <a href="#terms">Terms</a>
            <a href="#refunds">Refunds</a>
            {info.demo && <small>Local demo</small>}
          </div>
        </footer>
      )}
      {modal && (
        <Modal close={close} key={modal.kind}>
          {modal.kind === "login" && (
            <>
              <Brand talent={hiring(modal.to)} />
              <h2>
                {modal.intent?.returnTo
                  ? "Create your free profile"
                  : modal.to === "profile"
                    ? "Join Handpick for free"
                    : modal.to.split("?")[0] === "jobs" && !modal.intent?.save
                      ? "Log in to see more jobs"
                      : modal.to === "setup"
                        ? "Sign up for Handpick"
                        : "Welcome to Handpick"}
              </h2>
              <p>
                {modal.intent?.returnTo
                  ? modal.intent.returnTo.startsWith("job?")
                    ? "Sign in and create a free profile to read the full description. Already have a profile? Sign in to return to this job."
                    : "Sign in and create a free profile to see more jobs. We’ll bring you back to your search. Already have a profile? Just sign in."
                  : modal.to === "profile"
                    ? "Sign in to create your profile. Start with your role, location and skills. You decide when recruiters can find you."
                    : modal.to.split("?")[0] === "jobs" && !modal.intent?.save
                      ? "Search all openings, save your favourites and apply for free. We’ll take you back to your search."
                      : modal.to === "setup"
                        ? "Create an account to find a job or hire talent. You can use both profiles with one account."
                        : ["talent", "post"].includes(modal.to)
                          ? "Sign in to create your hiring profile and find talent."
                          : "Sign in to save jobs, manage your profile and check your invitations."}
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
                      {r ? "Recruiter" : "Job seeker"} demo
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
                  say(
                    info.freeResumes
                      ? "Private profile saved. Your resume is ready to download."
                      : "Private profile saved. Confirm payment to download.",
                  );
                })
              }
            />
          )}
          {modal.kind === "pay" &&
            modal.plan === "pro" &&
            info.trialDays > 0 && (
              <>
                <h2>Try it free for {info.trialDays} days</h2>
                <p className="trial-note">
                  <b>No card details needed.</b> We won’t ask for a card or any
                  other payment details.
                </p>
                {[
                  "Full recruiter access until " +
                    shortDate(Date.now() + info.trialDays * 86400000),
                  "Ends by itself, nothing to cancel",
                  "You are never charged automatically",
                ].map((v) => (
                  <div className="row benefit" key={v}>
                    <Check size={18} />
                    {v}
                  </div>
                ))}
                <p className="fine">
                  One trial per account. Paid plans start at{" "}
                  {"$" + info.plans[0].monthlyUSD} a month. Subscribing later is
                  your choice.
                </p>
                <button
                  className="btn fullbtn"
                  disabled={busy}
                  onClick={beginTrial}
                >
                  Start free trial, no card
                </button>
              </>
            )}
          {modal.kind === "pay" && modal.tier && (
            <>
              <h2>{modal.tier.name} plan</h2>
              <h2>
                {"$" + modal.tier.monthlyUSD + " / month"}
                {info.paymentCurrency === "LKR" && info.paymentRateLKR
                  ? " · LKR " +
                    Math.round(
                      modal.tier.monthlyUSD * info.paymentRateLKR,
                    ).toLocaleString("en-US")
                  : ""}
              </h2>
              <p>
                {jobAllowance(modal.tier.jobs)}.{" "}
                {info.paymentProvider === "onepay"
                  ? "Post jobs, review applicants and contact candidates for 30 days via OnePay."
                  : "Post jobs, review applicants and contact candidates. Renews monthly until canceled."}
              </p>
              {!!u.plan && (
                <p>
                  Your new plan starts today. The time left on your current plan
                  is converted by price and added.
                </p>
              )}
              {info.demo && (
                <p className="hint">
                  Demo checkout · No money will be charged.
                </p>
              )}
              <button
                className="btn fullbtn"
                disabled={busy || !info.billing}
                onClick={beginPayment}
              >
                {info.demo
                  ? "Simulate payment"
                  : info.paymentProvider === "onepay"
                    ? "Continue to OnePay"
                    : info.billing
                      ? "Continue to Stripe"
                      : "Online payments opening soon"}
              </button>
            </>
          )}
          {modal.kind === "job" && <JobDetail c={c} j={modal.job} />}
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
function SearchBox({
  params = new URLSearchParams(),
  navigate = link,
  previewRegion,
}) {
  const preview = previewRegion !== undefined;
  return (
    <form
      className="search"
      role="search"
      aria-label="Search jobs"
      onSubmit={(e) => {
        e.preventDefault();
        const search = new URLSearchParams(form(e));
        if (previewRegion && !search.get("location")?.trim()) {
          search.set("region", previewRegion);
        }
        for (const k of ["mode", "type"]) {
          if (!search.get(k)) search.delete(k);
        }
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
        navigate(search.size ? "jobs?" + search : "jobs");
      }}
    >
      <label>
        <Search />
        <input
          name="q"
          aria-label="Job title, keyword or company"
          placeholder={
            preview ? "Job title or company" : "Job title, keyword or company"
          }
          defaultValue={params.get("q") || ""}
        />
      </label>
      <label>
        <MapPin />
        <input
          aria-label="City, country or remote"
          placeholder={preview ? "City or country" : "City, country or remote"}
          name="location"
          defaultValue={params.get("location") || ""}
        />
      </label>
      {preview && (
        <div className="search-filters">
          {[
            ["type", "Job type", types],
            ["mode", "Workplace", modes],
          ].map(([name, label, options]) => (
            <div key={name}>
              <select name={name} aria-label={label} defaultValue="">
                <option value="">{label}</option>
                {options.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
      <button className="btn primary">Search jobs</button>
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
        <path d="M30 15Q34 43 59 46Q34 50 30 78Q26 50 1 46Q26 42 30 15" />
        <path d="M62 0Q64 15 78 17Q64 19 62 34Q60 19 46 17Q60 15 62 0" />
      </svg>
      <WritingPill />
    </div>
  );
}
function Home({ c }) {
  return (
    <>
      <section className="hero cv-hero">
        <h1>
          Let companies
          <br />
          <em>Handpick</em> you.
        </h1>
        <p>
          AI can make it easier to apply and harder to stand out. On Handpick,
          it helps recruiters worldwide find you for the work you do best.
        </p>
        <div className="cv-actions">
          <button className="btn primary" onClick={c.join}>
            {c.u?.role
              ? "Edit my profile"
              : c.u
                ? "Create my profile"
                : "Join with us"}
          </button>
          <button
            className="btn outline"
            onClick={() => {
              const section = document.getElementById("latest-jobs");
              section.focus({ preventScroll: true });
              section.scrollIntoView({ behavior: scrollBehavior() });
            }}
          >
            See latest jobs
          </button>
        </div>
      </section>
      <div className="features">
        {[
          [
            "profile",
            c.u?.role ? "Edit my profile" : "Create a free profile",
            "Choose when recruiters can find you",
            "upload",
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
            "company",
          ],
        ].map(([url, title, copy, pic]) => (
          <button
            key={url}
            ref={reveal}
            className={"feature " + pic + "Card"}
            onClick={() => (url === "profile" ? c.join() : c.go(url))}
          >
            {pic === "art" ? (
              <ResumeArt />
            ) : (
              <img src={"/" + pic + ".webp"} alt="" />
            )}
            {pic === "upload" && <ProfileMotion />}
            {pic === "company" && <ReviewMotion />}
            <span className="caption">
              <span>
                <b>{title}</b>
                <small>{copy}</small>
              </span>
            </span>
          </button>
        ))}
      </div>
      <LatestJobs c={c} />
    </>
  );
}

function GuestJobs({ c, query }) {
  const params = new URLSearchParams(query);
  const requested = params.get("region");
  const country = Object.hasOwn(countries, requested)
    ? requested
    : regionCode(requested);
  const description = [
    params.get("q"),
    params.get("company"),
    params.get("type"),
    params.get("mode"),
    params.get("location"),
    countries[country] || (country === "gulf" ? "Gulf countries" : ""),
  ].filter(Boolean);
  return (
    <section className="guest-jobs inner">
      <div className="guest-intro">
        <h2>Find jobs</h2>
        <p>
          {description.length
            ? "Log in for free to see results for “" +
              description.join(" · ") +
              "”."
            : "Log in for free to browse every opening, save jobs and apply."}
        </p>
        <div className="guest-actions">
          <button className="btn primary" onClick={() => c.profileFor(c.route)}>
            Create a free profile
          </button>
          <button onClick={() => c.login(c.route)}>
            Log in to see all jobs
          </button>
        </div>
      </div>
      <LatestJobs
        key={query}
        c={c}
        initial={params.get("scope") === "worldwide" ? "world" : country}
      />
    </section>
  );
}

function savedCountry() {
  try {
    return localStorage.getItem("handpick-country") || "";
  } catch {
    return "";
  }
}
function rememberCountry(code) {
  try {
    localStorage.setItem("handpick-country", code);
  } catch {}
}
function localCountry(c) {
  return preferCountry(
    c.u?.location || c.u?.recruiter?.location,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
}

function LatestJobs({ c, initial }) {
  const [manual, select] = state(() => {
    const chosen = initial || savedCountry();
    return chosen === "world" || Object.hasOwn(countries, chosen) ? chosen : "";
  });
  const region = manual === "world" ? "" : manual || localCountry(c);
  const [result, setResult] = state(null);
  const [attempt, retry] = state(0);
  const [error, setError] = state("");
  const browse = (target) => (c.u ? c.go(target) : c.login(target));
  const all = region
    ? "jobs?region=" + region
    : "jobs?mode=Remote&scope=worldwide";
  const data = result?.region === region ? result : null;
  const accountReady = c.version > 0;
  effect(() => {
    if (!accountReady) return;
    let active = true;
    setError("");
    api("jobs?preview=1&region=" + region)
      .then(({ jobs, total, worldwideTotal }) => {
        if (active) setResult({ region, jobs, total, worldwideTotal });
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [accountReady, region, attempt, c.u?.id]);
  return (
    <section
      id="latest-jobs"
      className="jobs latest-preview"
      tabIndex={-1}
      aria-labelledby="latest-title"
    >
      <div className="row heading">
        <h2 id="latest-title">
          {region ? "Latest jobs" : "Latest worldwide remote jobs"}
        </h2>
        <label className="preference">
          <MapPin size={17} />
          <span>
            {countries[region] ||
              (manual === "world" ? "Worldwide remote" : "Choose country")}
          </span>
          <select
            aria-label="Country for latest jobs"
            value={manual}
            onChange={(e) => {
              select(e.target.value);
              rememberCountry(e.target.value);
            }}
          >
            <option value="">
              Automatic · {countries[localCountry(c)] || "Worldwide remote"}
            </option>
            <option value="world">Worldwide remote</option>
            {Object.entries(countries).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <SearchBox navigate={browse} previewRegion={region} />
      {error ? (
        <div className="empty">
          <p role="alert">{error}</p>
          <button className="btn" onClick={() => retry(attempt + 1)}>
            Try again
          </button>
        </div>
      ) : !data ? (
        <p role="status">Loading the latest jobs…</p>
      ) : data.jobs.length ? (
        <LatestJobRows
          key={region}
          jobs={data.jobs}
          renderJob={(j, compact) => (
            <Job key={j.id} j={j} c={c} compact={compact} />
          )}
        />
      ) : (
        <p role="status" className="empty">
          No new openings{" "}
          {region ? "in " + countries[region] : "open worldwide"} right now. Try
          another country.
        </p>
      )}
      {data && (
        <div className="more-jobs">
          <button
            className={c.u?.role ? "btn outline" : "btn primary"}
            onClick={() => c.profileFor(data.total ? all : "jobs")}
          >
            View more jobs
          </button>
          {!c.u?.role && (
            <p className="more-profile">
              Create a free profile to see more jobs and read full descriptions.
            </p>
          )}
          {Number.isInteger(data.worldwideTotal) && (
            <small>
              <span>
                {data.total.toLocaleString("en-US")}{" "}
                {data.total === 1 ? "job" : "jobs"}{" "}
                {region
                  ? "in " +
                    (["us", "ae"].includes(region) ? "the " : "") +
                    countries[region]
                  : "open worldwide"}
              </span>
              <button
                className="worldwide-jobs"
                onClick={() => c.profileFor("jobs")}
              >
                {data.worldwideTotal.toLocaleString("en-US")}{" "}
                {data.worldwideTotal === 1 ? "job" : "jobs"} across all
                locations
              </button>
            </small>
          )}
        </div>
      )}
      <div className="popular">
        Popular
        {[
          ["Sri Lanka", "region=lk"],
          ["India", "region=in"],
          ["Gulf countries", "region=gulf"],
          ["Canada", "region=ca"],
          ["USA", "region=us"],
          ["Remote", "mode=Remote"],
          ["IT jobs", "q=IT"],
        ].map(([label, filter]) => (
          <a
            key={filter}
            href={"#jobs?" + filter}
            onClick={(e) => {
              if (c.u || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
                return;
              e.preventDefault();
              browse("jobs?" + filter);
            }}
          >
            {label}
          </a>
        ))}
        <a href="#locations">All countries</a>
      </div>
    </section>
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
function Jobs({ c, query }) {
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
  const [preference, setPreference] = state(savedCountry);
  const suggested = localCountry(c);
  const customSearch = !!(
    anywhere ||
    region ||
    params.get("location") ||
    regionCode(params.get("q"))
  );
  const prefer = customSearch ? "" : preference || suggested;
  const [loading, setLoading] = state(false);
  const priority = !customSearch && (
    <Preference
      value={preference}
      suggested={suggested}
      onChange={(code) => {
        move(0);
        setPreference(code);
        rememberCountry(code);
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
      offset,
    });
    search.delete("preview");
    setLoading(true);
    api("jobs?" + search)
      .then((d) => active && fill(d))
      .catch((e) => active && c.say(e.message))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, offset, prefer, c.version]);
  return (
    <section className="jobs inner">
      <div className="row find-heading">
        <h2>
          {params.get("company")
            ? "Jobs at " + params.get("company")
            : "Find jobs"}
        </h2>
        {c.u.role ? (
          <a className="btn outline" href="#account?matches=1">
            Jobs for you
          </a>
        ) : (
          <button className="btn primary" onClick={() => c.profileFor(c.route)}>
            Create a free profile
          </button>
        )}
      </div>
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
          value={countries[region] ? region : ""}
          aria-label="Filter by country"
          onChange={(e) => selectRegion(e.target.value)}
        >
          <option value="">Select a country</option>
          {Object.keys(countries).map((k) => (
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
            <strong>{anywhere ? "Work from anywhere" : "Remote jobs"}</strong>
            <p>
              {anywhere
                ? "These listings specify worldwide eligibility. Check each role for time zone and work authorization requirements."
                : "Some employers hire remotely only in certain countries. Check the location on each listing."}
            </p>
          </div>
          <button
            className="btn outline"
            onClick={() => updateFilter("scope", anywhere ? "" : "worldwide")}
          >
            {anywhere ? "See all remote jobs" : "Work from anywhere"}
          </button>
        </div>
      )}
      <div className="row heading">
        <h2>
          {data && !loading
            ? data.total.toLocaleString("en-US") +
              (data.category === "IT" ? " open IT role" : " open role") +
              (data.total === 1 ? "" : "s")
            : "Searching…"}
        </h2>
        <div className="row filters">
          {priority}
          {[modes, types].map((vals, i) => {
            let k = i ? "type" : "mode";
            return (
              <select
                name={k}
                aria-label={i ? "Job type" : "Workplace"}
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
      </div>
      {data && (
        <>
          {!!data.jobs.length ? (
            <div className="jobgrid">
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
          <Pager
            offset={offset}
            move={(n) => {
              move(n);
              window.scrollTo({ top: 0, behavior: scrollBehavior() });
            }}
            more={data.total > offset + 12}
          />
          {!c.u.role && (
            <aside className="job-profile-prompt">
              <div>
                <strong>Let the right jobs find you.</strong>
                <p>
                  Get personal matches and read every job description in full.
                </p>
              </div>
              <button className="btn" onClick={() => c.profileFor(c.route)}>
                Create my free profile
              </button>
            </aside>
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
            Next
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
function Job({ c, j, compact = false }) {
  return (
    <article
      className="job listing"
      ref={compact ? undefined : reveal}
      onPointerDown={pressCard}
    >
      <div className="row">
        <JobBadge job={j} />
        <span title={compact ? j.company : undefined}>
          {j.owner || j.sourceKey || j.shareKey ? (
            <a className="employer-profile" href={companyLink(j.company)}>
              {j.company}
            </a>
          ) : (
            j.company
          )}
          {j.employerVerified && <VerifiedBadge compact />}
          {j.sourceKey || j.shareKey ? (
            <small>
              {new Date(j.created).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </small>
          ) : (
            !j.owner && <small>Sample job</small>
          )}
        </span>
        <Save c={c} j={j} />
      </div>
      <button
        className="jobtitle"
        title={compact ? j.title : undefined}
        onClick={() => c.show({ kind: "job", job: j })}
      >
        {j.title}
      </button>
      <p>
        {j.location}
        {j.mode && j.mode !== "See listing" && " · " + j.mode}
      </p>
      {j.reasons?.length > 0 && (
        <div className="profile-reasons">
          <Check size={15} />
          {j.reasons.join(" · ")}
        </div>
      )}
      {!compact && !j.reasons && j.sourceKey && (j.description || j.skills) && (
        <div className="specialty">
          {[j.description, j.skills?.split(" · ")[0]]
            .filter(Boolean)
            .join(" · ")}
        </div>
      )}
      <div className="row">
        <small className="tag">{j.type}</small>
        {j.sourceKey ? (
          <button
            className="outbound"
            onClick={() => c.show({ kind: "job", job: j })}
          >
            {j.active ? "View details" : "Closed"}
          </button>
        ) : (
          <b>{j.salary}</b>
        )}
      </div>
    </article>
  );
}
function JobDescription({ c, j, limited, children }) {
  if (!limited) return children;
  const target = c.route.startsWith("job?")
    ? c.route
    : j.shareKey
      ? "job?ref=" + j.shareKey
      : "job?id=" + j.id;
  return (
    <>
      <div className="description-preview">{children}</div>
      <div className="unlock-description">
        <button
          className="btn primary"
          aria-label="Connect with us to read the full job description"
          onClick={() => c.profileFor(target)}
        >
          Connect with us
        </button>
      </div>
    </>
  );
}
function ListingDetail({ c, j }) {
  const [data, fill] = state(null),
    [retry, again] = state(0);
  const closed = !j.active || data?.closed;
  const needsProfile = !closed && !c.u?.role;
  effect(() => {
    let active = true;
    fill(null);
    if (j.active)
      api(
        "job/" + j.id + "/details?ref=" + encodeURIComponent(j.shareKey || ""),
      )
        .then((d) => active && fill(d))
        .catch(() => active && fill({ unavailable: true }));
    else fill({ closed: true });
    return () => {
      active = false;
    };
  }, [j.id, retry, c.u?.role]);
  const date = (n) =>
    new Date(n).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  return (
    <article className="jobview">
      <div className="jobscroll" tabIndex={0} aria-label="Job details">
        <div className="row companyline">
          <JobBadge job={j} />
          <div>
            <strong>{j.company}</strong>{" "}
            {j.employerVerified && <VerifiedBadge compact />}{" "}
            <a
              className="review-link"
              href={companyLink(j.company)}
              onClick={c.close}
            >
              Company reviews
            </a>
            <small>Posted {date(j.created)}</small>
          </div>
          {needsProfile && <Save c={c} j={j} />}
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
        <JobDescription c={c} j={j} limited={needsProfile}>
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
        </JobDescription>
        {!needsProfile && !closed && <OfferChoice external c={c} api={api} />}
        <ReportJobControl c={c} j={j} api={api} />
      </div>
      {!needsProfile && (
        <div className="detailbar">
          <Save c={c} j={j} />
          {closed ? (
            <b>Listing closed</b>
          ) : (
            j.applyUrl && (
              <a
                className="btn primary"
                href={j.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {j.feed === "Jobicy:remote" || j.feed === "ITPro:lk"
                  ? "Apply externally"
                  : "Apply on employer site"}
              </a>
            )
          )}
        </div>
      )}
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
  if (j.sourceKey) return <ListingDetail c={c} j={j} />;

  return (
    <>
      <div className="row companyline">
        <JobBadge job={j} />
        <strong>{j.company}</strong>
        {j.employerVerified && <VerifiedBadge compact />}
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
      <JobDescription c={c} j={j} limited={j.descriptionLimited}>
        <p className="pre">{j.description}</p>
      </JobDescription>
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
                      : "Submit application"}
            </button>
            {!!j.active && <Save c={c} j={j} />}
          </div>
          <ReportJobControl c={c} j={j} api={api} />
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
            Share your skills, explore jobs and connect with recruiters.
          </span>
        </button>
        <button onClick={() => choose("recruiter")}>
          <Users />
          <b>Handpick Talent</b>
          <span>Build a company profile, post jobs and invite candidates.</span>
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
            if (c.route === "recruiter?from=talent")
              return location.assign(site.talent + "#company");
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
          Include the country, so candidates know where you hire.
        </small>
        <button className="btn full" disabled={c.busy}>
          {r ? "Save changes" : "Save profile"}
        </button>
      </form>
    </section>
  );
}
function Profile({ c, query }) {
  const params = new URLSearchParams(query);
  const returnTo = jobDestination(params.get("returnTo"));
  effect(() => {
    if (params.has("review") && c.u.role)
      c.run(async () => {
        const job = await api("job/" + params.get("job"));
        c.show({ kind: "job", job });
      });
  }, [query]);
  const u = c.u;
  const joining =
    !u.role &&
    !params.has("job") &&
    !stored("nextStep")?.to?.startsWith("profile?job=");
  function submit(e, { career, picture, remove, linkedin }) {
    e.preventDefault();
    const b = form(e);
    if (linkedin.trim() && !linkedinProfile(linkedin))
      return c.say(linkedinHint);
    c.run(async () => {
      let pdf;
      if (b.file?.size) {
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
        career,
        pdf,
        photo: picture,
        linkedin: linkedin.trim(),
        emailAlerts: !!b.emailAlerts,
        aiConsent: c.info.aiReview ? !!b.aiConsent : undefined,
        visible: !!b.visible,
        remove,
      });
      if (params.has("new")) return c.created("seeker");
      await c.refresh();
      if (returnTo) {
        c.go(returnTo);
        c.say("Profile saved.");
        return;
      }
      const job = new URLSearchParams(query).get("job");
      if (job) {
        const j = await api("job/" + job);
        c.show({ kind: "job", job: j });
        c.say("Profile saved. Review and submit your application.");
      } else {
        c.go("account?matches=1");
        c.say("Profile saved.");
      }
    });
  }
  return (
    <section className="candidate-form">
      {params.has("new") && <Step />}
      <CandidateEditor
        c={c}
        joining={joining}
        submit={submit}
        returnTo={returnTo}
      />
    </section>
  );
}
function RecruiterPlan({ c }) {
  const { trialDays, billing, privacy, plans, paymentProvider } = c.info;
  const { pro, plan: current } = c.u;
  const trial = pro ? 0 : trialDays;
  // Without a payment gateway, only the free trial can be started.
  const closed = !trial && !billing;
  const owned = plans.findIndex((p) => p.id === current?.id);
  const upgrades = owned >= 0 && paymentProvider !== "stripe";
  return (
    <section className="inner center">
      <h2>{pro ? "Recruiter plans" : "Start hiring with Handpick"}</h2>
      <p>Post an opening or search the directory for your next hire.</p>
      {!!c.u.trialEnds && !c.u.pro && (
        <p className="trial-note" role="status">
          <b>Your free trial ended on {shortDate(c.u.trialEnds)}.</b> Nothing
          was charged. Your hiring profile, shortlist and invitations are saved.
          {closed && " Paid plans are not open yet."}
          {closed && privacy?.email && (
            <>
              {" "}
              To keep hiring, email{" "}
              <a href={"mailto:" + privacy.email}>{privacy.email}</a>.
            </>
          )}
        </p>
      )}
      {pro && !current && (
        <p className="trial-note" role="status">
          Your current access has no job limit. You can choose a plan when it
          ends.
        </p>
      )}
      <div className="plans">
        {plans.map((plan, i) => (
          <PlanCard
            key={plan.id}
            plan={i === owned ? { ...plan, jobs: current.jobs } : plan}
            trial={trial}
          >
            {i === owned ? (
              <p>
                <b>Your current plan</b>
              </p>
            ) : trial ? (
              <button
                className="btn fullbtn"
                onClick={() => c.checkout("pro")}
              >
                Start free trial
              </button>
            ) : (
              !closed &&
              (!pro || (upgrades && i > owned)) && (
                <button
                  className="btn fullbtn"
                  aria-label={"Choose the " + plan.name + " plan"}
                  onClick={() => c.checkout("pro", undefined, plan)}
                >
                  Choose {plan.name}
                </button>
              )
            )}
          </PlanCard>
        ))}
      </div>
      <p>
        {closed && <b>Paid plans open soon. </b>}
        All prices in USD.{" "}
        {paymentProvider === "onepay"
          ? "Each payment covers 30 days."
          : "A paid recruiter plan renews monthly until canceled."}
        {trial > 0 &&
          " New recruiters get " +
            trial +
            " days free with no card details. The trial ends by itself and never turns into a paid plan."}
      </p>
    </section>
  );
}
function Account({ c, instant }) {
  const { u, info } = c;
  const [resume, viewResume] = state(false);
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
        <div className="row" style={{ gap: "10px" }}>
          {info.admin && (
            <a className="btn" href={info.admin}>
              Admin console
            </a>
          )}
          <button
            className="btn outline"
            onClick={() => c.run(() => end("logout"))}
          >
            Log out
          </button>
        </div>
      </div>
      <p>
        {[
          u.email,
          !u.pro
            ? "Free account"
            : u.trialEnds
              ? "Free trial until " + shortDate(u.trialEnds)
              : (info.plans.find((p) => p.id === u.plan?.id)?.name ||
                  "Recruiter") + " plan active",
          u.recruiter?.company,
          u.role ? (u.visible ? "Discoverable" : "Private profile") : "",
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <div className="row">
        <a className="btn" href="#profile">
          {u.role ? "Edit profile" : "Create job seeker profile"}
        </a>
        {!!u.role && (
          <button className="btn outline" onClick={() => viewResume(true)}>
            View digital resume
          </button>
        )}
        {!!u.role && !instant && (
          <a className="btn primary" href="#account?matches=1">
            Find jobs for me
          </a>
        )}
        <a className="btn outline" href="#recruiter">
          {u.recruiter ? "Edit hiring profile" : "Create hiring profile"}
        </a>
        <a
          className="btn"
          href={u.recruiter ? site.talent + "#company" : site.talent}
        >
          Handpick Talent
        </a>
        <a className="btn outline" href="#builder">
          Resume builder
        </a>
        {u.pro && (
          <a className="btn outline" href="#plans">
            See plans
          </a>
        )}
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
          {resume && (
            <Modal close={() => viewResume(false)}>
              <DigitalResume person={u} />
            </Modal>
          )}
          {instant && <ProfileJobs c={c} api={api} Job={Job} />}
          <NotificationsPanel c={c} api={api} />
          <EmailSettings c={c} api={api} />
          <OfferPanel c={c} api={api} Job={Job} settingsOnly={instant} />
        </>
      )}
      {!u.role && <NotificationsPanel c={c} api={api} />}
      {(() => {
        const careerPlus = info.seekerPlans?.find(
          (p) => p.id === "career_plus" && p.active,
        );
        if (!u.role || (!careerPlus && !u.seekerPro)) return null;
        return (
          <section className="hp-seeker-plan-banner" aria-label="Job Seeker plan">
            <div>
              <h3>
                {careerPlus?.name || "Job Seeker Pro"}{" "}
                {u.seekerPro && (
                  <span className="hp-status-pill tone-ok">
                    Active until {shortDate(u.seekerProUntil)}
                  </span>
                )}
              </h3>
              <p>
                {careerPlus?.description ||
                  "Unlimited watermark-free resume exports and priority matching."}
              </p>
            </div>
            {!u.seekerPro && careerPlus && (
              <button
                type="button"
                className="btn primary"
                disabled={c.busy}
                onClick={() =>
                  c.run(async () => {
                    const res = await api("checkout", {
                      plan: "seeker_pro",
                      priceUSD: careerPlus.priceUSD,
                    });
                    if (res.url) location.assign(res.url);
                    else {
                      await c.refresh();
                      c.say(`${careerPlus.name} is now active.`);
                    }
                  })
                }
              >
                Upgrade · ${careerPlus.priceUSD}/mo
              </button>
            )}
          </section>
        );
      })()}
      {info.downloads.length > 0 && (
        <>
          <h3>Your resumes</h3>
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
                PDF
              </a>
              <a
                className="btn outline"
                href={"/api/download/" + d.id + "?format=docx"}
              >
                Word
              </a>
            </div>
          ))}
        </>
      )}
      {!!info.posted.length && !u.pro && (
        <>
          <h3>Your job posts</h3>
          {info.posted.map((j) => (
            <div className="job" key={j.id}>
              <b>
                {j.title} · {j.company}
              </b>
              {j.active ? (
                <button
                  className="btn outline"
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
                <p>Closed</p>
              )}
              {!!j.active && j.shareKey && <JobLink job={j} compact />}
            </div>
          ))}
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
      <ApplicationsTracker c={c} api={api} />
      {(() => {
        const savedJobs = info.activity.filter((x) => x.kind === "save");
        return (
          <section className="hp-account-section" aria-label="Saved jobs">
            <div className="hp-section-head">
              <h3>Saved jobs{savedJobs.length ? ` (${savedJobs.length})` : ""}</h3>
              <a href="#jobs">Browse jobs</a>
            </div>
            {savedJobs.length ? (
              <div className="jobgrid">
                {savedJobs.map((j) => (
                  <Job j={j} key={j.id} c={c} />
                ))}
              </div>
            ) : (
              <p>
                No saved jobs yet. Bookmark openings while browsing to compare and apply later.
              </p>
            )}
          </section>
        );
      })()}
      <hr />
      <button
        className="delete"
        onClick={() =>
          c.show({
            kind: "confirm",
            title: "Delete account?",
            text:
              "Your profile, job match preferences, jobs, applications, reviews, invitations, uploads and access to purchased documents will be permanently removed." +
              (info.trialDays
                ? ""
                : " You cannot start another free trial with the same Google account."),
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
    set((prev) => {
      const next = { ...prev, ...delta };
      save("draft", next);
      return next;
    });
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
      free={c.info.freeResumes}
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
