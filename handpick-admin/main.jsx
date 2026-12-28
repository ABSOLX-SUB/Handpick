import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import {
  Activity,
  BriefcaseBusiness,
  CreditCard,
  Database,
  ExternalLink,
  Flag,
  KeyRound,
  HardDriveDownload,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import "./admin.css";
import {
  AuditPanel,
  ControlsPanel,
  JobsPanel,
  ModerationPanel,
  OperationsPanel,
  OrdersPanel,
  UsersPanel,
  addPasskey,
  adminApi,
  confirmPasskey,
  fmtBytes,
  fmtDate,
} from "./admin-panels.jsx";

const site = {
  jobs: document.documentElement.dataset.jobs || "/",
  talent: document.documentElement.dataset.talent || "/talent/",
};

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "users", label: "Users & Access", icon: Users },
  { id: "jobs", label: "Jobs", icon: BriefcaseBusiness },
  { id: "orders", label: "Billing & Orders", icon: CreditCard },
  { id: "moderation", label: "Moderation", icon: Flag },
  { id: "operations", label: "Operations", icon: Database },
  { id: "controls", label: "Platform Controls", icon: SlidersHorizontal },
  { id: "audit", label: "Audit Log", icon: ScrollText },
];

const routeFromHash = () => {
  const id = location.hash.slice(1).split("?")[0];
  return NAV_ITEMS.some((n) => n.id === id) ? id : "overview";
};

function OverviewPanel({ notify, onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");

  async function load() {
    setLoading(true);
    try {
      setData(await adminApi("overview"));
    } catch (e) {
      notify(e.message, true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function quickOp(key, endpoint, okMsg) {
    setBusy(key);
    try {
      const r = await adminApi(endpoint, { body: {} });
      notify(typeof okMsg === "function" ? okMsg(r) : okMsg);
      await load();
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy("");
    }
  }

  if (loading && !data) {
    return (
      <div className="panel">
        <div className="panel-body" style={{ display: "grid", gap: 14 }}>
          <div className="skeleton" style={{ height: 48 }} />
          <div className="skeleton" style={{ height: 120 }} />
          <div className="skeleton" style={{ height: 180 }} />
        </div>
      </div>
    );
  }
  if (!data) return null;

  const { kpis, revenue, system, integrations, settings, recentAudit } = data;

  return (
    <>
      {settings.maintenanceMode && (
        <div className="banner danger">
          <span>
            <strong>Maintenance mode is active.</strong> Non-admin mutations are blocked across both sites.
          </span>
          <button
            type="button"
            className="btn sm"
            onClick={() => onNavigate("controls")}
          >
            Open Controls
          </button>
        </div>
      )}

      <div className="kpi-strip">
        <div className="kpi-cell">
          <span className="kpi-label">Total Accounts</span>
          <strong className="kpi-val num">{kpis.totalUsers.toLocaleString()}</strong>
          <span className="kpi-sub">
            {kpis.recruiters} recruiters · {kpis.candidates} candidates
          </span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Active Recruiter Pro</span>
          <strong className="kpi-val num">{kpis.activePro.toLocaleString()}</strong>
          <span className="kpi-sub">
            {kpis.activeTrials} active trials · {kpis.suspendedUsers} suspended
          </span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Active Jobs</span>
          <strong className="kpi-val num">{kpis.activeJobs.toLocaleString()}</strong>
          <span className="kpi-sub">
            {kpis.directJobs} direct · {kpis.importedJobs.toLocaleString()} imported
          </span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Settled Revenue</span>
          <strong className="kpi-val num">${revenue.totalUSD.toLocaleString()}</strong>
          <span className="kpi-sub">
            {revenue.paidOrders} paid · {revenue.pendingOrders} pending
          </span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Candidate Activity</span>
          <strong className="kpi-val num">{kpis.applications.toLocaleString()}</strong>
          <span className="kpi-sub">
            apps · {kpis.resumeDownloads} resumes · {kpis.invites} invites
          </span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Moderation &amp; Queues</span>
          <strong className="kpi-val num">{kpis.flaggedReviews}</strong>
          <span className="kpi-sub">
            flagged reviews · {kpis.voiceInterviews} active AI interviews
          </span>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>System Quick Actions</h2>
          <div className="toolbar-group">
            <button
              type="button"
              className="btn dark sm"
              disabled={Boolean(busy)}
              onClick={() =>
                quickOp("backup", "operations/backup", "Verified SQLite backup created")
              }
            >
              <HardDriveDownload size={14} />{" "}
              {busy === "backup" ? "Backing up…" : "Backup DB now"}
            </button>
            <button
              type="button"
              className="btn sm"
              disabled={Boolean(busy) || system.syncInProgress}
              onClick={() =>
                quickOp("sync", "operations/sync", "Manual job-board sync started")
              }
            >
              <RefreshCw size={14} />{" "}
              {system.syncInProgress ? "Sync running…" : "Sync job feeds"}
            </button>
            <button
              type="button"
              className="btn sm"
              disabled={Boolean(busy)}
              onClick={() =>
                quickOp(
                  "cleanup",
                  "operations/cleanup",
                  (r) =>
                    `Cleaned ${r.expiredJobs} jobs, ${r.expiredSessions} sessions, ${r.expiredOauth} OAuth states`,
                )
              }
            >
              <Database size={14} /> Run data hygiene
            </button>
            <button type="button" className="btn sm" onClick={load}>
              <Activity size={14} /> Refresh metrics
            </button>
          </div>
        </div>
        <div className="panel-body">
          <div className="health-grid-3">
            <div className="health-item">
              <span>Runtime</span>
              <strong>
                {system.nodeVersion} · {system.memoryMB} MB RSS
              </strong>
            </div>
            <div className="health-item">
              <span>Database size</span>
              <strong className="num">{fmtBytes(system.dbSizeBytes)}</strong>
            </div>
            <div className="health-item">
              <span>Latest backup</span>
              <strong>
                {system.latestBackup ? fmtDate(system.latestBackup.created) : "None yet"}
              </strong>
            </div>
            <div className="health-item">
              <span>Latest job sync</span>
              <strong>
                {system.latestImport
                  ? `${system.latestImport.status} (${system.latestImport.listings} jobs)`
                  : "None yet"}
              </strong>
            </div>
            <div className="health-item">
              <span>OpenAI CV Review</span>
              <span className={"pill " + (integrations.aiCvReviewEffective ? "ok" : "")}>
                {integrations.aiCvReviewEffective ? "Active" : "Local only"}
              </span>
            </div>
            <div className="health-item">
              <span>Payment Gateway</span>
              <span
                className={
                  "pill " + (integrations.onepay || integrations.stripe ? "ok" : "warn")
                }
              >
                {integrations.onepay
                  ? `OnePay (${integrations.onepayCurrency})`
                  : integrations.stripe
                    ? "Stripe"
                    : "Not set"}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>Recent Admin Activity</h2>
          <button
            type="button"
            className="btn sm"
            onClick={() => onNavigate("audit")}
          >
            View full audit log
          </button>
        </div>
        {!recentAudit.length ? (
          <div className="empty">No administrative actions recorded yet.</div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Summary</th>
                </tr>
              </thead>
              <tbody>
                {recentAudit.map((row) => (
                  <tr key={row.id}>
                    <td><span className="cell-sub">{fmtDate(row.created)}</span></td>
                    <td>{row.actor_email}</td>
                    <td><code>{row.action}</code></td>
                    <td>{row.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

function PasskeyGate({ registered, onDone, onSignOut }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await (registered ? confirmPasskey() : addPasskey(code.trim()));
      await onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <div className="gate-wrap">
      <form className="gate-box" onSubmit={submit}>
        <div className="gate-brand">
          <span className="gate-mark">
            <ShieldCheck size={18} />
          </span>
          Handpick Admin
        </div>
        <h1>{registered ? "Confirm it's you" : "Set up your passkey"}</h1>
        <p>
          {registered
            ? "Use your fingerprint, face or device PIN to open the dashboard."
            : "Enter the one-time setup code from the server. Your device will then ask for your fingerprint, face or PIN."}
        </p>
        {!registered && (
          <input
            className="input"
            aria-label="Setup code"
            placeholder="Setup code"
            autoComplete="off"
            spellCheck="false"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            style={{ width: "100%", marginBottom: 14 }}
          />
        )}
        {error && (
          <div
            className="banner danger"
            role="alert"
            style={{ marginBottom: 14 }}
          >
            <span>{error}</span>
          </div>
        )}
        <div className="gate-actions">
          <button className="btn dark full" disabled={busy}>
            <KeyRound size={15} />{" "}
            {registered ? "Continue with passkey" : "Create passkey"}
          </button>
          <button type="button" className="btn full" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </form>
    </div>
  );
}

function AdminApp() {
  const [me, setMe] = useState(null);
  const [passkey, setPasskey] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(routeFromHash);
  const [compact, setCompact] = useState(false);
  const [toast, setToast] = useState(null);
  const [flagCount, setFlagCount] = useState(0);
  const mobileNavRef = useRef(null);

  const authError = new URLSearchParams(location.search).get("error");

  function notify(message, isError = false) {
    setToast({ message, isError });
  }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  async function refreshSession() {
    setLoading(true);
    try {
      const res = await fetch("/api/me", { credentials: "same-origin" });
      const data = await res.json();
      const status = data.admin ? await adminApi("passkey") : null;
      setPasskey(status);
      setMe(data);
      if (status?.verified) {
        adminApi("overview")
          .then((ov) => setFlagCount(ov?.kpis?.flaggedReviews || 0))
          .catch(() => {});
      }
    } catch {
      notify("Unable to reach Handpick API.", true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshSession();
    const onHash = () => setTab(routeFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function navigate(next) {
    location.hash = next;
    setTab(next);
    if (mobileNavRef.current?.open) mobileNavRef.current.close();
  }

  async function signOut() {
    await fetch("/api/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    if (!me.demo) return location.assign(site.talent);
    await refreshSession();
  }

  async function demoAdminSignIn() {
    await fetch("/api/demo", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recruiter: true }),
    });
    await refreshSession();
  }

  if (loading && !me) {
    return (
      <div className="gate-wrap">
        <div className="gate-box">
          <div className="gate-brand">
            <span className="gate-mark">
              <ShieldCheck size={18} />
            </span>
            Handpick Admin
          </div>
          <div className="skeleton" style={{ height: 22, marginBottom: 12 }} />
          <div className="skeleton" style={{ height: 14, width: "75%" }} />
        </div>
      </div>
    );
  }

  if (!me?.user) {
    return (
      <div className="gate-wrap">
        <div className="gate-box">
          <div className="gate-brand">
            <span className="gate-mark">
              <ShieldCheck size={18} />
            </span>
            Handpick Admin
          </div>
          <h1>Platform administrator sign-in</h1>
          <p>
            Sign in with an authorized Google account listed in{" "}
            <code>ADMIN_EMAILS</code> to manage Handpick and Handpick Talent.
          </p>
          {authError && (
            <div className="banner danger" style={{ marginBottom: 14 }}>
              <span>
                {authError === "suspended"
                  ? "This account is suspended."
                  : authError === "canceled"
                    ? "Google sign-in was canceled."
                    : "Sign-in failed. Try again with an authorized Google account."}
              </span>
            </div>
          )}
          <div className="gate-actions">
            {me?.google && (
              <button
                type="button"
                className="btn dark full"
                onClick={() => location.assign("/api/google?from=admin")}
              >
                Continue with Google
              </button>
            )}
            {me?.demo && (
              <button
                type="button"
                className="btn primary full"
                onClick={demoAdminSignIn}
              >
                Local demo admin sign-in
              </button>
            )}
            <a className="btn full" href={site.jobs}>
              Return to Handpick
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (!me.admin) {
    return (
      <div className="gate-wrap">
        <div className="gate-box">
          <div className="gate-brand">
            <span className="gate-mark">
              <ShieldCheck size={18} />
            </span>
            Handpick Admin
          </div>
          <h1>Administrator access required</h1>
          <p>
            Signed in as <strong>{me.user.email}</strong>, which is not listed in{" "}
            <code>ADMIN_EMAILS</code> on this server.
          </p>
          <div className="gate-actions">
            <button type="button" className="btn dark full" onClick={signOut}>
              <LogOut size={15} /> Sign out &amp; switch account
            </button>
            <a className="btn full" href={site.talent}>
              Go to Handpick Talent
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (!passkey?.verified)
    return (
      <PasskeyGate
        registered={!!passkey?.registered}
        onDone={refreshSession}
        onSignOut={signOut}
      />
    );

  const currentNav = NAV_ITEMS.find((n) => n.id === tab) || NAV_ITEMS[0];

  function renderNav(iconsOnly) {
    return (
      <>
        <div className="adm-brand-row">
          <span className="gate-mark" style={{ width: 28, height: 28 }}>
            <ShieldCheck size={16} />
          </span>
          {!iconsOnly && (
            <div style={{ minWidth: 0 }}>
              <span className="adm-brand-title">Handpick Admin</span>
              <span className="adm-brand-sub">Control Plane</span>
            </div>
          )}
        </div>
        <nav className="adm-nav" aria-label="Admin sections">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className="adm-nav-btn"
              title={label}
              aria-current={tab === id ? "page" : undefined}
              onClick={() => navigate(id)}
            >
              <Icon size={17} />
              {!iconsOnly && <span>{label}</span>}
              {!iconsOnly && id === "moderation" && flagCount > 0 && (
                <span className="adm-nav-badge">{flagCount}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="adm-nav-footer">
          <a className="adm-nav-link" href={site.jobs} title="Handpick Job Seeker site">
            <ExternalLink size={16} />
            {!iconsOnly && <span>Job Seeker site</span>}
          </a>
          <a className="adm-nav-link" href={site.talent} title="Handpick Talent site">
            <ExternalLink size={16} />
            {!iconsOnly && <span>Handpick Talent</span>}
          </a>
          {!me.demo && (
            <button
              type="button"
              className="adm-nav-btn"
              title="Add a passkey on another device"
              onClick={() =>
                addPasskey().then(
                  () => notify("Backup passkey added"),
                  (e) => notify(e.message, true),
                )
              }
            >
              <KeyRound size={16} />
              {!iconsOnly && <span>Add backup passkey</span>}
            </button>
          )}
          <button
            type="button"
            className="adm-nav-btn"
            title="Sign out"
            onClick={signOut}
          >
            <LogOut size={16} />
            {!iconsOnly && <span>Sign out</span>}
          </button>
        </div>
      </>
    );
  }

  return (
    <div className={"adm-layout" + (compact ? " compact" : "")}>
      <aside className="adm-rail">{renderNav(compact)}</aside>

      <dialog
        ref={mobileNavRef}
        className="mobile-nav"
        aria-label="Admin menu"
        onClick={(e) => {
          if (e.target === mobileNavRef.current) mobileNavRef.current.close();
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
          {renderNav(false)}
        </div>
      </dialog>

      <div className="adm-main-wrap">
        <header className="adm-topbar">
          <div className="adm-topbar-left">
            <button
              type="button"
              className="btn icon sm adm-mobile-menu"
              aria-label="Open navigation"
              onClick={() => mobileNavRef.current?.showModal()}
            >
              <Menu size={17} />
            </button>
            <button
              type="button"
              className="btn icon sm adm-desktop-collapse"
              aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCompact(!compact)}
            >
              {compact ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
            <h1 className="adm-page-title">{currentNav.label}</h1>
            <span className={"pill " + (me.demo ? "warn" : "ok")}>
              {me.demo ? "LOCAL DEMO" : "PRODUCTION"}
            </span>
          </div>
          <div className="adm-topbar-right">
            <span className="cell-sub adm-topbar-email" style={{ whiteSpace: "nowrap" }}>
              {me.user.email}
            </span>
          </div>
        </header>

        <main className="adm-content">
          {tab === "overview" && (
            <OverviewPanel notify={notify} onNavigate={navigate} />
          )}
          {tab === "users" && (
            <UsersPanel notify={notify} currentUserId={me.user.id} />
          )}
          {tab === "jobs" && <JobsPanel notify={notify} />}
          {tab === "orders" && <OrdersPanel notify={notify} />}
          {tab === "moderation" && <ModerationPanel notify={notify} />}
          {tab === "operations" && <OperationsPanel notify={notify} />}
          {tab === "controls" && <ControlsPanel notify={notify} />}
          {tab === "audit" && <AuditPanel notify={notify} />}
        </main>
      </div>

      {toast && (
        <div
          className={"toast" + (toast.isError ? " error" : "")}
          role="status"
          aria-live="polite"
        >
          <span>{toast.message}</span>
          <button
            type="button"
            style={{
              background: "none",
              border: "none",
              color: "inherit",
              padding: 2,
              display: "inline-flex",
            }}
            aria-label="Dismiss message"
            onClick={() => setToast(null)}
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<AdminApp />);
