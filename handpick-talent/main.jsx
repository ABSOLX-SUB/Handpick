import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import CandidateCall from "./candidate-call.jsx";
import Landing from "./landing.jsx";
import "@fontsource-variable/inter/index.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "../style.css";
import { api, Modal, site, TalentBrand, useAccount } from "../web-common.jsx";
import { ArrowRight } from "lucide-react";
import { ScrollTop } from "../motion.jsx";
import Company from "./company.jsx";
import "./talent.css";

// Job and unsubscribe links shared before the sites had separate addresses.
if (/^https?:/.test(site.jobs) && /^#(job|unsubscribe)\?/.test(location.hash))
  location.replace(site.jobs + location.hash);

const currentRoute = () => location.hash.slice(1) || "home";

function CompanySignIn({ c, close }) {
  const { u, info, busy, run, notice } = c;
  return (
    <Modal close={close}>
      <TalentBrand />
      <h2>Company sign-in</h2>
      <p>
        Sign in to manage hiring for your company. New to Handpick Talent? You
        can create a company profile after signing in.
      </p>
      {u && (
        <a
          href={u.pro ? "#company" : site.jobs + "#talent"}
          className="btn fullbtn ht-continue"
        >
          <span>Continue as {u.name}</span> <ArrowRight />
        </a>
      )}
      <button
        className="btn outline fullbtn"
        disabled={!info.google || busy}
        onClick={() => {
          sessionStorage.setItem("afterLogin", JSON.stringify("talent"));
          sessionStorage.removeItem("intent");
          location.assign("/api/google?from=talent");
        }}
      >
        <b className="google">G</b> Continue with Google
      </button>
      {!info.google && <small>Google sign-in is awaiting setup.</small>}
      {info.demo && !u?.recruiter && (
        <>
          <hr />
          <button
            className="btn fullbtn"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("demo", { recruiter: true });
                const { user } = await c.refresh();
                location.assign(user.pro ? "#company" : site.jobs + "#talent");
              })
            }
          >
            Recruiter demo <ArrowRight />
          </button>
          <small>
            Use sample company details only. This demo account is shared on this
            computer.
          </small>
        </>
      )}
      {notice && <p role="alert">{notice}</p>}
      <p className="fine">
        Read our <a href={site.jobs + "#privacy"}>privacy policy</a> and{" "}
        <a href={site.jobs + "#cookies"}>cookie notice</a>.
      </p>
    </Modal>
  );
}

function TalentApp() {
  const account = useAccount();
  const { info, refresh, notice, busy, run } = account;
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [route, setRoute] = useState(currentRoute);
  const [modal, show] = useState(null);
  const invited = route.startsWith("interview?");
  const posting = route === "post";
  const user = info.user;
  const landing = route.split("?")[0] !== "company" && !posting;
  // The sample dashboard exists only in the local demo.
  const gated = ready && !landing && !user?.pro && (posting || !info.demo);

  async function load() {
    setError("");
    try {
      const current = await refresh();
      setReady(true);
      return current;
    } catch (e) {
      setError(e.message);
      return null;
    }
  }
  useEffect(() => {
    const args = new URLSearchParams(location.search);
    if (location.search)
      history.replaceState(null, "", location.pathname + location.hash);
    if (!invited) {
      load().then((current) => {
        if (args.has("signed") && current?.user) {
          sessionStorage.removeItem("afterLogin");
          sessionStorage.removeItem("intent");
          if (current.user.pro) location.hash = "company";
          else location.replace(site.jobs + "#talent");
        } else if (args.has("error")) {
          sessionStorage.removeItem("afterLogin");
          sessionStorage.removeItem("intent");
          const code = args.get("error");
          account.say(
            code === "canceled"
              ? "Google sign-in was canceled."
              : code === "unverified"
                ? "Please verify your Google account email address before signing in."
                : code === "config"
                  ? "Google sign-in is not configured yet."
                  : "Google sign-in could not be completed. Please try again.",
          );
        }
      });
    }
    const navigate = () => {
      if (invited && !currentRoute().startsWith("interview?")) load();
      setRoute(currentRoute());
      show(null);
      window.scrollTo(0, 0);
    };
    const restore = (event) => {
      if (event.persisted) load();
    };
    window.addEventListener("hashchange", navigate);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  useEffect(() => {
    document.title = invited
      ? "Your interview · Handpick Talent"
      : landing
        ? "Handpick Talent · Hire your next teammate"
        : (posting ? "Post a job" : "Company dashboard") + " · Handpick Talent";
    if (gated)
      location.replace(
        posting
          ? site.jobs + "#post"
          : user
            ? site.jobs + "#talent"
            : "#signin",
      );
  }, [landing, posting, gated, !user, invited]);
  if (invited)
    return (
      <CandidateCall
        key={route}
        invite={new URLSearchParams(route.split("?")[1]).get("key") || ""}
      />
    );
  const c = {
    ...account,
    u: user,
    show,
    route,
    go(to) {
      location.hash = to;
    },
  };
  return (
    <>
      {landing ? (
        <>
          <Landing
            user={user}
            demo={info.demo}
            trial={info.trialDays}
            trialLength={info.trialLength}
          />
          {route === "signin" &&
            (error ? (
              <Modal close={() => c.go("home")}>
                <p role="alert">{error}</p>
                <button className="btn" onClick={load}>
                  Try again
                </button>
              </Modal>
            ) : (
              ready && <CompanySignIn c={c} close={() => c.go("home")} />
            ))}
        </>
      ) : error ? (
        <div className="narrow center" role="alert">
          <p>{error}</p>
          <button className="btn" onClick={load}>
            Try again
          </button>
        </div>
      ) : !ready || gated ? (
        <p className="narrow center" role="status">
          Loading Handpick Talent…
        </p>
      ) : (
        <Company
          key={user?.pro ? user.id : "preview"}
          c={c}
          api={api}
          Modal={Modal}
        />
      )}
      <ScrollTop />
      {modal && (
        <Modal close={() => show(null)}>
          <h2>{modal.title}</h2>
          <p>{modal.text}</p>
          <button
            className="btn"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await modal.action();
                show(null);
              })
            }
          >
            Confirm
          </button>{" "}
          <button className="btn outline" onClick={() => show(null)}>
            Cancel
          </button>
          {notice && <p role="alert">{notice}</p>}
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

createRoot(document.getElementById("root")).render(<TalentApp />);
