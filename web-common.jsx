import React, {
  useEffect as effect,
  useRef as ref,
  useState as state,
} from "react";
import { Check, X } from "lucide-react";

export function PlatformCredit() {
  return (
    <small className="platform-credit">
      Platform powered by <strong>Icorenic Pvt Ltd</strong>
    </small>
  );
}

// The server names both addresses when each site has its own domain.
const { jobs = "/", talent = "/talent/" } = document.documentElement.dataset;
export const site = { jobs, talent };

export const shortDate = (time) =>
  new Date(time).toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
  });

export const jobAllowance = (jobs) =>
  jobs === null
    ? "Unlimited active jobs"
    : "Up to " + jobs + " active job" + (jobs === 1 ? "" : "s");

export function PlanCard({ plan, trial, children }) {
  return (
    <article className="plan">
      <h3>{plan.name}</h3>
      <h2>{"$" + plan.monthlyUSD.toLocaleString("en-US")}</h2>
      <p>
        Per month
        {trial > 0 && " · First " + trial + " days free, no card"}
      </p>
      <hr />
      {[
        jobAllowance(plan.jobs),
        "Post jobs and share direct links",
        "Find talent in the candidate directory",
        "Invite talent and review applicants",
      ].map((benefit) => (
        <div className="row benefit" key={benefit}>
          <Check size={18} />
          {benefit}
        </div>
      ))}
      {children}
    </article>
  );
}

export function TalentBrand({ href = site.talent }) {
  return (
    <a className="talent-brand" href={href} aria-label="Handpick Talent">
      <img src="/handpick.svg" alt="Handpick" width="159" height="33" />
      <strong>Talent</strong>
    </a>
  );
}

export async function api(path, body) {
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

export const types = [
    "Full-time",
    "Part-time",
    "Contract",
    "Freelance",
    "Internship",
  ],
  modes = ["Remote", "Hybrid", "On-site"];

export const form = (e) => Object.fromEntries(new FormData(e.currentTarget));

export function Field({ label, area, list, span = false, ...p }) {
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
export function Modal({ children, close }) {
  const el = ref();
  const titleId = React.useId();
  effect(() => {
    let d = el.current;
    const heading = d.querySelector("h2, h1");
    if (heading) {
      if (!heading.id) heading.id = titleId;
      d.setAttribute("aria-labelledby", heading.id);
      d.removeAttribute("aria-label");
    }
    d.showModal();
    return () => d.close();
  }, [titleId]);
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

export function useAccount() {
  const [info, setInfo] = state({}),
    [notice, say] = state(""),
    [busy, setBusy] = state(false),
    [version, update] = state(0);
  const lastFetched = ref(0);
  async function refresh(staleMs = 0) {
    if (staleMs && Date.now() - lastFetched.current < staleMs) return info;
    let d = await api("me");
    lastFetched.current = Date.now();
    setInfo(d);
    update((n) => n + 1);
    return d;
  }
  effect(() => {
    const onVisible = () => {
      if (!document.hidden && lastFetched.current && Date.now() - lastFetched.current > 15000) {
        refresh().catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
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

  effect(() => {
    if (!notice) return;
    let t = setTimeout(() => say(""), 4800);
    return () => clearTimeout(t);
  }, [notice]);

  return { info, notice, say, busy, version, refresh, run };
}
