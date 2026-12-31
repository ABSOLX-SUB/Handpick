import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Mail,
  UserRound,
  Check,
} from "lucide-react";
import { createPortal } from "react-dom";
import { linkedinProfile, linkedinHint, photoURL } from "./profile-details.js";
import { validPhoto } from "./reference-resume.js";
import "./profile-details.css";

export function LinkedInLink({ value }) {
  const account = linkedinProfile(value);
  return account ? (
    <a
      className="hp-linkedin"
      href={account.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      <b aria-hidden="true">in</b>
      <span>linkedin.com/in/{account.username}</span>
    </a>
  ) : null;
}
export function LinkedInField({ value = "", change, saved }) {
  const bad = value.trim() && !linkedinProfile(value);
  const [touched, touch] = useState(false);
  return (
    <div className="full hp-link-field">
      <label>
        LinkedIn profile <span>· optional</span>
        <input
          name="linkedin"
          placeholder="Username or linkedin.com/in/your-name"
          maxLength={1024}
          value={value}
          onChange={(e) => change(e.target.value)}
          onBlur={() => touch(true)}
          autoCapitalize="none"
          spellCheck="false"
          aria-invalid={!!(bad && touched)}
        />
      </label>
      {bad && touched ? (
        <small className="hp-input-error" role="alert">
          {linkedinHint}
        </small>
      ) : (
        <LinkedInLink value={value} />
      )}
      {!value && saved && (
        <button
          className="hp-reuse"
          type="button"
          onClick={() => change(saved)}
        >
          Use saved LinkedIn profile
        </button>
      )}
    </div>
  );
}

export function ProfilePhoto({ photo, onChange, saved, Modal }) {
  const [error, fail] = useState(""),
    [image, setImage] = useState(null),
    [busy, setBusy] = useState(false);
  const input = useRef(null);
  useEffect(() => () => image?.close(), [image]);
  async function load(file) {
    if (!file) return;
    fail("");
    if (
      file.size > 5242880 ||
      !["image/png", "image/jpeg", "image/webp"].includes(file.type)
    )
      return fail("Choose a JPG, PNG or WebP photo up to 5 MB.");
    setBusy(true);
    try {
      const bmp = await createImageBitmap(file);
      if (!bmp.width || !bmp.height || bmp.width * bmp.height > 60000000) {
        bmp.close();
        throw Error();
      }
      setImage(bmp);
    } catch {
      fail("Could not open that file. Try a smaller JPG, PNG or WebP image.");
    } finally {
      setBusy(false);
    }
  }
  async function reuse() {
    setBusy(true);
    try {
      const response = await fetch(photoURL(saved));
      if (!response.ok) throw Error();
      await load(await response.blob());
    } catch {
      fail("Could not load your saved picture. Please upload it again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="full hp-photo">
      <button
        type="button"
        className="hp-avatar"
        aria-label="Choose profile picture"
        disabled={busy}
        onClick={() => input.current.click()}
      >
        {photo ? (
          <img src={photo} alt="Selected profile picture" />
        ) : (
          <UserRound size={33} strokeWidth={1.6} />
        )}
        <span>
          <Camera size={15} />
        </span>
      </button>
      <div>
        <strong>
          Profile picture <span>· optional</span>
        </strong>
        <small>JPG, PNG or WebP up to 5 MB</small>
        <input
          ref={input}
          type="file"
          aria-label="Profile picture"
          hidden
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            load(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <div className="hp-photo-actions">
          <button
            type="button"
            disabled={busy}
            onClick={() => input.current.click()}
          >
            {busy ? "Opening…" : photo ? "Change photo" : "Upload photo"}
          </button>
          {!!photo && (
            <button
              type="button"
              onClick={() => {
                fail("");
                onChange("");
              }}
            >
              Remove photo
            </button>
          )}
          {!photo && saved?.photoVersion && (
            <button type="button" disabled={busy} onClick={reuse}>
              Use saved photo
            </button>
          )}
        </div>
        {error && (
          <small className="hp-input-error" role="alert">
            {error}
          </small>
        )}
      </div>
      {image && (
        <PhotoCrop
          Modal={Modal}
          image={image}
          close={() => setImage(null)}
          save={(value) => {
            onChange(value);
            setImage(null);
          }}
        />
      )}
    </div>
  );
}

function PhotoCrop({ image, Modal, close, save }) {
  const canvas = useRef(null);
  const [zoom, scale] = useState(1),
    [x, panX] = useState(50),
    [y, panY] = useState(50);
  const side = Math.min(image.width, image.height) / zoom;
  useEffect(() => {
    const ctx = canvas.current.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 360, 360);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      image,
      ((image.width - side) * x) / 100,
      ((image.height - side) * y) / 100,
      side,
      side,
      0,
      0,
      360,
      360,
    );
  }, [x, y, side, image]);
  function apply() {
    for (const quality of [0.88, 0.76, 0.6, 0.4]) {
      const photo = canvas.current.toDataURL("image/jpeg", quality);
      if (validPhoto(photo)) return save(photo);
    }
  }
  return createPortal(
    <Modal close={close}>
      <div className="hp-crop">
        <h2>Frame your photo</h2>
        <div>
          <canvas
            width="360"
            height="360"
            ref={canvas}
            aria-label="Profile picture preview"
          />
        </div>
        {[
          ["Zoom", zoom, scale, 1, 3, 0.05],
          ["Horizontal", x, panX, 0, 100, 1],
          ["Vertical", y, panY, 0, 100, 1],
        ].map(([label, n, set, min, max, step]) => (
          <label key={label}>
            {label}
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={n}
              onChange={(e) => set(Number(e.target.value))}
              disabled={
                label === "Horizontal"
                  ? side === image.width
                  : label === "Vertical"
                    ? side === image.height
                    : false
              }
            />
          </label>
        ))}
        <button className="btn primary fullbtn" type="button" onClick={apply}>
          Use photo <Check size={16} />
        </button>
      </div>
    </Modal>,
    document.body,
  );
}

export function AlertNote({ c }) {
  return (
    <small>
      Up to five recent openings based on your title, skills and location, once
      a day at 8 pm Sri Lanka time. Unsubscribe anytime.{" "}
      {c.info.demo
        ? "Demo only. No emails will be sent."
        : !c.info.alerts?.configured
          ? "Delivery starts when Handpick connects its email service."
          : ""}
    </small>
  );
}
export function EmailSettings({ c, api }) {
  const [preview, show] = useState(null);
  const [customize, setCustomize] = useState(false);
  const alerts = c.info.alerts || {};
  const on = !!alerts.enabled;
  const [frequency, setFrequency] = useState(alerts.frequency || "daily");
  const [keywords, setKeywords] = useState(alerts.keywords || "");
  const [locations, setLocations] = useState(alerts.locations || "");
  const [modes, setModes] = useState(alerts.modes || []);

  useEffect(() => {
    setFrequency(alerts.frequency || "daily");
    setKeywords(alerts.keywords || "");
    setLocations(alerts.locations || "");
    setModes(Array.isArray(alerts.modes) ? alerts.modes : []);
  }, [
    alerts.frequency,
    alerts.keywords,
    alerts.locations,
    JSON.stringify(alerts.modes || []),
  ]);

  function toggle() {
    c.run(async () => {
      await api("alerts", { enabled: !on });
      await c.refresh();
      show(null);
      c.say(
        on ? "Job alert emails are off." : "Your email preference was saved.",
      );
    });
  }

  function toggleMode(mode) {
    setModes((prev) =>
      prev.includes(mode) ? prev.filter((m) => m !== mode) : [...prev, mode],
    );
  }

  function savePreferences(e) {
    e.preventDefault();
    c.run(async () => {
      await api("alerts/preferences", {
        enabled: true,
        frequency,
        keywords,
        locations,
        modes,
      });
      await c.refresh();
      show(null);
      setCustomize(false);
      c.say("Job alert preferences updated.");
    });
  }

  const activeFilters = [
    frequency === "weekly" ? "Weekly digest" : "Daily digest",
    keywords && `Keywords: ${keywords}`,
    locations && `Locations: ${locations}`,
    modes.length && modes.join(", "),
  ].filter(Boolean);

  return (
    <section className="hp-alert-card" aria-label="Job alert emails">
      <span className="offer-icon">
        <Mail size={21} />
      </span>
      <div>
        <h3>Job alert emails</h3>
        <p>
          {on ? "Subscribed · " : "Off · "}
          {c.u.email}
        </p>
        <AlertNote c={c} />
        {on && activeFilters.length > 0 && (
          <small className="hp-alert-summary">
            {activeFilters.join(" · ")}
          </small>
        )}
        <div className="hp-alert-links">
          {on && (
            <button
              type="button"
              disabled={c.busy}
              className="hp-reuse"
              onClick={() =>
                preview
                  ? show(null)
                  : c.run(async () => show((await api("alerts/preview")).jobs))
              }
            >
              {preview ? "Hide preview" : "Preview email matches"}
            </button>
          )}
          <button
            type="button"
            disabled={c.busy}
            className="hp-reuse"
            onClick={() => setCustomize((v) => !v)}
          >
            {customize ? "Close preferences" : "Alert preferences"}
          </button>
        </div>
      </div>
      <button
        className={"btn " + (on ? "outline" : "")}
        disabled={c.busy}
        onClick={toggle}
      >
        {on ? "Turn off emails" : "Turn on emails"}
      </button>
      {customize && (
        <form className="hp-alert-prefs" onSubmit={savePreferences}>
          <div className="hp-alert-grid">
            <label>
              Email frequency
              <select
                aria-label="Alert frequency"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
              >
                <option value="daily">Daily (8 pm Sri Lanka time)</option>
                <option value="weekly">Weekly digest</option>
              </select>
            </label>
            <label>
              Preferred keywords <span>· optional</span>
              <input
                type="text"
                maxLength={200}
                placeholder="e.g. React, TypeScript, Design"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
              />
            </label>
            <label>
              Preferred locations <span>· optional</span>
              <input
                type="text"
                maxLength={200}
                placeholder="e.g. Colombo, Dubai, Remote"
                value={locations}
                onChange={(e) => setLocations(e.target.value)}
              />
            </label>
            <fieldset className="hp-mode-checks">
              <legend>Work mode</legend>
              {["Remote", "Hybrid", "On-site"].map((m) => (
                <label key={m}>
                  <input
                    type="checkbox"
                    checked={modes.includes(m)}
                    onChange={() => toggleMode(m)}
                  />
                  {m}
                </label>
              ))}
            </fieldset>
          </div>
          <button type="submit" className="btn" disabled={c.busy}>
            Save alert preferences
          </button>
        </form>
      )}
      {on && preview && (
        <div className="hp-digest">
          {preview.length
            ? preview.map((j) => (
                <a key={j.id} href={"#job?ref=" + j.shareKey}>
                  <b>{j.title}</b>
                  <small>
                    {j.company} · {j.location} · {j.mode}
                  </small>
                </a>
              ))
            : "No new matches. We skip the email on days like this."}
        </div>
      )}
    </section>
  );
}
export function Unsubscribe({ query, api, c }) {
  const [done, finish] = useState(false);
  return (
    <section className="narrow">
      <h2>{done ? "You’re unsubscribed" : "Stop job alert emails?"}</h2>
      <p>
        {done
          ? "This subscription is no longer active."
          : "Your profile, applications and in-account matches will stay the same."}
      </p>
      {done ? (
        <a href="#home">Back to Handpick</a>
      ) : (
        <button
          className="btn"
          disabled={c.busy}
          onClick={() =>
            c.run(async () => {
              await api("unsubscribe", {
                token: new URLSearchParams(query).get("key"),
              });
              finish(true);
              await c.refresh();
            })
          }
        >
          Unsubscribe
        </button>
      )}
    </section>
  );
}
