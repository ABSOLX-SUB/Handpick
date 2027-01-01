import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Ban,
  Building2,
  Check,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Flag,
  HardDriveDownload,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  X,
} from "lucide-react";
import { DataPager } from "../pagination.jsx";

let ask = null;
export const onSignInNeeded = (open) => {
  ask = open;
};

function DownloadButton({ path, notify, children }) {
  return (
    <button
      type="button"
      className="btn sm"
      onClick={async () => {
        try {
          await adminApi("session/fresh", { body: {} });
          location.assign("/api/admin/" + path);
        } catch (e) {
          notify(e.message, true);
        }
      }}
    >
      {children}
    </button>
  );
}

export async function adminApi(path, opts = {}) {
  const method = opts.method || (opts.body !== undefined ? "POST" : "GET");
  const res = await fetch("/api/admin/" + path, {
    method,
    credentials: "same-origin",
    // The server refuses changes without a JSON body, deletes included.
    ...(method !== "GET" && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(opts.body ?? {}),
    }),
  });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || "Request failed" };
  }
  if (data.code === "signin") ask?.(true);
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export function fmtDate(ts) {
  if (!ts) return "—";
  return new Date(ts).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function fmtBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let v = bytes;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return v.toFixed(i === 0 ? 0 : 1) + " " + units[i];
}

export function Drawer({ open, title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);
  if (!open) return null;
  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="drawer-inner">
        <div className="drawer-head">
          <h2>{title}</h2>
          <button
            className="btn icon sm"
            type="button"
            aria-label="Close panel"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>
        <div className="drawer-body">{children}</div>
      </div>
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  danger = false,
  requireText = "",
  onConfirm,
  onCancel,
}) {
  const ref = useRef(null);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open) {
      setTyped("");
      setError("");
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  if (!open) return null;
  const blocked =
    busy || (requireText && typed.trim().toLowerCase() !== requireText.toLowerCase());

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <h2>{title}</h2>
      <p>{message}</p>
      {requireText && (
        <div className="field" style={{ marginBottom: 14 }}>
          <label>
            Type <code>{requireText}</code> to confirm
          </label>
          <input
            className="input"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={requireText}
            autoFocus
          />
        </div>
      )}
      {error && (
        <div className="banner danger" role="alert" style={{ marginBottom: 14 }}>
          <span>{error}</span>
        </div>
      )}
      <div className="toolbar-group" style={{ justifyContent: "flex-end" }}>
        <button className="btn" type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
        <button
          className={"btn " + (danger ? "primary" : "dark")}
          type="button"
          disabled={blocked}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
              onCancel();
            } catch (e) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Working…" : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

function TableSkeleton({ cols = 5, rows = 6 }) {
  return (
    <div className="panel-body" style={{ display: "grid", gap: 12 }}>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gap: 12,
          }}
        >
          {Array.from({ length: cols }).map((__, j) => (
            <div key={j} className="skeleton" />
          ))}
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// 1. USERS & ACCESS CONTROL PANEL
// ============================================================================
export function UsersPanel({ notify, currentUserId, owner }) {
  const [viewMode, setViewMode] = useState("accounts");
  const [verifStatus, setVerifStatus] = useState("pending");
  const [verifQ, setVerifQ] = useState("");
  const [verifLimit, setVerifLimit] = useState(25);
  const [verifOffset, setVerifOffset] = useState(0);
  const [verifData, setVerifData] = useState(null);
  const [verifLoading, setVerifLoading] = useState(false);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(25);
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState(null);

  // Recruiter grant form inside drawer
  const [grantDays, setGrantDays] = useState("30");
  const [reason, setReason] = useState("");
  const [recCompany, setRecCompany] = useState("");
  const [recTitle, setRecTitle] = useState("");
  const [recLocation, setRecLocation] = useState("");
  const [suspendReason, setSuspendReason] = useState("");
  const [verifyReason, setVerifyReason] = useState("");

  async function loadVerifications(
    status = verifStatus,
    nextOffset = verifOffset,
    nextLimit = verifLimit,
    nextQ = verifQ,
  ) {
    setVerifLoading(true);
    try {
      const params = new URLSearchParams({
        status,
        q: nextQ,
        limit: String(nextLimit),
        offset: String(nextOffset),
      });
      setVerifData(await adminApi("verifications?" + params));
    } catch (e) {
      notify(e.message, true);
    } finally {
      setVerifLoading(false);
    }
  }

  async function load(nextOffset = offset, nextLimit = limit) {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q,
        filter,
        limit: String(nextLimit),
        offset: String(nextOffset),
      });
      setData(await adminApi("users?" + params));
    } catch (e) {
      notify(e.message, true);
    } finally {
      setLoading(false);
    }
  }

  async function loadDetail(id) {
    setSelectedId(id);
    setDetailLoading(true);
    try {
      const res = await adminApi("users/" + encodeURIComponent(id));
      setDetail(res);
      setRecCompany(res.recruiter?.company || "");
      setRecTitle(res.recruiter?.title || "Hiring Manager");
      setRecLocation(res.recruiter?.location || res.user?.location || "Colombo, Sri Lanka");
      setReason("");
      setSuspendReason(res.user?.suspended_reason || "");
      setVerifyReason(res.recruiter?.verification_reason || "");
    } catch (e) {
      notify(e.message, true);
      setSelectedId(null);
    } finally {
      setDetailLoading(false);
    }
  }

  useEffect(() => {
    setOffset(0);
    const t = setTimeout(() => load(0, limit), 160);
    return () => clearTimeout(t);
  }, [q, filter, limit]);

  useEffect(() => {
    load(offset, limit);
  }, [offset]);

  useEffect(() => {
    setVerifOffset(0);
    const t = setTimeout(
      () => loadVerifications(verifStatus, 0, verifLimit, verifQ),
      verifQ ? 160 : 0,
    );
    return () => clearTimeout(t);
  }, [verifStatus, verifQ, verifLimit, viewMode]);

  useEffect(() => {
    loadVerifications(verifStatus, verifOffset, verifLimit, verifQ);
  }, [verifOffset]);

  async function act(fn, okMsg) {
    setBusy(true);
    try {
      await fn();
      notify(okMsg);
      await load(offset);
      await loadVerifications(verifStatus);
      if (selectedId) await loadDetail(selectedId);
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }

  const total = data?.total || 0;
  const items = data?.items || [];
  const pendingVerifs = verifData?.counts?.pending || 0;

  return (
    <>
      <div className="toolbar" style={{ marginBottom: 4 }}>
        <div className="tabs" role="tablist" aria-label="Users view">
          <button
            type="button"
            className={"tab-btn" + (viewMode === "accounts" ? " active" : "")}
            onClick={() => setViewMode("accounts")}
          >
            All Accounts
          </button>
          <button
            type="button"
            className={"tab-btn" + (viewMode === "verifications" ? " active" : "")}
            onClick={() => setViewMode("verifications")}
          >
            Employer Verifications{pendingVerifs > 0 ? ` (${pendingVerifs})` : ""}
          </button>
        </div>
      </div>

      {viewMode === "verifications" ? (
        <div className="panel">
          <div className="panel-head">
            <div className="toolbar" style={{ width: "100%" }}>
              <div className="toolbar-group">
                <div className="search-box">
                  <Search size={15} />
                  <input
                    className="input"
                    value={verifQ}
                    onChange={(e) => setVerifQ(e.target.value)}
                    placeholder="Search company, domain, or email…"
                    aria-label="Search employer verifications"
                  />
                </div>
                <div className="tabs" role="tablist" aria-label="Verification status">
                  {[
                    ["pending", `Pending (${verifData?.counts?.pending ?? 0})`],
                    ["verified", `Verified (${verifData?.counts?.verified ?? 0})`],
                    ["rejected", `Rejected (${verifData?.counts?.rejected ?? 0})`],
                    ["all", "All Employers"],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={"tab-btn" + (verifStatus === id ? " active" : "")}
                      onClick={() => setVerifStatus(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <button
                className="btn sm"
                type="button"
                onClick={() =>
                  loadVerifications(verifStatus, verifOffset, verifLimit, verifQ)
                }
              >
                <RefreshCw size={14} /> Refresh
              </button>
            </div>
          </div>
          {verifLoading && !verifData ? (
            <TableSkeleton cols={5} rows={4} />
          ) : !verifData?.items?.length ? (
            <div className="empty">
              {verifStatus === "pending"
                ? "No employer verification requests awaiting review."
                : "No employers match this verification status."}
            </div>
          ) : (
            <>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Employer &amp; Account</th>
                    <th>Domain &amp; Registration</th>
                    <th>Submitted Details</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {verifData.items.map((v) => (
                    <tr key={v.id}>
                      <td>
                        <span className="cell-primary">{v.company}</span>
                        <span className="cell-sub">
                          {v.name} · {v.email}
                        </span>
                      </td>
                      <td>
                        <span className="cell-primary">
                          {v.domain ? <code>{v.domain}</code> : "No domain"}
                        </span>
                        <span className="cell-sub">
                          {v.regNo ? `Reg: ${v.regNo}` : v.location}
                        </span>
                      </td>
                      <td style={{ maxWidth: 320 }}>
                        <span className="cell-sub">
                          {v.note || "No verification note provided."}
                        </span>
                        {v.reason && (
                          <span className="cell-sub">Review note: {v.reason}</span>
                        )}
                      </td>
                      <td>
                        <span
                          className={
                            "pill " +
                            (v.status === "verified"
                              ? "ok"
                              : v.status === "pending"
                                ? "warn"
                                : v.status === "rejected"
                                  ? "danger"
                                  : "")
                          }
                        >
                          {v.status === "verified" && <ShieldCheck size={12} />}
                          {v.status}
                        </span>
                        {v.submittedAt && (
                          <span className="cell-sub">{fmtDate(v.submittedAt)}</span>
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div className="row-actions">
                          {v.status !== "verified" && (
                            <button
                              type="button"
                              className="btn dark sm"
                              disabled={busy}
                              onClick={() =>
                                act(
                                  () =>
                                    adminApi(`users/${encodeURIComponent(v.id)}/verify`, {
                                      body: { status: "verified" },
                                    }),
                                  `Verified employer ${v.company}`,
                                )
                              }
                            >
                              <ShieldCheck size={13} /> Approve
                            </button>
                          )}
                          {v.status !== "rejected" && (
                            <button
                              type="button"
                              className="btn danger sm"
                              disabled={busy}
                              onClick={() => {
                                setRejectTarget(v);
                                setRejectReason(v.reason || "");
                              }}
                            >
                              Reject
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() => loadDetail(v.id)}
                          >
                            Inspect
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <DataPager
              className="admin-pager"
              total={verifData.total ?? verifData.items.length}
              limit={verifLimit}
              offset={verifOffset}
              onPageChange={setVerifOffset}
              onLimitChange={(next) => {
                setVerifLimit(next);
                setVerifOffset(0);
              }}
              itemLabel="verifications"
            />
            </>
          )}
        </div>
      ) : (
      <div className="panel">
        <div className="panel-head">
          <div className="toolbar" style={{ width: "100%" }}>
            <div className="toolbar-group">
              <div className="search-box">
                <Search size={15} />
                <input
                  className="input"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search email, name, company, or ID…"
                  aria-label="Search users"
                />
              </div>
              <div className="tabs" role="tablist" aria-label="User filter">
                {[
                  ["all", "All"],
                  ["recruiters", "Recruiters"],
                  ["pro", "Active Pro"],
                  ["candidates", "Candidates"],
                  ["suspended", "Suspended"],
                  ["admins", "Admins"],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={"tab-btn" + (filter === id ? " active" : "")}
                    onClick={() => setFilter(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="toolbar-group">
              {owner && (
              <DownloadButton path="export/users" notify={notify}>
                <Download size={14} /> Export CSV
              </DownloadButton>
              )}
              <button className="btn sm" type="button" onClick={() => load(offset)}>
                <RefreshCw size={14} /> Refresh
              </button>
            </div>
          </div>
        </div>

        {loading && !data ? (
          <TableSkeleton cols={6} rows={6} />
        ) : !items.length ? (
          <div className="empty">No user accounts match the current search or filter.</div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Role / Company</th>
                    <th>Access State</th>
                    <th>Activity</th>
                    <th>Sessions</th>
                    <th style={{ textAlign: "right" }}>Controls</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <span className="cell-primary">
                          {u.name || "Unnamed"}{" "}
                          {u.isAdmin && <span className="pill dark">Admin</span>}
                        </span>
                        <span className="cell-sub">{u.email || u.id}</span>
                      </td>
                      <td>
                        <span className="cell-primary">
                          {u.company || u.role || "Incomplete profile"}
                        </span>
                        <span className="cell-sub">
                          {u.company
                            ? `${u.recruiterTitle || "Recruiter"} · ${u.recruiterLocation || ""}`
                            : u.location || "No location"}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          {u.suspended ? (
                            <span className="pill danger">Suspended</span>
                          ) : u.isPro ? (
                            <span className="pill ok">Pro until {fmtDate(u.until)}</span>
                          ) : u.isRecruiter ? (
                            <span className="pill warn">Recruiter (Inactive)</span>
                          ) : (
                            <span className="pill">Candidate</span>
                          )}
                          {u.isRecruiter && u.verificationStatus === "verified" && (
                            <span className="pill ok">
                              <ShieldCheck size={12} /> Verified
                            </span>
                          )}
                          {u.isRecruiter && u.verificationStatus === "pending" && (
                            <span className="pill warn">Verification pending</span>
                          )}
                          {Boolean(u.visible) && <span className="pill info">Discoverable</span>}
                        </div>
                      </td>
                      <td>
                        <span className="cell-primary">
                          {u.jobsCount} jobs · {u.appsCount} apps
                        </span>
                        <span className="cell-sub">
                          AI consent: {u.aiConsent ? "Yes" : "No"}
                        </span>
                      </td>
                      <td>
                        <span className="pill">{u.activeSessions} active</span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => loadDetail(u.id)}
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <DataPager
              className="admin-pager"
              total={total}
              limit={limit}
              offset={offset}
              onPageChange={setOffset}
              onLimitChange={(next) => {
                setLimit(next);
                setOffset(0);
              }}
              itemLabel="accounts"
            />
          </>
        )}
      </div>
      )}

      <Drawer
        open={Boolean(rejectTarget)}
        title={`Reject verification · ${rejectTarget?.company || ""}`}
        onClose={() => setRejectTarget(null)}
      >
        {rejectTarget && (
          <form
            style={{ display: "grid", gap: 14 }}
            onSubmit={async (e) => {
              e.preventDefault();
              await act(
                () =>
                  adminApi(`users/${encodeURIComponent(rejectTarget.id)}/verify`, {
                    body: { status: "rejected", reason: rejectReason },
                  }),
                `Rejected verification for ${rejectTarget.company}`,
              );
              setRejectTarget(null);
              setRejectReason("");
            }}
          >
            <p className="cell-sub">
              The recruiter will be notified with your reason so they can submit updated business verification details.
            </p>
            <div className="field">
              <label htmlFor="reject-verif-reason">Rejection reason</label>
              <textarea
                id="reject-verif-reason"
                className="textarea"
                required
                minLength={4}
                maxLength={300}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Corporate domain does not match business registration details."
              />
            </div>
            <div className="row-actions" style={{ justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn"
                onClick={() => setRejectTarget(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={busy}>
                Reject request
              </button>
            </div>
          </form>
        )}
      </Drawer>

      <Drawer
        open={Boolean(selectedId)}
        title={detail?.user ? `${detail.user.name || detail.user.email}` : "Account Details"}
        onClose={() => {
          setSelectedId(null);
          setDetail(null);
        }}
      >
        {detailLoading || !detail ? (
          <TableSkeleton cols={2} rows={5} />
        ) : (
          <>
            <div className="drawer-section">
              <div className="toolbar">
                <div>
                  <strong>{detail.user.email}</strong>
                  <div className="cell-sub">ID: <code>{detail.user.id}</code></div>
                </div>
                <div className="row-actions">
                  {detail.user.isAdmin && <span className="pill dark">Admin</span>}
                  {detail.user.suspended ? (
                    <span className="pill danger">Suspended</span>
                  ) : detail.user.isPro ? (
                    <span className="pill ok">Pro Active</span>
                  ) : (
                    <span className="pill">Standard</span>
                  )}
                </div>
              </div>
              {detail.user.suspended ? (
                <div className="banner danger">
                  <span>
                    Suspended {fmtDate(detail.user.suspended_at)}: {detail.user.suspended_reason || "No reason recorded"}
                  </span>
                </div>
              ) : null}
              <div className="health-grid">
                <div className="health-item">
                  <span>Active sessions</span>
                  <strong>{detail.activeSessions}</strong>
                </div>
                <div className="health-item">
                  <span>Pro expires</span>
                  <strong>{detail.user.until > Date.now() ? fmtDate(detail.user.until) : "Inactive"}</strong>
                </div>
                <div className="health-item">
                  <span>Directory visible</span>
                  <strong>{detail.user.visible ? "Yes" : "No"}</strong>
                </div>
                <div className="health-item">
                  <span>AI CV consent</span>
                  <strong>{detail.user.aiConsent ? "Granted" : "Not granted"}</strong>
                </div>
                <div className="health-item">
                  <span>Posted jobs</span>
                  <strong>{detail.jobs.length}</strong>
                </div>
                <div className="health-item">
                  <span>Orders / Resumes</span>
                  <strong>{detail.orders.length} / {detail.downloads.length}</strong>
                </div>
              </div>
            </div>

            {detail.recruiter && (
              <div className="drawer-section">
                <div className="toolbar">
                  <h3>Employer Verification</h3>
                  <span
                    className={
                      "pill " +
                      (detail.recruiter.verification_status === "verified"
                        ? "ok"
                        : detail.recruiter.verification_status === "pending"
                          ? "warn"
                          : detail.recruiter.verification_status === "rejected"
                            ? "danger"
                            : "")
                    }
                  >
                    {detail.recruiter.verification_status || "unverified"}
                  </span>
                </div>
                <div className="cell-sub">
                  Domain: {detail.recruiter.verification_domain || "—"} · Reg No:{" "}
                  {detail.recruiter.verification_reg_no || "—"}
                  {detail.recruiter.verification_note ? (
                    <>
                      <br />
                      Note: {detail.recruiter.verification_note}
                    </>
                  ) : null}
                  {detail.recruiter.verified_at ? (
                    <>
                      <br />
                      Verified {fmtDate(detail.recruiter.verified_at)} by{" "}
                      {detail.recruiter.verified_by}
                    </>
                  ) : null}
                </div>
                <div className="field">
                  <label>Review note (required to reject)</label>
                  <input
                    className="input"
                    value={verifyReason}
                    onChange={(e) => setVerifyReason(e.target.value)}
                    placeholder="Optional approval note or rejection reason"
                  />
                </div>
                <div className="row-actions">
                  {detail.recruiter.verification_status !== "verified" && (
                    <button
                      type="button"
                      className="btn dark sm"
                      disabled={busy}
                      onClick={() =>
                        act(
                          () =>
                            adminApi(
                              `users/${encodeURIComponent(detail.user.id)}/verify`,
                              { body: { status: "verified", reason: verifyReason } },
                            ),
                          `Verified ${detail.recruiter.company}`,
                        )
                      }
                    >
                      <ShieldCheck size={14} /> Approve Verified Badge
                    </button>
                  )}
                  {detail.recruiter.verification_status !== "rejected" && (
                    <button
                      type="button"
                      className="btn danger sm"
                      disabled={busy || verifyReason.trim().length < 4}
                      onClick={() =>
                        act(
                          () =>
                            adminApi(
                              `users/${encodeURIComponent(detail.user.id)}/verify`,
                              { body: { status: "rejected", reason: verifyReason } },
                            ),
                          `Rejected verification for ${detail.recruiter.company}`,
                        )
                      }
                    >
                      Reject
                    </button>
                  )}
                  {detail.recruiter.verification_status === "verified" && (
                    <button
                      type="button"
                      className="btn sm"
                      disabled={busy}
                      onClick={() =>
                        act(
                          () =>
                            adminApi(
                              `users/${encodeURIComponent(detail.user.id)}/verify`,
                              { body: { status: "unverified", reason: verifyReason } },
                            ),
                          `Removed verified badge from ${detail.recruiter.company}`,
                        )
                      }
                    >
                      Revoke verification
                    </button>
                  )}
                </div>
              </div>
            )}

            {owner && (
            <div className="drawer-section">
              <h3>Employer Profile &amp; Pro Entitlements</h3>
              <div className="form-grid">
                <div className="field">
                  <label>Company name</label>
                  <input
                    className="input"
                    value={recCompany}
                    onChange={(e) => setRecCompany(e.target.value)}
                    placeholder="e.g. Acme Holdings"
                  />
                </div>
                <div className="field">
                  <label>Recruiter title</label>
                  <input
                    className="input"
                    value={recTitle}
                    onChange={(e) => setRecTitle(e.target.value)}
                    placeholder="Hiring Manager"
                  />
                </div>
                <div className="field full">
                  <label>Company location</label>
                  <input
                    className="input"
                    value={recLocation}
                    onChange={(e) => setRecLocation(e.target.value)}
                    placeholder="Colombo, Sri Lanka"
                  />
                </div>
                <div className="field">
                  <label>Grant Pro access (days)</label>
                  <input
                    className="input"
                    type="number"
                    min="1"
                    max="3650"
                    value={grantDays}
                    onChange={(e) => setGrantDays(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Audit reason (optional)</label>
                  <input
                    className="input"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Bank transfer verified"
                  />
                </div>
              </div>
              <div className="row-actions">
                <button
                  type="button"
                  className="btn dark sm"
                  disabled={busy || !recCompany.trim()}
                  onClick={() =>
                    act(
                      () =>
                        adminApi(`users/${encodeURIComponent(detail.user.id)}/access`, {
                          body: {
                            action: "grant_days",
                            days: Number(grantDays) || 30,
                            reason,
                            recruiter: {
                              company: recCompany,
                              title: recTitle,
                              location: recLocation,
                            },
                          },
                        }),
                      `Granted +${grantDays} days Pro access`,
                    )
                  }
                >
                  <UserCheck size={14} /> Grant +{grantDays || 30}d Pro
                </button>
                <button
                  type="button"
                  className="btn sm"
                  disabled={busy || !recCompany.trim()}
                  onClick={() =>
                    act(
                      () =>
                        adminApi(`users/${encodeURIComponent(detail.user.id)}/access`, {
                          body: {
                            action: "upsert_recruiter",
                            recruiter: {
                              company: recCompany,
                              title: recTitle,
                              location: recLocation,
                            },
                          },
                        }),
                      "Updated recruiter company profile",
                    )
                  }
                >
                  <Building2 size={14} /> Save company
                </button>
                <button
                  type="button"
                  className="btn sm"
                  disabled={busy}
                  onClick={() =>
                    act(
                      () =>
                        adminApi(`users/${encodeURIComponent(detail.user.id)}/access`, {
                          body: { action: "reset_trial", reason },
                        }),
                      "Reset free trial eligibility",
                    )
                  }
                >
                  <RotateCcw size={14} /> Reset trial
                </button>
                <button
                  type="button"
                  className="btn danger sm"
                  disabled={busy || detail.user.until <= Date.now()}
                  onClick={() =>
                    act(
                      () =>
                        adminApi(`users/${encodeURIComponent(detail.user.id)}/access`, {
                          body: { action: "revoke", reason },
                        }),
                      "Revoked Pro access",
                    )
                  }
                >
                  Revoke Pro
                </button>
              </div>
            </div>
            )}

            {(owner || !detail.user.isAdmin) && (
            <div className="drawer-section">
              <h3>Profile Visibility, Consent &amp; Sessions</h3>
              <div className="row-actions">
                {Boolean(detail.user.visible) && (
                  <button
                    type="button"
                    className="btn sm"
                    disabled={busy}
                    onClick={() =>
                      act(
                        () =>
                          adminApi(`users/${encodeURIComponent(detail.user.id)}/profile`, {
                            body: { visible: false },
                          }),
                        "Hidden from talent directory",
                      )
                    }
                  >
                    Hide from directory
                  </button>
                )}
                {Boolean(detail.user.aiConsent) && (
                  <button
                    type="button"
                    className="btn sm"
                    disabled={busy}
                    onClick={() =>
                      act(
                        () =>
                          adminApi(`users/${encodeURIComponent(detail.user.id)}/profile`, {
                            body: { aiConsent: false },
                          }),
                        "Cleared AI consent",
                      )
                    }
                  >
                    Revoke AI consent
                  </button>
                )}
                <button
                  type="button"
                  className="btn sm"
                  disabled={busy}
                  onClick={() =>
                    act(
                      () =>
                        adminApi(
                          `users/${encodeURIComponent(detail.user.id)}/sessions/revoke`,
                          { body: {} },
                        ),
                      "Revoked user sessions",
                    )
                  }
                >
                  <LogOut size={14} /> Force sign out
                </button>
              </div>
            </div>
            )}

            <div className="drawer-section">
              <h3>Connected Integrations</h3>
              <div className="cell-sub">
                Mailbox: {detail.connections.mailbox ? `${detail.connections.mailbox.provider} (${detail.connections.mailbox.email})` : "None"}
                <br />
                Calendars:{" "}
                {detail.connections.calendars.length
                  ? detail.connections.calendars.map((c) => `${c.provider} (${c.email})`).join(", ")
                  : "None"}
                <br />
                LinkedIn: {detail.connections.linkedin ? `Connected (expires ${fmtDate(detail.connections.linkedin.expires)})` : "None"}
              </div>
            </div>

            {detail.user.id !== currentUserId &&
              (owner || !detail.user.isAdmin) && (
              <div className="drawer-section">
                <h3>Account Suspension &amp; Removal</h3>
                <div className="field">
                  <label>Suspension reason</label>
                  <input
                    className="input"
                    value={suspendReason}
                    onChange={(e) => setSuspendReason(e.target.value)}
                    placeholder="Reason shown in audit log"
                  />
                </div>
                <div className="row-actions">
                  {detail.user.suspended ? (
                    <button
                      type="button"
                      className="btn dark sm"
                      disabled={busy}
                      onClick={() =>
                        act(
                          () =>
                            adminApi(`users/${encodeURIComponent(detail.user.id)}/suspend`, {
                              body: { suspended: false, reason: suspendReason },
                            }),
                          "Account unsuspended",
                        )
                      }
                    >
                      <Unlock size={14} /> Restore account
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn danger sm"
                      disabled={busy}
                      onClick={() =>
                        act(
                          () =>
                            adminApi(`users/${encodeURIComponent(detail.user.id)}/suspend`, {
                              body: { suspended: true, reason: suspendReason },
                            }),
                          "Account suspended and all sessions revoked",
                        )
                      }
                    >
                      <Ban size={14} /> Suspend account
                    </button>
                  )}
                  {owner && (
                  <button
                    type="button"
                    className="btn primary sm"
                    disabled={busy}
                    onClick={() =>
                      setConfirmState({
                        title: "Permanently delete account?",
                        message: `This will permanently delete ${detail.user.email} and cascade-delete their posted jobs, sessions, applications, and uploads. This cannot be undone.`,
                        confirmLabel: "Delete permanently",
                        danger: true,
                        requireText: "DELETE",
                        onConfirm: async () => {
                          await adminApi(`users/${encodeURIComponent(detail.user.id)}`, {
                            method: "DELETE",
                          });
                          notify("Account deleted permanently");
                          setSelectedId(null);
                          setDetail(null);
                          await load(offset);
                        },
                      })
                    }
                  >
                    <Trash2 size={14} /> Delete account
                  </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(confirmState)}
        {...(confirmState || {})}
        onCancel={() => setConfirmState(null)}
      />
    </>
  );
}

// ============================================================================
// 2. JOBS CONTROL PANEL (DIRECT + IMPORTED)
// ============================================================================
export function JobsPanel({ notify, owner }) {
  const [q, setQ] = useState("");
  const [source, setSource] = useState("all");
  const [status, setStatus] = useState("all");
  const [limit, setLimit] = useState(25);
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState(null);

  const blankJob = {
    title: "",
    company: "",
    location: "Colombo, Sri Lanka",
    mode: "Hybrid",
    type: "Full-time",
    salary: "",
    skills: "",
    description: "",
    active: true,
  };
  const [draft, setDraft] = useState(blankJob);

  async function load(nextOffset = offset, nextLimit = limit) {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q,
        source,
        status,
        limit: String(nextLimit),
        offset: String(nextOffset),
      });
      setData(await adminApi("jobs?" + params));
    } catch (e) {
      notify(e.message, true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setOffset(0);
    const t = setTimeout(() => load(0, limit), 160);
    return () => clearTimeout(t);
  }, [q, source, status, limit]);

  useEffect(() => {
    load(offset, limit);
  }, [offset]);

  async function toggleJob(job) {
    setBusy(true);
    try {
      await adminApi(`jobs/${job.id}`, {
        method: "PATCH",
        body: { active: !job.active },
      });
      notify(job.active ? `Closed job #${job.id}` : `Reopened job #${job.id}`);
      await load(offset);
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }

  async function saveDrawer(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (creating) {
        await adminApi("jobs", { method: "POST", body: draft });
        notify("Created direct job posting");
        setCreating(false);
      } else if (editing) {
        await adminApi(`jobs/${editing.id}`, { method: "PATCH", body: draft });
        notify(`Updated job #${editing.id}`);
        setEditing(null);
      }
      await load(offset);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  }

  const total = data?.total || 0;
  const items = data?.items || [];

  return (
    <>
      <div className="panel">
        <div className="panel-head">
          <div className="toolbar" style={{ width: "100%" }}>
            <div className="toolbar-group">
              <div className="search-box">
                <Search size={15} />
                <input
                  className="input"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search title, company, skills, or job ID…"
                  aria-label="Search jobs"
                />
              </div>
              <div className="tabs">
                {[
                  ["all", "All sources"],
                  ["direct", "Direct"],
                  ["imported", "Imported"],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={"tab-btn" + (source === id ? " active" : "")}
                    onClick={() => setSource(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <select
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                aria-label="Status filter"
              >
                <option value="all">All statuses</option>
                <option value="active">Active only</option>
                <option value="closed">Closed only</option>
              </select>
            </div>
            <div className="toolbar-group">
              {owner && (
              <DownloadButton path="export/jobs" notify={notify}>
                <Download size={14} /> Export CSV
              </DownloadButton>
              )}
              <button
                type="button"
                className="btn primary sm"
                onClick={() => {
                  setDraft(blankJob);
                  setEditing(null);
                  setCreating(true);
                }}
              >
                <Plus size={14} /> Post direct job
              </button>
            </div>
          </div>
        </div>

        {loading && !data ? (
          <TableSkeleton cols={6} rows={6} />
        ) : !items.length ? (
          <div className="empty">No job listings match your filters.</div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Job</th>
                    <th>Location &amp; Mode</th>
                    <th>Source</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((j) => (
                    <tr key={j.id}>
                      <td>
                        <span className="cell-primary">
                          #{j.id} · {j.title}
                        </span>
                        <span className="cell-sub">
                          {j.company} {j.salary ? `· ${j.salary}` : ""}
                        </span>
                      </td>
                      <td>
                        <span className="cell-primary">{j.location}</span>
                        <span className="cell-sub">
                          {j.mode} · {j.type}
                        </span>
                      </td>
                      <td>
                        {j.owner ? (
                          <span className="pill info">Direct ({j.applicantsCount} apps)</span>
                        ) : (
                          <span className="pill">{j.feed || "Imported"}</span>
                        )}
                      </td>
                      <td>
                        {j.active ? (
                          <span className="pill ok">Active</span>
                        ) : (
                          <span className="pill warn">Closed</span>
                        )}
                      </td>
                      <td>
                        <span className="cell-sub">{fmtDate(j.created)}</span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn sm"
                            disabled={busy}
                            onClick={() => {
                              setCreating(false);
                              setEditing(j);
                              setDraft({
                                title: j.title || "",
                                company: j.company || "",
                                location: j.location || "",
                                mode: j.mode || "On-site",
                                type: j.type || "Full-time",
                                salary: j.salary || "",
                                skills: j.skills || "",
                                description: j.description || "",
                                active: Boolean(j.active),
                              });
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn sm"
                            disabled={busy}
                            onClick={() => toggleJob(j)}
                          >
                            {j.active ? "Close" : "Reopen"}
                          </button>
                          <button
                            type="button"
                            className="btn danger sm"
                            disabled={busy}
                            onClick={() =>
                              setConfirmState({
                                title: `Delete job #${j.id}?`,
                                message: `Permanently delete "${j.title}" at ${j.company} and remove it from search indexes?`,
                                confirmLabel: "Delete job",
                                danger: true,
                                onConfirm: async () => {
                                  await adminApi(`jobs/${j.id}`, { method: "DELETE" });
                                  notify(`Deleted job #${j.id}`);
                                  await load(offset);
                                },
                              })
                            }
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <DataPager
              className="admin-pager"
              total={total}
              limit={limit}
              offset={offset}
              onPageChange={setOffset}
              onLimitChange={(next) => {
                setLimit(next);
                setOffset(0);
              }}
              itemLabel="jobs"
            />
          </>
        )}
      </div>

      <Drawer
        open={creating || Boolean(editing)}
        title={creating ? "Post Direct Job" : `Edit Job #${editing?.id}`}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
      >
        <form onSubmit={saveDrawer} style={{ display: "grid", gap: 14 }}>
          <div className="form-grid">
            <div className="field full">
              <label>Job title</label>
              <input
                className="input"
                required
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Company</label>
              <input
                className="input"
                required
                value={draft.company}
                onChange={(e) => setDraft({ ...draft, company: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Location</label>
              <input
                className="input"
                required
                value={draft.location}
                onChange={(e) => setDraft({ ...draft, location: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Work mode</label>
              <select
                className="select"
                value={draft.mode}
                onChange={(e) => setDraft({ ...draft, mode: e.target.value })}
              >
                <option value="On-site">On-site</option>
                <option value="Hybrid">Hybrid</option>
                <option value="Remote">Remote</option>
              </select>
            </div>
            <div className="field">
              <label>Employment type</label>
              <input
                className="input"
                value={draft.type}
                onChange={(e) => setDraft({ ...draft, type: e.target.value })}
              />
            </div>
            <div className="field full">
              <label>Salary label</label>
              <input
                className="input"
                value={draft.salary}
                onChange={(e) => setDraft({ ...draft, salary: e.target.value })}
                placeholder="e.g. LKR 450,000 / mo"
              />
            </div>
            <div className="field full">
              <label>Skills (comma-separated)</label>
              <input
                className="input"
                value={draft.skills}
                onChange={(e) => setDraft({ ...draft, skills: e.target.value })}
                placeholder="React, Node.js, PostgreSQL"
              />
            </div>
            <div className="field full">
              <label>Description</label>
              <textarea
                className="textarea"
                rows={6}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </div>
            {editing && (
              <div className="field full">
                <label style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={draft.active}
                    onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
                  />
                  Listing active and visible to candidates
                </label>
              </div>
            )}
          </div>
          <div className="row-actions" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setCreating(false);
                setEditing(null);
              }}
            >
              Cancel
            </button>
            <button type="submit" className="btn primary" disabled={busy}>
              <Save size={14} /> {busy ? "Saving…" : creating ? "Publish job" : "Save changes"}
            </button>
          </div>
        </form>
      </Drawer>

      <ConfirmDialog
        open={Boolean(confirmState)}
        {...(confirmState || {})}
        onCancel={() => setConfirmState(null)}
      />
    </>
  );
}

// ============================================================================
// 3. BILLING, ORDERS & DOWNLOADS PANEL
// ============================================================================
export function OrdersPanel({ notify }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [plan, setPlan] = useState("all");
  const [limit, setLimit] = useState(25);
  const [offset, setOffset] = useState(0);
  const [dlLimit, setDlLimit] = useState(10);
  const [dlOffset, setDlOffset] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [overrideOrder, setOverrideOrder] = useState(null);
  const [nextStatus, setNextStatus] = useState("paid");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(nextOffset = offset, nextLimit = limit) {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q,
        status,
        plan,
        limit: String(nextLimit),
        offset: String(nextOffset),
      });
      setData(await adminApi("orders?" + params));
    } catch (e) {
      notify(e.message, true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setOffset(0);
    const t = setTimeout(() => load(0, limit), 160);
    return () => clearTimeout(t);
  }, [q, status, plan, limit]);

  useEffect(() => {
    load(offset, limit);
  }, [offset]);

  async function submitOverride(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await adminApi(`orders/${encodeURIComponent(overrideOrder.id)}/status`, {
        body: { status: nextStatus, reason },
      });
      notify(`Order ${overrideOrder.id} marked ${nextStatus}`);
      setOverrideOrder(null);
      setReason("");
      await load();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  }

  async function unlockDownload(id) {
    setBusy(true);
    try {
      await adminApi(`downloads/${encodeURIComponent(id)}/unlock`, { body: {} });
      notify(`Unlocked resume download ${id}`);
      await load();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  }

  const summary = data?.summary;

  return (
    <>
      {summary && (
        <div className="kpi-strip">
          <div className="kpi-cell">
            <span className="kpi-label">Total Settled (USD equiv.)</span>
            <strong className="kpi-val num">${summary.totalUSD.toLocaleString()}</strong>
            <span className="kpi-sub">{summary.paidCount} paid orders</span>
          </div>
          <div className="kpi-cell">
            <span className="kpi-label">Pending Orders</span>
            <strong className="kpi-val num">{summary.pendingCount}</strong>
            <span className="kpi-sub">Awaiting gateway settlement</span>
          </div>
          <div className="kpi-cell">
            <span className="kpi-label">Failed / Expired</span>
            <strong className="kpi-val num">{summary.failedCount}</strong>
            <span className="kpi-sub">Unsuccessful checkouts</span>
          </div>
          <div className="kpi-cell">
            <span className="kpi-label">Settled by Currency</span>
            <strong className="kpi-val num" style={{ fontSize: 16 }}>
              {summary.byCurrency.length
                ? summary.byCurrency
                    .map((c) => `${c.currency} ${Number(c.total).toLocaleString()}`)
                    .join(" · ")
                : "No settlements yet"}
            </strong>
            <span className="kpi-sub">OnePay &amp; Stripe ledger</span>
          </div>
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <div className="toolbar" style={{ width: "100%" }}>
            <div className="toolbar-group">
              <div className="search-box">
                <Search size={15} />
                <input
                  className="input"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search order ID, gateway tx, or email…"
                />
              </div>
              <select
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
                <option value="expired">Expired</option>
              </select>
              <select
                className="select"
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
              >
                <option value="all">All plans</option>
                <option value="pro">Recruiter Pro</option>
                <option value="pdf">Resume PDF/Word</option>
              </select>
            </div>
            <div className="toolbar-group">
              <DownloadButton path="export/orders" notify={notify}>
                <Download size={14} /> Export CSV
              </DownloadButton>
              <button className="btn sm" onClick={() => load(offset, limit)}>
                <RefreshCw size={14} /> Refresh
              </button>
            </div>
          </div>
        </div>

        {loading && !data ? (
          <TableSkeleton cols={6} rows={5} />
        ) : !data?.items?.length ? (
          <div className="empty">No payment orders recorded yet.</div>
        ) : (
          <>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Order / Gateway Tx</th>
                  <th>Customer</th>
                  <th>Plan</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <code>{o.id}</code>
                      <span className="cell-sub">
                        {o.provider} {o.gateway_tx_id ? `· ${o.gateway_tx_id}` : ""}
                      </span>
                    </td>
                    <td>
                      <span className="cell-primary">{o.userName || "—"}</span>
                      <span className="cell-sub">{o.userEmail || o.uid}</span>
                    </td>
                    <td>
                      <span className="pill">{o.plan === "pro" ? "Recruiter Pro" : "Resume PDF"}</span>
                    </td>
                    <td className="num">
                      <strong>
                        {o.currency} {o.amount}
                      </strong>
                      <span className="cell-sub">(${o.amount_usd} USD)</span>
                    </td>
                    <td>
                      <span
                        className={
                          "pill " +
                          (o.status === "paid"
                            ? "ok"
                            : o.status === "pending"
                              ? "warn"
                              : "danger")
                        }
                      >
                        {o.status}
                      </span>
                    </td>
                    <td>
                      <span className="cell-sub">{fmtDate(o.created)}</span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {o.status !== "paid" ? (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => {
                            setOverrideOrder(o);
                            setNextStatus("paid");
                            setReason("");
                          }}
                        >
                          Settle / Override
                        </button>
                      ) : (
                        <span className="cell-sub">Settled {fmtDate(o.settled)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <DataPager
            className="admin-pager"
            total={data.total ?? data.items.length}
            limit={limit}
            offset={offset}
            onPageChange={setOffset}
            onLimitChange={(next) => {
              setLimit(next);
              setOffset(0);
            }}
            itemLabel="orders"
          />
          </>
        )}
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Recent Resume Downloads</h3>
        </div>
        {!data?.downloads?.length ? (
          <div className="empty">No resume downloads stored yet.</div>
        ) : (
          <>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Download ID</th>
                  <th>Account</th>
                  <th>State</th>
                  <th>Created</th>
                  <th style={{ textAlign: "right" }}>Support</th>
                </tr>
              </thead>
              <tbody>
                {data.downloads
                  .slice(
                    dlOffset >= data.downloads.length ? 0 : dlOffset,
                    (dlOffset >= data.downloads.length ? 0 : dlOffset) + dlLimit,
                  )
                  .map((d) => (
                  <tr key={d.id}>
                    <td><code>{d.id}</code></td>
                    <td>{d.userEmail || d.uid}</td>
                    <td>
                      {d.paid ? (
                        <span className="pill ok">Unlocked</span>
                      ) : (
                        <span className="pill warn">Unpaid draft</span>
                      )}
                    </td>
                    <td><span className="cell-sub">{fmtDate(d.created)}</span></td>
                    <td style={{ textAlign: "right" }}>
                      {!d.paid && (
                        <button
                          type="button"
                          className="btn sm"
                          disabled={busy}
                          onClick={() => unlockDownload(d.id)}
                        >
                          <Unlock size={13} /> Unlock
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <DataPager
            className="admin-pager"
            total={data.downloads.length}
            limit={dlLimit}
            offset={dlOffset >= data.downloads.length ? 0 : dlOffset}
            onPageChange={setDlOffset}
            onLimitChange={(next) => {
              setDlLimit(next);
              setDlOffset(0);
            }}
            pageSizes={[10, 25]}
            itemLabel="downloads"
          />
          </>
        )}
      </div>

      <Drawer
        open={Boolean(overrideOrder)}
        title={`Override Order ${overrideOrder?.id || ""}`}
        onClose={() => setOverrideOrder(null)}
      >
        {overrideOrder && (
          <form onSubmit={submitOverride} style={{ display: "grid", gap: 14 }}>
            <div className="banner warn">
              <span>
                Settling an order as <strong>paid</strong> immediately fulfills the user&apos;s{" "}
                {overrideOrder.plan === "pro" ? "30-day Recruiter Pro plan" : "resume download"} and
                logs an audit entry.
              </span>
            </div>
            <div className="field">
              <label>New status</label>
              <select
                className="select"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
              >
                <option value="paid">Paid (fulfill entitlement)</option>
                <option value="failed">Failed</option>
                <option value="expired">Expired</option>
              </select>
            </div>
            <div className="field">
              <label>Audit reason (required)</label>
              <input
                className="input"
                required
                minLength={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Verified bank slip / OnePay merchant dashboard tx #123"
              />
            </div>
            <div className="row-actions" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn" onClick={() => setOverrideOrder(null)}>
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={busy}>
                {busy ? "Applying…" : "Apply override"}
              </button>
            </div>
          </form>
        )}
      </Drawer>
    </>
  );
}

// ============================================================================
// 4. MODERATION PANEL (JOB REPORTS, REVIEWS, INTERVIEWS, BOOKINGS, LINKEDIN & MAIL)
// ============================================================================
const REPORT_REASON_LABELS = {
  scam: "Scam / fraud",
  misleading: "Misleading",
  expired: "Expired",
  discriminatory: "Discriminatory",
  spam: "Spam",
  other: "Other",
};

export function ModerationPanel({ notify, owner = false }) {
  const [sub, setSub] = useState("job_reports");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [openReportsOnly, setOpenReportsOnly] = useState(true);
  const [modQ, setModQ] = useState("");
  const [modLimit, setModLimit] = useState(10);
  const [modOffset, setModOffset] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [resolveTarget, setResolveTarget] = useState(null);
  const [resolveAction, setResolveAction] = useState("close_job");
  const [resolveNote, setResolveNote] = useState("");

  async function load() {
    setLoading(true);
    try {
      setData(await adminApi("moderation?flaggedOnly=" + String(flaggedOnly)));
    } catch (e) {
      notify(e.message, true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [flaggedOnly]);

  useEffect(() => {
    setModOffset(0);
  }, [sub, openReportsOnly, flaggedOnly, modQ]);

  async function act(fn, msg) {
    setBusy(true);
    try {
      await fn();
      notify(msg);
      await load();
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }

  const mq = modQ.trim().toLowerCase();
  const matchText = (fields) =>
    !mq || fields.some((v) => String(v || "").toLowerCase().includes(mq));

  const allReports = data?.jobReports || [];
  const openReportsCount = allReports.filter((r) => r.status === "open").length;
  const shownReports = (
    openReportsOnly
      ? allReports.filter((r) => r.status === "open")
      : allReports
  ).filter((r) =>
    matchText([
      r.jobTitle,
      r.jobCompany,
      r.details,
      r.reason,
      r.reporterEmail,
      r.ownerEmail,
    ]),
  );
  const shownReviews = (data?.reviews || []).filter((r) =>
    matchText([r.company, r.title, r.role, r.authorEmail, r.pros]),
  );
  const shownInterviews = (data?.voiceInterviews || []).filter((v) =>
    matchText([v.name, v.company, v.interviewer, v.ownerEmail]),
  );
  const shownBookings = (data?.bookings || []).filter((b) =>
    matchText([b.role, b.company, b.candidateName, b.provider, b.state]),
  );
  const shownLinkedin = (data?.linkedinPosts || []).filter((p) =>
    matchText([p.authorName, p.ownerEmail, p.state, p.detail]),
  );
  const shownMail = (data?.mailLogs || []).filter((m) =>
    matchText([m.senderEmail, m.targetEmail, m.provider, m.status]),
  );

  const activeTotal =
    sub === "job_reports"
      ? shownReports.length
      : sub === "reviews"
        ? shownReviews.length
        : sub === "interviews"
          ? shownInterviews.length
          : sub === "bookings"
            ? shownBookings.length
            : sub === "linkedin"
              ? shownLinkedin.length
              : shownMail.length;
  const safeModOffset = modOffset >= activeTotal ? 0 : modOffset;
  const slicePage = (list) => list.slice(safeModOffset, safeModOffset + modLimit);
  const activeLabel =
    sub === "job_reports"
      ? "reports"
      : sub === "reviews"
        ? "reviews"
        : sub === "interviews"
          ? "interviews"
          : sub === "bookings"
            ? "bookings"
            : sub === "linkedin"
              ? "posts"
              : "mail logs";

  return (
    <>
    <div className="panel">
      <div className="panel-head">
        <div className="toolbar" style={{ width: "100%" }}>
          <div className="tabs">
            {[
              ["job_reports", `Job Reports (${openReportsCount})`],
              ["reviews", `Company Reviews (${data?.reviews?.length ?? 0})`],
              ["interviews", `AI Interviews (${data?.voiceInterviews?.length ?? 0})`],
              ["bookings", `Bookings (${data?.bookings?.length ?? 0})`],
              ["linkedin", `LinkedIn (${data?.linkedinPosts?.length ?? 0})`],
              ["mail", `Outreach Mail (${data?.mailLogs?.length ?? 0})`],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={"tab-btn" + (sub === id ? " active" : "")}
                onClick={() => setSub(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="toolbar-group">
            <div className="search-box">
              <Search size={15} />
              <input
                className="input"
                value={modQ}
                onChange={(e) => setModQ(e.target.value)}
                placeholder="Search moderation queue…"
                aria-label="Search moderation queue"
              />
            </div>
            {sub === "job_reports" && (
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={openReportsOnly}
                  onChange={(e) => setOpenReportsOnly(e.target.checked)}
                />
                Open only
              </label>
            )}
            {sub === "reviews" && (
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={flaggedOnly}
                  onChange={(e) => setFlaggedOnly(e.target.checked)}
                />
                Flagged only
              </label>
            )}
            <button className="btn sm" onClick={load}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>
      </div>

      {loading && !data ? (
        <TableSkeleton cols={5} rows={5} />
      ) : sub === "job_reports" ? (
        !shownReports.length ? (
          <div className="empty">
            {openReportsOnly
              ? "No open job abuse reports in the moderation queue."
              : "No job abuse reports submitted yet."}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Reported Job</th>
                  <th>Reason &amp; Details</th>
                  <th>Reporter / Owner</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Moderation</th>
                </tr>
              </thead>
              <tbody>
                {slicePage(shownReports).map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="cell-primary">
                        #{r.job_id} · {r.jobTitle}
                      </span>
                      <span className="cell-sub">
                        {r.jobCompany} · {r.jobLocation} ·{" "}
                        {r.jobActive ? "Active" : "Closed"}
                      </span>
                    </td>
                    <td style={{ maxWidth: 340 }}>
                      <span className="pill danger">
                        <AlertTriangle size={12} />{" "}
                        {REPORT_REASON_LABELS[r.reason] || r.reason}
                      </span>
                      {r.details && (
                        <span className="cell-sub" style={{ marginTop: 4 }}>
                          {r.details}
                        </span>
                      )}
                      {r.resolution_note && (
                        <span className="cell-sub">
                          Resolution: {r.resolution_note} ({r.resolved_by})
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="cell-primary">
                        By: {r.reporterEmail || r.reporter_uid}
                      </span>
                      <span className="cell-sub">
                        Owner: {r.ownerEmail || "Imported feed"}
                        {r.ownerSuspended ? " (Suspended)" : ""}
                      </span>
                    </td>
                    <td>
                      <span
                        className={
                          "pill " +
                          (r.status === "open"
                            ? "warn"
                            : r.status === "actioned"
                              ? "ok"
                              : "")
                        }
                      >
                        {r.status}
                      </span>
                      <span className="cell-sub">{fmtDate(r.created)}</span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {r.status === "open" ? (
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn sm"
                            disabled={busy}
                            onClick={() =>
                              act(
                                () =>
                                  adminApi(`job-reports/${r.id}/resolve`, {
                                    body: { action: "dismiss" },
                                  }),
                                `Dismissed report #${r.id}`,
                              )
                            }
                          >
                            Dismiss
                          </button>
                          <button
                            type="button"
                            className="btn dark sm"
                            disabled={busy}
                            onClick={() => {
                              setResolveTarget(r);
                              setResolveAction("close_job");
                              setResolveNote("");
                            }}
                          >
                            Take action
                          </button>
                        </div>
                      ) : (
                        <span className="cell-sub">
                          {r.resolution_action || r.status}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : sub === "reviews" ? (
        !shownReviews.length ? (
          <div className="empty">
            {flaggedOnly ? "No flagged reviews in the moderation queue." : "No company reviews match this filter."}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Company &amp; Rating</th>
                  <th>Review Excerpt</th>
                  <th>Author</th>
                  <th>Flags</th>
                  <th style={{ textAlign: "right" }}>Moderation</th>
                </tr>
              </thead>
              <tbody>
                {slicePage(shownReviews).map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="cell-primary">{r.company}</span>
                      <span className="cell-sub">
                        {r.rating}/5 · {r.employment} · {r.role}
                      </span>
                    </td>
                    <td style={{ maxWidth: 360 }}>
                      <span className="cell-primary">{r.title}</span>
                      <span className="cell-sub">
                        Pros: {String(r.pros || "").slice(0, 110)}
                      </span>
                    </td>
                    <td>
                      <span className="cell-sub">{r.authorEmail || r.uid}</span>
                    </td>
                    <td>
                      {r.flagCount > 0 ? (
                        <span className="pill danger">
                          <Flag size={12} /> {r.flagCount} ({r.flagReasons})
                        </span>
                      ) : (
                        <span className="pill ok">Clean</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div className="row-actions">
                        {r.flagCount > 0 && (
                          <button
                            type="button"
                            className="btn sm"
                            disabled={busy}
                            onClick={() =>
                              act(
                                () => adminApi(`reviews/${r.id}/dismiss-flags`, { body: {} }),
                                `Dismissed flags on review #${r.id}`,
                              )
                            }
                          >
                            Dismiss flags
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn danger sm"
                          disabled={busy}
                          onClick={() =>
                            act(
                              () => adminApi(`reviews/${r.id}`, { method: "DELETE" }),
                              `Deleted review #${r.id}`,
                            )
                          }
                        >
                          <Trash2 size={13} /> Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : sub === "interviews" ? (
        !shownInterviews.length ? (
          <div className="empty">No AI voice interviews match this filter.</div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Interview</th>
                  <th>Owner</th>
                  <th>Responses</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {slicePage(shownInterviews).map((v) => (
                  <tr key={v.id}>
                    <td>
                      <span className="cell-primary">{v.name}</span>
                      <span className="cell-sub">
                        {v.company} · Interviewer: {v.interviewer}
                      </span>
                    </td>
                    <td><span className="cell-sub">{v.ownerEmail || "Local preview"}</span></td>
                    <td><strong>{v.responses}</strong></td>
                    <td>
                      {v.active && v.expires > Date.now() ? (
                        <span className="pill ok">Active</span>
                      ) : (
                        <span className="pill warn">Paused / Expired</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn sm"
                          disabled={busy}
                          onClick={() =>
                            act(
                              () =>
                                adminApi(`interviews/${encodeURIComponent(v.id)}/status`, {
                                  body: { active: !v.active },
                                }),
                              v.active ? "Paused voice interview" : "Reopened voice interview",
                            )
                          }
                        >
                          {v.active ? "Pause" : "Reopen"}
                        </button>
                        <button
                          type="button"
                          className="btn danger sm"
                          disabled={busy}
                          onClick={() =>
                            act(
                              () =>
                                adminApi(`interviews/${encodeURIComponent(v.id)}/status`, {
                                  body: { remove: true },
                                }),
                              "Deleted voice interview",
                            )
                          }
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : sub === "bookings" ? (
        !shownBookings.length ? (
          <div className="empty">No scheduled interview bookings match this filter.</div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Role &amp; Company</th>
                  <th>Candidate</th>
                  <th>Provider</th>
                  <th>Starts</th>
                  <th>State</th>
                </tr>
              </thead>
              <tbody>
                {slicePage(shownBookings).map((b) => (
                  <tr key={b.id}>
                    <td>
                      <span className="cell-primary">{b.role}</span>
                      <span className="cell-sub">{b.company}</span>
                    </td>
                    <td>{b.candidateName}</td>
                    <td><span className="pill">{b.provider}</span></td>
                    <td><span className="cell-sub">{fmtDate(b.starts)} ({b.zone})</span></td>
                    <td><span className="pill">{b.state}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : sub === "linkedin" ? (
        !shownLinkedin.length ? (
          <div className="empty">No scheduled or published LinkedIn posts match this filter.</div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Author / Owner</th>
                  <th>State</th>
                  <th>Scheduled For</th>
                  <th>Detail</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {slicePage(shownLinkedin).map((p) => (
                  <tr key={p.id}>
                    <td>
                      <span className="cell-primary">{p.authorName}</span>
                      <span className="cell-sub">{p.ownerEmail} · Job #{p.job}</span>
                    </td>
                    <td>
                      <span
                        className={
                          "pill " +
                          (p.state === "posted"
                            ? "ok"
                            : p.state === "scheduled"
                              ? "info"
                              : "danger")
                        }
                      >
                        {p.state}
                      </span>
                    </td>
                    <td><span className="cell-sub">{fmtDate(p.due)}</span></td>
                    <td><span className="cell-sub">{p.detail || "—"}</span></td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        className="btn danger sm"
                        disabled={busy}
                        onClick={() =>
                          act(
                            () => adminApi(`linkedin/${encodeURIComponent(p.id)}/cancel`, { body: {} }),
                            "Removed LinkedIn post record",
                          )
                        }
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : !shownMail.length ? (
        <div className="empty">No delegated recruiter outreach mail logs match this filter.</div>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Sender</th>
                <th>Recipient</th>
                <th>Provider</th>
                <th>Status</th>
                <th>Sent</th>
              </tr>
            </thead>
            <tbody>
              {slicePage(shownMail).map((m) => (
                <tr key={m.id}>
                  <td>{m.senderEmail || m.uid}</td>
                  <td>{m.targetEmail || m.target}</td>
                  <td><span className="pill">{m.provider}</span></td>
                  <td><span className="pill">{m.status}</span></td>
                  <td><span className="cell-sub">{fmtDate(m.created)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && activeTotal > 0 && (
        <DataPager
          className="admin-pager"
          total={activeTotal}
          limit={modLimit}
          offset={safeModOffset}
          onPageChange={setModOffset}
          onLimitChange={(next) => {
            setModLimit(next);
            setModOffset(0);
          }}
          pageSizes={[10, 25, 50]}
          itemLabel={activeLabel}
        />
      )}
    </div>

    <Drawer
      open={Boolean(resolveTarget)}
      title={`Resolve report #${resolveTarget?.id || ""} · ${resolveTarget?.jobTitle || ""}`}
      onClose={() => setResolveTarget(null)}
    >
      {resolveTarget && (
        <form
          style={{ display: "grid", gap: 14 }}
          onSubmit={async (e) => {
            e.preventDefault();
            await act(
              () =>
                adminApi(`job-reports/${resolveTarget.id}/resolve`, {
                  body: { action: resolveAction, note: resolveNote },
                }),
              `Resolved report #${resolveTarget.id} (${resolveAction})`,
            );
            setResolveTarget(null);
            setResolveNote("");
          }}
        >
          <div className="banner warn">
            <span>
              <strong>{resolveTarget.jobTitle}</strong> at {resolveTarget.jobCompany} — reported for{" "}
              <strong>{REPORT_REASON_LABELS[resolveTarget.reason] || resolveTarget.reason}</strong>.
            </span>
          </div>
          {resolveTarget.details && (
            <p className="cell-sub">Reporter note: {resolveTarget.details}</p>
          )}
          <div className="field">
            <label htmlFor="report-action-select">Moderation action</label>
            <select
              id="report-action-select"
              className="select"
              value={resolveAction}
              onChange={(e) => setResolveAction(e.target.value)}
            >
              <option value="close_job">Close job listing &amp; notify employer</option>
              <option value="delete_job">Permanently delete job listing</option>
              {owner && resolveTarget.jobOwner && (
                <option value="suspend_owner">
                  Close job &amp; suspend employer account
                </option>
              )}
              <option value="dismiss">Dismiss report (keep job live)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="report-resolution-note">Resolution note</label>
            <textarea
              id="report-resolution-note"
              className="textarea"
              maxLength={300}
              value={resolveNote}
              onChange={(e) => setResolveNote(e.target.value)}
              placeholder="Recorded in the audit log and sent to the employer if closed."
            />
          </div>
          <div className="row-actions" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              className="btn"
              onClick={() => setResolveTarget(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={"btn " + (resolveAction === "dismiss" ? "dark" : "primary")}
              disabled={busy}
            >
              {busy ? "Applying…" : "Apply action"}
            </button>
          </div>
        </form>
      )}
    </Drawer>
    </>
  );
}

// ============================================================================
// 5. SYSTEM OPERATIONS, SYNC & BACKUPS PANEL
// ============================================================================
export function OperationsPanel({ notify }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [confirmState, setConfirmState] = useState(null);
  const [bkLimit, setBkLimit] = useState(10);
  const [bkOffset, setBkOffset] = useState(0);
  const [runLimit, setRunLimit] = useState(10);
  const [runOffset, setRunOffset] = useState(0);

  async function load() {
    try {
      setData(await adminApi("operations"));
    } catch (e) {
      notify(e.message, true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!data?.syncInProgress) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [data?.syncInProgress]);

  async function runOp(key, fn, msg) {
    setBusy(key);
    try {
      const res = await fn();
      notify(typeof msg === "function" ? msg(res) : msg);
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
        <TableSkeleton cols={4} rows={6} />
      </div>
    );
  }

  return (
    <>
      <div className="kpi-strip">
        <div className="kpi-cell">
          <span className="kpi-label">Database Size</span>
          <strong className="kpi-val num">{fmtBytes(data.dbSizeBytes)}</strong>
          <span className="kpi-sub">{data.tables.length} SQLite tables</span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Verified Backups</span>
          <strong className="kpi-val num">{data.backups.length}</strong>
          <span className="kpi-sub">
            Latest: {data.backups[0] ? fmtDate(data.backups[0].created) : "None"}
          </span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Employer Job Feeds</span>
          <strong className="kpi-val num">{data.feeds.total}</strong>
          <span className="kpi-sub">{data.feeds.checked24h} checked in last 24h</span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Active / Expired Sessions</span>
          <strong className="kpi-val num">
            {data.hygiene.activeSessions} / {data.hygiene.expiredSessions}
          </strong>
          <span className="kpi-sub">
            {data.hygiene.pendingOauthStates} pending OAuth states
          </span>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Operational Actions</h3>
          <div className="toolbar-group">
            <button
              type="button"
              className="btn dark sm"
              disabled={Boolean(busy)}
              onClick={() =>
                runOp(
                  "backup",
                  () => adminApi("operations/backup", { body: {} }),
                  "Verified SQLite backup created",
                )
              }
            >
              <HardDriveDownload size={14} />{" "}
              {busy === "backup" ? "Backing up…" : "Create backup now"}
            </button>
            <button
              type="button"
              className="btn sm"
              disabled={Boolean(busy) || data.syncInProgress}
              onClick={() =>
                runOp(
                  "sync",
                  () => adminApi("operations/sync", { body: {} }),
                  "Job-board sync started in background",
                )
              }
            >
              <RefreshCw size={14} />{" "}
              {data.syncInProgress ? "Sync running…" : "Trigger job sync"}
            </button>
            <button
              type="button"
              className="btn sm"
              disabled={Boolean(busy)}
              onClick={() =>
                runOp(
                  "cleanup",
                  () => adminApi("operations/cleanup", { body: {} }),
                  (r) =>
                    `Cleanup removed ${r.expiredJobs} jobs, ${r.expiredSessions} sessions, ${r.expiredOauth} OAuth states`,
                )
              }
            >
              <Database size={14} /> Purge expired data
            </button>
            <button
              type="button"
              className="btn danger sm"
              disabled={Boolean(busy)}
              onClick={() =>
                setConfirmState({
                  title: "Revoke all other user sessions?",
                  message:
                    "This emergency action immediately signs out every user and recruiter across Handpick and Handpick Talent except your current admin session.",
                  confirmLabel: "Revoke all sessions",
                  danger: true,
                  requireText: "REVOKE",
                  onConfirm: async () => {
                    const r = await adminApi("operations/revoke-all-sessions", {
                      body: {},
                    });
                    notify(`Revoked ${r.revoked} session(s)`);
                    await load();
                  },
                })
              }
            >
              <ShieldAlert size={14} /> Emergency global sign-out
            </button>
          </div>
        </div>
        {data.lastSyncError && (
          <div className="panel-body">
            <div className="banner danger">
              <span>Last manual sync error: {data.lastSyncError}</span>
            </div>
          </div>
        )}
      </div>

      <div className="split-2">
        <div className="panel">
          <div className="panel-head">
            <h3>Verified SQLite Backups</h3>
            <span className="cell-sub">14-file rolling retention</span>
          </div>
          {!data.backups.length ? (
            <div className="empty">No backup snapshots yet. Click “Create backup now” above.</div>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Snapshot</th>
                    <th>Size</th>
                    <th style={{ textAlign: "right" }}>Download</th>
                  </tr>
                </thead>
                <tbody>
                  {data.backups
                    .slice(
                      bkOffset >= data.backups.length ? 0 : bkOffset,
                      (bkOffset >= data.backups.length ? 0 : bkOffset) + bkLimit,
                    )
                    .map((b) => (
                    <tr key={b.name}>
                      <td>
                        <code>{b.name}</code>
                        <span className="cell-sub">{fmtDate(b.created)}</span>
                      </td>
                      <td className="num">{fmtBytes(b.size)}</td>
                      <td style={{ textAlign: "right" }}>
                        <DownloadButton path={`operations/backups/${encodeURIComponent(b.name)}`} notify={notify}>
                          <Download size={13} /> .sqlite
                        </DownloadButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.backups.length > 0 && (
            <DataPager
              className="admin-pager"
              compact
              total={data.backups.length}
              limit={bkLimit}
              offset={bkOffset >= data.backups.length ? 0 : bkOffset}
              onPageChange={setBkOffset}
              onLimitChange={(next) => {
                setBkLimit(next);
                setBkOffset(0);
              }}
              pageSizes={[10, 25]}
              itemLabel="backups"
            />
          )}
        </div>

        <div className="panel">
          <div className="panel-head">
            <h3>Recent Job Import Runs</h3>
          </div>
          {!data.importRuns.length ? (
            <div className="empty">No job-board import runs recorded yet.</div>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Run</th>
                    <th>Status</th>
                    <th>Feeds</th>
                    <th>Listings</th>
                  </tr>
                </thead>
                <tbody>
                  {data.importRuns
                    .slice(
                      runOffset >= data.importRuns.length ? 0 : runOffset,
                      (runOffset >= data.importRuns.length ? 0 : runOffset) + runLimit,
                    )
                    .map((r) => (
                    <tr key={r.id}>
                      <td>
                        <span className="cell-primary">#{r.id} ({r.mode})</span>
                        <span className="cell-sub">{fmtDate(r.started)}</span>
                      </td>
                      <td>
                        <span
                          className={
                            "pill " +
                            (r.status === "complete"
                              ? "ok"
                              : r.status === "running"
                                ? "info"
                                : "warn")
                          }
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="num">
                        {r.succeeded} ok / {r.failed} fail
                      </td>
                      <td className="num">
                        <strong>{Number(r.listings || 0).toLocaleString()}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.importRuns.length > 0 && (
            <DataPager
              className="admin-pager"
              compact
              total={data.importRuns.length}
              limit={runLimit}
              offset={runOffset >= data.importRuns.length ? 0 : runOffset}
              onPageChange={setRunOffset}
              onLimitChange={(next) => {
                setRunLimit(next);
                setRunOffset(0);
              }}
              pageSizes={[10, 25]}
              itemLabel="import runs"
            />
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Database Table Inspector</h3>
        </div>
        <div className="panel-body">
          <div className="health-grid">
            {data.tables.map((t) => (
              <div key={t.name} className="health-item">
                <code>{t.name}</code>
                <strong className="num">{t.rows.toLocaleString()}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmState)}
        {...(confirmState || {})}
        onCancel={() => setConfirmState(null)}
      />
    </>
  );
}

// ============================================================================
// 6. PLATFORM CONTROLS & INTEGRATION HEALTH PANEL
// ============================================================================
export function PricingPanel({ notify }) {
  const [plans, setPlans] = useState(null);
  const [seekerPlans, setSeekerPlans] = useState(null);
  const [trialDays, setTrialDays] = useState("");
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState("");
  const [seekerError, setSeekerError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingSeeker, setSavingSeeker] = useState(false);

  const hydrateRecruiter = (list) =>
    setPlans(
      list.map((plan) => ({
        ...plan,
        monthlyUSD: String(plan.monthlyUSD),
        jobs: plan.jobs === null ? "" : String(plan.jobs),
        description: plan.description || "",
      })),
    );

  const hydrateSeeker = (list) =>
    setSeekerPlans(
      list.map((plan) => ({
        ...plan,
        priceUSD: String(plan.priceUSD),
        freeOverride: Boolean(plan.freeOverride),
        active: Boolean(plan.active),
        description: plan.description || "",
      })),
    );

  useEffect(() => {
    adminApi("plans")
      .then((res) => {
        hydrateRecruiter(res.recruiterPlans);
        hydrateSeeker(res.seekerPlans);
        setTrialDays(res.freeTrialDays ?? "");
        setMeta(res);
      })
      .catch((e) => notify(e.message, true));
  }, []);

  const change = (id, field) => (e) =>
    setPlans(
      plans.map((plan) =>
        plan.id === id ? { ...plan, [field]: e.target.value } : plan,
      ),
    );

  const changeSeeker = (id, field, transform) => (e) => {
    const val = transform ? transform(e) : e.target.value;
    setSeekerPlans(
      seekerPlans.map((plan) =>
        plan.id === id ? { ...plan, [field]: val } : plan,
      ),
    );
  };

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await adminApi("plans", {
        method: "PUT",
        body: {
          recruiterPlans: plans.map(({ monthlyUSD, jobs, description }) => ({
            monthlyUSD: Number(monthlyUSD),
            jobs: jobs.trim() ? Number(jobs) : null,
            description: description.trim(),
          })),
          freeTrialDays: trialDays,
        },
      });
      hydrateRecruiter(res.recruiterPlans);
      setTrialDays(res.freeTrialDays ?? "");
      notify("Prices updated. New customers pay these from now on.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveSeeker(e) {
    e.preventDefault();
    setSavingSeeker(true);
    setSeekerError("");
    try {
      const res = await adminApi("plans", {
        method: "PUT",
        body: {
          seekerPlans: seekerPlans.map((p) => ({
            id: p.id,
            name: p.name.trim(),
            priceUSD: Number(p.priceUSD),
            freeOverride: Boolean(p.freeOverride),
            active: Boolean(p.active),
            description: p.description.trim(),
            features: p.features,
          })),
        },
      });
      hydrateSeeker(res.seekerPlans);
      notify("Job Seeker plans updated live across Handpick.");
    } catch (err) {
      setSeekerError(err.message);
    } finally {
      setSavingSeeker(false);
    }
  }

  if (!plans || !seekerPlans)
    return (
      <div className="panel">
        <TableSkeleton cols={3} rows={4} />
      </div>
    );

  return (
    <div className="pricing-stack">
      <form className="panel pricing" onSubmit={save}>
        <div className="panel-head">
          <div>
            <h2>Recruiter plans · Handpick Talent</h2>
            <span className="cell-sub">
              Monthly USD pricing &amp; active job posting limits
              {meta?.paymentCurrency === "LKR" && meta?.paymentRateLKR
                ? ` · OnePay rate: 1 USD = LKR ${meta.paymentRateLKR}`
                : ""}
            </span>
          </div>
          <button type="submit" className="btn primary sm" disabled={saving}>
            <Save size={14} /> {saving ? "Saving…" : "Save prices"}
          </button>
        </div>
        <div className="panel-body">
          {plans.map((plan) => (
            <fieldset className="plan-row" key={plan.id}>
              <legend>{plan.name}</legend>
              <div className="field">
                <label htmlFor={plan.id + "-price"}>Price per month (USD)</label>
                <input
                  id={plan.id + "-price"}
                  className="input"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="10000"
                  step="1"
                  required
                  value={plan.monthlyUSD}
                  onChange={change(plan.id, "monthlyUSD")}
                />
              </div>
              <div className="field">
                <label htmlFor={plan.id + "-jobs"}>Active jobs allowed</label>
                <input
                  id={plan.id + "-jobs"}
                  className="input"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="1000"
                  step="1"
                  placeholder="Unlimited"
                  value={plan.jobs}
                  onChange={change(plan.id, "jobs")}
                />
              </div>
            </fieldset>
          ))}
          <div className="control-row" style={{ marginTop: 6 }}>
            <div>
              <strong>Recruiter free trial duration</strong>
              <span>Applied to newly onboarding employers on Handpick Talent.</span>
            </div>
            <select
              aria-label="Recruiter free trial duration"
              className="select"
              value={trialDays}
              onChange={(e) => setTrialDays(e.target.value)}
            >
              <option value="">Inherit server default ({meta?.effectiveTrialDays ?? 14} days)</option>
              <option value="14">14 days</option>
              <option value="7">7 days</option>
              <option value="0">Disabled (0 days)</option>
            </select>
          </div>
          {error && (
            <div className="banner danger" role="alert" style={{ marginTop: 12 }}>
              <span>{error}</span>
            </div>
          )}
          <p className="cell-sub">
            Leave active jobs empty for unlimited. Changes apply to new purchases.
            Current customers keep the plan they paid for until it ends.
          </p>
        </div>
      </form>

      <form className="panel pricing" onSubmit={saveSeeker}>
        <div className="panel-head">
          <div>
            <h2>Candidate plans · Handpick Job Seeker</h2>
            <span className="cell-sub">
              Resume export pricing and optional Job Seeker Pro subscription
            </span>
          </div>
          <button
            type="submit"
            className="btn dark sm"
            disabled={savingSeeker}
          >
            <Save size={14} /> {savingSeeker ? "Saving…" : "Save candidate plans"}
          </button>
        </div>
        <div className="panel-body">
          {seekerPlans.map((plan) => (
            <fieldset className="seeker-plan-box" key={plan.id}>
              <legend>
                {plan.name}{" "}
                <span className="pill">
                  {plan.interval === "one_time" ? "One-time" : "Monthly"}
                </span>
              </legend>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor={`seeker-${plan.id}-name`}>Display name</label>
                  <input
                    id={`seeker-${plan.id}-name`}
                    className="input"
                    required
                    maxLength={60}
                    value={plan.name}
                    onChange={changeSeeker(plan.id, "name")}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`seeker-${plan.id}-price`}>
                    Price (USD{plan.interval === "monthly" ? " / month" : ""})
                  </label>
                  <input
                    id={`seeker-${plan.id}-price`}
                    className="input num"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="500"
                    step="1"
                    required
                    value={plan.priceUSD}
                    onChange={changeSeeker(plan.id, "priceUSD")}
                  />
                </div>
                <div className="field full">
                  <label htmlFor={`seeker-${plan.id}-desc`}>Description</label>
                  <input
                    id={`seeker-${plan.id}-desc`}
                    className="input"
                    maxLength={200}
                    value={plan.description}
                    onChange={changeSeeker(plan.id, "description")}
                  />
                </div>
                <div className="field full">
                  {plan.id === "resume_pack" ? (
                    <label className="gate-check">
                      <input
                        type="checkbox"
                        checked={plan.freeOverride}
                        onChange={changeSeeker(
                          plan.id,
                          "freeOverride",
                          (e) => e.target.checked,
                        )}
                      />
                      Offer resume PDF &amp; Word downloads free for all job seekers
                    </label>
                  ) : (
                    <label className="gate-check">
                      <input
                        type="checkbox"
                        checked={plan.active}
                        onChange={changeSeeker(
                          plan.id,
                          "active",
                          (e) => e.target.checked,
                        )}
                      />
                      Enable Job Seeker Pro subscription in candidate accounts
                    </label>
                  )}
                </div>
              </div>
            </fieldset>
          ))}
          {seekerError && (
            <div className="banner danger" role="alert" style={{ marginTop: 12 }}>
              <span>{seekerError}</span>
            </div>
          )}
          <p className="cell-sub">
            Resume export pricing updates immediately across the Resume Builder and checkout flow.
          </p>
        </div>
      </form>
    </div>
  );
}

const roles = {
  support: [
    "Support",
    "Can view user accounts, suspend them, sign them out and hide profiles.",
  ],
  moderator: ["Moderator", "Can manage jobs, reviews and reported content."],
};

export function TeamPanel({ notify }) {
  const [team, setTeam] = useState(null);
  const [role, setRole] = useState("support");
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState(null);

  useEffect(() => {
    adminApi("team")
      .then(setTeam)
      .catch((e) => notify(e.message, true));
  }, []);

  async function save(email, next) {
    setBusy(true);
    try {
      setTeam(
        await adminApi("team", { method: "PUT", body: { email, role: next } }),
      );
      notify(email + " is now " + roles[next][0]);
      return true;
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }

  if (!team)
    return (
      <div className="panel">
        <TableSkeleton cols={3} rows={3} />
      </div>
    );

  return (
    <>
      <form
        className="panel team"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          if (await save(form.elements.email.value.trim(), role)) form.reset();
        }}
      >
        <div className="panel-head">
          <h2>Add a team member</h2>
        </div>
        <div className="panel-body">
          <div className="form-grid">
            <div className="field">
              <label htmlFor="team-email">Google account email</label>
              <input
                id="team-email"
                name="email"
                type="email"
                className="input"
                autoComplete="off"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="team-role">Role</label>
              <select
                id="team-role"
                className="select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                {Object.entries(roles).map(([id, [name]]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="cell-sub">
            {roles[role][1]} They sign in to Handpick with this Google account,
            then open Admin console from their account page.
          </p>
          <button type="submit" className="btn primary sm" disabled={busy}>
            Add team member
          </button>
        </div>
      </form>
      <div className="panel">
        <div className="panel-head">
          <h2>Who can open this dashboard</h2>
        </div>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Email</th>
                <th>Role</th>
                <th>Added</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {team.owners.map((email) => (
                <tr key={email}>
                  <td>{email}</td>
                  <td>Owner</td>
                  <td>
                    <span className="cell-sub">Set on the server</span>
                  </td>
                  <td />
                </tr>
              ))}
              {team.staff.map((person) => (
                <tr key={person.email}>
                  <td>{person.email}</td>
                  <td>
                    <select
                      className="select"
                      aria-label={"Role of " + person.email}
                      disabled={busy}
                      value={person.role}
                      onChange={(e) => save(person.email, e.target.value)}
                    >
                      {Object.entries(roles).map(([id, [name]]) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <span className="cell-sub">
                      {fmtDate(person.created)} by {person.added_by}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn danger sm"
                      disabled={busy}
                      onClick={() =>
                        setConfirmState({
                          title: "Remove from the team?",
                          message:
                            person.email +
                            " loses access to this dashboard immediately. Their Handpick account stays.",
                          confirmLabel: "Remove",
                          danger: true,
                          onConfirm: async () => {
                            setTeam(
                              await adminApi(
                                "team/" + encodeURIComponent(person.email),
                                { method: "DELETE" },
                              ),
                            );
                            notify(person.email + " was removed");
                          },
                        })
                      }
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <ConfirmDialog
        open={Boolean(confirmState)}
        {...(confirmState || {})}
        onCancel={() => setConfirmState(null)}
      />
    </>
  );
}

export function ControlsPanel({ notify }) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      const res = await adminApi("settings");
      setData(res);
      setForm({
        announcement_banner: res.settings.announcement_banner || "",
        maintenance_mode: res.settings.maintenance_mode,
        allow_registrations: res.settings.allow_registrations,
        job_posting_enabled: res.settings.job_posting_enabled,
        reviews_enabled: res.settings.reviews_enabled,
        ai_cv_review_override: res.settings.ai_cv_review_override,
        ai_writing_enabled: res.settings.ai_writing_enabled,
        free_trial_days: res.settings.free_trial_days,
      });
    } catch (e) {
      notify(e.message, true);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminApi("settings", { method: "PUT", body: form });
      setData((prev) => ({ ...prev, settings: res.settings }));
      notify("Platform controls updated live");
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSaving(false);
    }
  }

  if (!data || !form) {
    return (
      <div className="panel">
        <TableSkeleton cols={2} rows={6} />
      </div>
    );
  }

  const integ = data.integrations;
  const integrationRows = [
    ["Google Sign-In OAuth", integ.googleAuth],
    ["OpenAI (" + integ.openaiModel + ")", integ.openai],
    ["OpenAI CV Review (Active)", integ.aiCvReviewEffective],
    ["Local Whisper Speech", integ.speechModel],
    ["OnePay IPG v3" + (integ.onepayCurrency ? ` (${integ.onepayCurrency})` : ""), integ.onepay],
    ["Stripe Billing", integ.stripe],
    ["Mail Encryption Key (32B)", integ.mailEncryptionKey],
    ["Gmail Outreach", integ.gmail],
    ["Outlook Outreach", integ.outlook],
    ["Google Calendar", integ.googleCalendar],
    ["Zoom Scheduling", integ.zoom],
    ["Microsoft Teams", integ.teams],
    ["Google Drive CV Import", integ.googleDriveCv],
    ["LinkedIn Publishing", integ.linkedin],
    ["Resend Job Alerts", integ.resendAlerts],
    ["Auto Daily Backups", integ.autoBackup],
    ["Daily Job Importer", integ.importJobs],
    ["Privacy Legal Notice Complete", integ.privacyComplete],
  ];

  return (
    <div className="split-wide">
      <form className="panel" onSubmit={save}>
        <div className="panel-head">
          <h2>Live Platform Controls</h2>
          <button type="submit" className="btn primary sm" disabled={saving}>
            <Save size={14} /> {saving ? "Saving…" : "Save live changes"}
          </button>
        </div>
        <div className="panel-body">
          <div className="field" style={{ marginBottom: 16 }}>
            <label>Site-wide announcement banner (both domains)</label>
            <input
              className="input"
              maxLength={240}
              value={form.announcement_banner}
              onChange={(e) =>
                setForm({ ...form, announcement_banner: e.target.value })
              }
              placeholder="Leave empty to hide banner"
            />
            <small>
              Appears immediately across Handpick and Handpick Talent when non-empty.
            </small>
          </div>

          <div className="control-row">
            <div>
              <strong>Maintenance mode</strong>
              <span>Blocks non-admin write requests (HTTP 503) while keeping admin access active.</span>
            </div>
            <select
              className="select"
              value={form.maintenance_mode}
              onChange={(e) => setForm({ ...form, maintenance_mode: e.target.value })}
            >
              <option value="false">Off (Normal)</option>
              <option value="true">Active (Read-only for users)</option>
            </select>
          </div>

          <div className="control-row">
            <div>
              <strong>New user registrations</strong>
              <span>Pause brand-new Google signups while existing users &amp; admins continue signing in.</span>
            </div>
            <select
              className="select"
              value={form.allow_registrations}
              onChange={(e) => setForm({ ...form, allow_registrations: e.target.value })}
            >
              <option value="true">Open</option>
              <option value="false">Paused</option>
            </select>
          </div>

          <div className="control-row">
            <div>
              <strong>Employer job posting</strong>
              <span>Allow or pause new vacancies on Handpick Talent.</span>
            </div>
            <select
              className="select"
              value={form.job_posting_enabled}
              onChange={(e) => setForm({ ...form, job_posting_enabled: e.target.value })}
            >
              <option value="true">Enabled</option>
              <option value="false">Paused</option>
            </select>
          </div>

          <div className="control-row">
            <div>
              <strong>Company reviews</strong>
              <span>Allow or pause new employee review submissions.</span>
            </div>
            <select
              className="select"
              value={form.reviews_enabled}
              onChange={(e) => setForm({ ...form, reviews_enabled: e.target.value })}
            >
              <option value="true">Enabled</option>
              <option value="false">Paused</option>
            </select>
          </div>

          <div className="control-row">
            <div>
              <strong>Hosted OpenAI CV review override</strong>
              <span>Live kill-switch or enable override for sending CVs to OpenAI.</span>
            </div>
            <select
              className="select"
              value={form.ai_cv_review_override}
              onChange={(e) => setForm({ ...form, ai_cv_review_override: e.target.value })}
            >
              <option value="inherit">Inherit .env ({integ.aiCvReviewEnv ? "ON" : "OFF"})</option>
              <option value="enabled">Force enabled</option>
              <option value="disabled">Force disabled (Local only)</option>
            </select>
          </div>

          <div className="control-row">
            <div>
              <strong>Job Seeker AI resume writer</strong>
              <span>Control access to hosted OpenAI resume drafting.</span>
            </div>
            <select
              className="select"
              value={form.ai_writing_enabled}
              onChange={(e) => setForm({ ...form, ai_writing_enabled: e.target.value })}
            >
              <option value="true">Enabled</option>
              <option value="false">Paused</option>
            </select>
          </div>

          <div className="control-row">
            <div>
              <strong>Recruiter free trial duration</strong>
              <span>Override trial length for new employers without restarting the server.</span>
            </div>
            <select
              className="select"
              value={form.free_trial_days}
              onChange={(e) => setForm({ ...form, free_trial_days: e.target.value })}
            >
              <option value="">Inherit .env ({data.settings.effectiveTrialDays} days)</option>
              <option value="14">14 days</option>
              <option value="7">7 days</option>
              <option value="0">Disabled (0 days)</option>
            </select>
          </div>
        </div>
      </form>

      <div className="panel">
        <div className="panel-head">
          <h2>Environment &amp; Service Matrix</h2>
          <span className={"pill " + (integ.mode === "production" ? "ok" : "warn")}>
            {integ.mode === "production" ? "DEMO=false" : "LOCAL DEMO"}
          </span>
        </div>
        <div className="panel-body" style={{ display: "grid", gap: 10 }}>
          <div className="cell-sub">
            Job site: <code>{integ.baseUrl}</code>
            <br />
            Talent site: <code>{integ.talentUrl}</code>
            <br />
            Configured admin emails: <strong>{integ.adminEmailsCount}</strong>
          </div>
          <div className="matrix-grid">
            {integrationRows.map(([label, ok]) => (
              <div key={label} className="health-item">
                <span>{label}</span>
                <span className={"pill " + (ok ? "ok" : "")}>
                  {ok ? "Ready" : "Off"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 7. IMMUTABLE AUDIT LOG PANEL
// ============================================================================
export function AuditPanel({ notify }) {
  const [q, setQ] = useState("");
  const [action, setAction] = useState("");
  const [limit, setLimit] = useState(25);
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  async function load(nextOffset = offset, nextLimit = limit) {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q,
        action,
        limit: String(nextLimit),
        offset: String(nextOffset),
      });
      setData(await adminApi("audit?" + params));
    } catch (e) {
      notify(e.message, true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setOffset(0);
    const t = setTimeout(() => load(0, limit), 160);
    return () => clearTimeout(t);
  }, [q, action, limit]);

  useEffect(() => {
    load(offset, limit);
  }, [offset]);

  const total = data?.total || 0;
  const items = data?.items || [];

  return (
    <div className="panel">
      <div className="panel-head">
        <div className="toolbar" style={{ width: "100%" }}>
          <div className="toolbar-group">
            <div className="search-box">
              <Search size={15} />
              <input
                className="input"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search actor, action, target, or summary…"
              />
            </div>
            <select
              className="select"
              value={action}
              onChange={(e) => setAction(e.target.value)}
              aria-label="Filter by action"
            >
              <option value="">All actions</option>
              {(data?.actions || []).map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div className="toolbar-group">
            <DownloadButton path="export/audit" notify={notify}>
              <Download size={14} /> Export CSV
            </DownloadButton>
            <button className="btn sm" onClick={() => load(offset)}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>
      </div>

      {loading && !data ? (
        <TableSkeleton cols={5} rows={6} />
      ) : !items.length ? (
        <div className="empty">No administrative actions logged yet.</div>
      ) : (
        <>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Admin Actor</th>
                  <th>Action</th>
                  <th>Summary &amp; Details</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id}>
                    <td><span className="cell-sub">{fmtDate(row.created)}</span></td>
                    <td>
                      <span className="cell-primary">{row.actor_email}</span>
                    </td>
                    <td><code>{row.action}</code></td>
                    <td style={{ maxWidth: 460 }}>
                      <span className="cell-primary">{row.summary}</span>
                      {row.details && (
                        <details>
                          <summary className="cell-sub" style={{ cursor: "pointer" }}>
                            Inspect payload
                          </summary>
                          <pre className="audit-pre">{row.details}</pre>
                        </details>
                      )}
                    </td>
                    <td><span className="cell-sub">{row.ip || "—"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <DataPager
            className="admin-pager"
            total={total}
            limit={limit}
            offset={offset}
            onPageChange={setOffset}
            onLimitChange={(next) => {
              setLimit(next);
              setOffset(0);
            }}
            itemLabel="audit events"
          />
        </>
      )}
    </div>
  );
}
