import { grantMonth } from "./recruiter-plans.js";
import { createHash, randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";

const DEFAULT_API_BASE = "https://api.onepay.lk/v3";
const PLACEHOLDER_RE =
  /^(?:your[_-]|replace[_-]|changeme|example|placeholder|<.+>)/i;

function isUsable(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return Boolean(trimmed && !/\s/.test(trimmed) && !PLACEHOLDER_RE.test(trimmed));
}

export function onepayConfig(env) {
  const appId = String(env.ONEPAY_APP_ID || "").trim();
  const appToken = String(env.ONEPAY_APP_TOKEN || "").trim();
  const hashSalt = String(env.ONEPAY_HASH_SALT || "").trim();
  const rawBase = String(env.ONEPAY_API_BASE || DEFAULT_API_BASE)
    .trim()
    .replace(/\/+$/, "");
  const currency = String(env.ONEPAY_CURRENCY || "USD")
    .trim()
    .toUpperCase();
  const lkrRate = Number(env.ONEPAY_LKR_RATE || 0);
  const defaultPhone = String(env.ONEPAY_DEFAULT_PHONE || "+94700000000").trim();

  const anySet = Boolean(appId || appToken || hashSalt);
  const credentialsOk =
    isUsable(appId) && isUsable(appToken) && isUsable(hashSalt);
  const currencyOk =
    currency === "USD" ||
    (currency === "LKR" && Number.isFinite(lkrRate) && lkrRate > 0);
  let baseUrlOk = false;
  try {
    const parsed = new URL(rawBase);
    baseUrlOk =
      parsed.protocol === "https:" ||
      (env.NODE_ENV === "test" &&
        parsed.protocol === "http:" &&
        ["127.0.0.1", "localhost"].includes(parsed.hostname));
  } catch {}

  const configured =
    env.DEMO !== "true" &&
    env.DEMO === "false" &&
    credentialsOk &&
    currencyOk &&
    baseUrlOk;

  return {
    anySet,
    configured,
    appId,
    appToken,
    hashSalt,
    apiBase: rawBase,
    currency,
    lkrRate: currency === "LKR" ? lkrRate : null,
    defaultPhone,
    credentialsOk,
    currencyOk,
    baseUrlOk,
  };
}

// OnePay v3 integrity signature: sha256(app_id + currency + amount(2dp) + hash_salt)
export function formatAmount(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0)
    throw Error("Invalid payment amount.");
  return num.toFixed(2);
}

export function signOnePayRequest({ appId, currency, amount, hashSalt }) {
  const normalized = formatAmount(amount);
  return createHash("sha256")
    .update(String(appId) + String(currency) + normalized + String(hashSalt))
    .digest("hex");
}

export function convertAmountUSD(amountUSD, config) {
  if (config.currency === "LKR") {
    return formatAmount(Math.round(amountUSD * config.lkrRate * 100) / 100);
  }
  return formatAmount(amountUSD);
}

function splitName(fullName) {
  const parts = String(fullName || "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const first = (parts[0] || "Handpick").slice(0, 50);
  const last = (parts.slice(1).join(" ") || "Customer").slice(0, 50);
  return { first, last };
}

function parsePaidStatus(payload) {
  const data = payload?.data ?? payload;
  if (!data || typeof data !== "object") return false;
  if (data.status === true || data.paid === true) return true;
  if (
    typeof data.status === "string" &&
    ["SUCCESS", "PAID", "COMPLETED"].includes(data.status.toUpperCase())
  )
    return true;
  if (
    typeof data.transaction_status === "string" &&
    ["SUCCESS", "PAID", "COMPLETED"].includes(
      data.transaction_status.toUpperCase(),
    )
  )
    return true;
  return false;
}

function parseReturnedAmount(payload) {
  const data = payload?.data ?? payload;
  const raw = data?.amount ?? data?.paid_amount;
  if (raw == null || raw === "") return null;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num.toFixed(2) : null;
}

function parseReturnedCurrency(payload) {
  const data = payload?.data ?? payload;
  const raw = data?.currency;
  return typeof raw === "string" && raw.trim()
    ? raw.trim().toUpperCase()
    : null;
}

export function installOnePay({
  app,
  db,
  one,
  run,
  check,
  rateLimit,
  base,
  env,
  request = fetch,
}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS payment_orders (
      id TEXT PRIMARY KEY,
      uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      provider TEXT NOT NULL,
      plan TEXT NOT NULL CHECK(plan IN ('pro', 'pdf')),
      download_id TEXT,
      amount_usd INTEGER NOT NULL,
      amount TEXT NOT NULL,
      currency TEXT NOT NULL,
      gateway_tx_id TEXT UNIQUE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'paid', 'failed', 'expired')),
      created INTEGER NOT NULL,
      settled INTEGER
    );
    CREATE INDEX IF NOT EXISTS payment_orders_uid ON payment_orders(uid, created DESC);
  `);
  const columns = db.prepare("PRAGMA table_info(payment_orders)").all();
  for (const [name, type] of [
    ["tier", "TEXT"],
    ["jobs", "INTEGER"],
  ])
    if (!columns.some((c) => c.name === name))
      db.exec(`ALTER TABLE payment_orders ADD COLUMN ${name} ${type}`);

  const config = onepayConfig(env);

  async function callGateway(path, body) {
    const res = await request(config.apiBase + path, {
      method: "POST",
      headers: {
        Authorization: config.appToken,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) {
      throw Object.assign(
        Error("OnePay payment gateway is temporarily unavailable."),
        { http: 502 },
      );
    }
    return data;
  }

  async function createCheckout({
    user,
    plan,
    tier,
    amountUSD,
    downloadId = null,
    phone = "",
  }) {
    check(config.configured, "OnePay payments are not configured.", 503);
    const orderId = randomBytes(16).toString("hex");
    const reference = "HP" + orderId.slice(0, 18).toUpperCase();
    const amount = convertAmountUSD(amountUSD, config);
    const hash = signOnePayRequest({
      appId: config.appId,
      currency: config.currency,
      amount,
      hashSalt: config.hashSalt,
    });
    const { first, last } = splitName(user.name);
    const cleanPhone =
      typeof phone === "string" && /^\+?[0-9]{9,15}$/.test(phone.replace(/[\s()-]/g, ""))
        ? phone.replace(/[\s()-]/g, "")
        : config.defaultPhone;

    // Expire stale pending orders older than 24h for this user before creating a new one
    run(
      "UPDATE payment_orders SET status='expired' WHERE uid=? AND status='pending' AND created<?",
      user.id,
      Date.now() - 86400000,
    );
    run(
      "INSERT INTO payment_orders(id,uid,provider,plan,download_id,amount_usd,amount,currency,status,created,tier,jobs) VALUES(?,?,'onepay',?,?,?,?,?,'pending',?,?,?)",
      orderId,
      user.id,
      plan,
      downloadId,
      amountUSD,
      amount,
      config.currency,
      Date.now(),
      tier?.id ?? null,
      tier?.jobs ?? null,
    );

    try {
      const payload = {
        app_id: config.appId,
        amount: Number(amount),
        currency: config.currency,
        hash,
        reference,
        customer_first_name: first,
        customer_last_name: last,
        customer_email: user.email,
        customer_phone: cleanPhone,
        transaction_redirect_url:
          base + "/?onepay=" + encodeURIComponent(orderId),
        additional_data: orderId,
      };
      const reply = await callGateway("/checkout/link/", payload);
      const data = reply?.data ?? reply;
      const gatewayUrl =
        data?.gateway?.redirect_url || data?.redirect_url || "";
      const txId =
        data?.ipg_transaction_id ||
        data?.onepay_transaction_id ||
        data?.transaction_id ||
        "";

      let validUrl = false;
      try {
        const parsed = new URL(gatewayUrl);
        validUrl =
          parsed.protocol === "https:" ||
          (env.NODE_ENV === "test" && parsed.protocol === "http:");
      } catch {}
      if (!validUrl || typeof txId !== "string" || !txId.trim()) {
        throw Object.assign(
          Error("OnePay could not initialize checkout. Please try again."),
          { http: 502 },
        );
      }

      run(
        "UPDATE payment_orders SET gateway_tx_id=? WHERE id=?",
        txId.trim(),
        orderId,
      );
      return { url: gatewayUrl, orderId, transactionId: txId.trim() };
    } catch (err) {
      run("UPDATE payment_orders SET status='failed' WHERE id=?", orderId);
      throw err;
    }
  }

  function settleOrder(order) {
    const now = Date.now();
    db.exec("BEGIN IMMEDIATE");
    try {
      const current = one(
        "SELECT * FROM payment_orders WHERE id=?",
        order.id,
      );
      if (!current) {
        db.exec("ROLLBACK");
        return null;
      }
      if (current.status === "paid") {
        db.exec("COMMIT");
        return current;
      }
      run(
        "UPDATE payment_orders SET status='paid', settled=? WHERE id=?",
        now,
        current.id,
      );
      if (current.plan === "pro") {
        grantMonth({ one, run }, current.uid, {
          tier: current.tier,
          jobs: current.jobs,
          usd: current.amount_usd,
        });
      } else if (current.download_id) {
        run(
          "UPDATE downloads SET paid=1 WHERE id=? AND uid=?",
          current.download_id,
          current.uid,
        );
      }
      db.exec("COMMIT");
      return one("SELECT * FROM payment_orders WHERE id=?", current.id);
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  // Always verify payment state server-to-server with OnePay before granting access.
  async function verifyAndSettle(order) {
    check(config.configured, "OnePay payments are not configured.", 503);
    if (!order) return { paid: false, order: null };
    if (order.status === "paid") return { paid: true, order };
    if (!order.gateway_tx_id) return { paid: false, order };

    const reply = await callGateway("/transaction/status/", {
      app_id: config.appId,
      onepay_transaction_id: order.gateway_tx_id,
    });
    if (!parsePaidStatus(reply)) return { paid: false, order };

    const returnedAmount = parseReturnedAmount(reply);
    if (returnedAmount !== null && returnedAmount !== order.amount) {
      if (env.NODE_ENV !== "test")
        console.error("OnePay amount mismatch for order", order.id);
      return { paid: false, order };
    }
    const returnedCurrency = parseReturnedCurrency(reply);
    if (returnedCurrency !== null && returnedCurrency !== order.currency) {
      if (env.NODE_ENV !== "test")
        console.error("OnePay currency mismatch for order", order.id);
      return { paid: false, order };
    }

    const settled = settleOrder(order);
    return { paid: settled?.status === "paid", order: settled };
  }

  async function confirmForUser(uid, orderId) {
    check(
      typeof orderId === "string" && /^[a-f0-9]{32}$/.test(orderId),
      "Invalid payment reference.",
    );
    const order = one(
      "SELECT * FROM payment_orders WHERE id=? AND uid=? AND provider='onepay'",
      orderId,
      uid,
    );
    check(order, "Payment record not found.", 404);
    const result = await verifyAndSettle(order);
    check(
      result.paid,
      "Payment not confirmed yet. Refresh your account shortly.",
    );
    return {
      download: order.plan === "pdf" ? order.download_id : null,
      orderId: order.id,
    };
  }

  // Server-to-server OnePay webhook. Never trusts payload directly: always calls /v3/transaction/status/.
  app.post(
    "/onepay-events",
    rateLimit({ windowMs: 60000, limit: 120 }),
    (req, res, next) => {
      if (!req.is("application/json")) return res.sendStatus(400);
      next();
    },
    express.json({ limit: "16kb" }),
    async (req, res, next) => {
      try {
        check(config.configured, "OnePay not configured.", 503);
        const body = req.body && typeof req.body === "object" ? req.body : {};
        const orderId =
          typeof body.additional_data === "string" &&
          /^[a-f0-9]{32}$/.test(body.additional_data)
            ? body.additional_data
            : null;
        const txId =
          typeof body.transaction_id === "string"
            ? body.transaction_id.trim()
            : typeof body.ipg_transaction_id === "string"
              ? body.ipg_transaction_id.trim()
              : typeof body.onepay_transaction_id === "string"
                ? body.onepay_transaction_id.trim()
                : "";

        let order = null;
        if (orderId) {
          order = one(
            "SELECT * FROM payment_orders WHERE id=? AND provider='onepay'",
            orderId,
          );
        } else if (txId) {
          order = one(
            "SELECT * FROM payment_orders WHERE gateway_tx_id=? AND provider='onepay'",
            txId,
          );
        }

        if (order) {
          // If both orderId and txId were provided, they must agree with our stored gateway transaction ID.
          if (txId && order.gateway_tx_id && txId !== order.gateway_tx_id) {
            return res.sendStatus(400);
          }
          await verifyAndSettle(order);
        }
        res.status(200).json({ ok: true });
      } catch (err) {
        next(err);
      }
    },
  );

  return {
    config,
    configured: config.configured,
    createCheckout,
    confirmForUser,
    verifyAndSettle,
  };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url) &&
  process.argv.includes("--check")
) {
  const env = process.env;
  const port = Number(env.PORT || 4080);
  const rawBase =
    env.BASE_URL ||
    (env.DOMAIN ? "https://" + env.DOMAIN : "http://localhost:" + port);
  const origin = new URL(rawBase).origin;
  const cfg = onepayConfig(env);
  console.log("Handpick OnePay IPG v3 Configuration Check");
  console.log("------------------------------------------");
  console.log("Mode:                ", env.DEMO === "false" ? "real (DEMO=false)" : "demo (DEMO=true)");
  console.log("API Base:            ", cfg.apiBase);
  console.log("Currency:            ", cfg.currency + (cfg.lkrRate ? " (rate: " + cfg.lkrRate + " LKR/USD)" : ""));
  console.log("App ID set:          ", cfg.appId ? "yes (" + cfg.appId.slice(0, 6) + "...)" : "NO");
  console.log("App Token set:       ", cfg.appToken ? "yes" : "NO");
  console.log("Hash Salt set:       ", cfg.hashSalt ? "yes" : "NO");
  console.log("OnePay Ready:        ", cfg.configured ? "YES" : "NO");
  console.log("");
  console.log("OnePay Merchant Portal -> Callback / Redirect settings:");
  console.log("  Webhook URL (server-to-server):");
  console.log("    " + origin + "/onepay-events");
  if (env.DOMAIN && new URL(origin).hostname !== env.DOMAIN) {
    console.log("    https://" + env.DOMAIN + "/onepay-events  (production)");
  }
  console.log("  Redirect URL pattern (sent per checkout):");
  console.log("    " + origin + "/?onepay=<orderId>");
  if (!cfg.configured) {
    console.log("\nAction needed: Set DEMO=false, ONEPAY_APP_ID, ONEPAY_APP_TOKEN, and ONEPAY_HASH_SALT in .env");
    process.exitCode = 1;
  }
}
