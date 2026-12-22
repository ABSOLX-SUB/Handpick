import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import CandidateCall from "./candidate-call.jsx";
import Landing from "./landing.jsx";
import "@fontsource-variable/inter/index.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "../style.css";
import { api, Modal, TalentBrand, useAccount } from "../web-common.jsx";
import { ArrowRight } from "lucide-react";
import { ScrollTop } from "../motion.jsx";
import Company from "./company.jsx";
import "./talent.css";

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
          href={u.pro ? "#company" : "/#talent"}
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
          location.assign("/api/google");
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
                location.assign(user.pro ? "#company" : "/#talent");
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
        Read our <a href="/#privacy">privacy policy</a> and{" "}
        <a href="/#cookies">cookie notice</a>.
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

  async function load() {
    setError("");
    try {
      await refresh();
      setReady(true);
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    if (!invited) load();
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
    if (ready && posting && !user?.pro) location.replace("/#post");
  }, [landing, posting, ready, user?.pro, invited]);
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
          <Landing user={user} demo={info.demo} trial={info.trialDays} />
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
      ) : !ready || (posting && !user?.pro) ? (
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
