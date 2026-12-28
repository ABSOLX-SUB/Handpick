import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import express from "express";
import {
  convertAmountUSD,
  installOnePay,
  onepayConfig,
  signOnePayRequest,
} from "./onepay.js";
import { configProblems } from "./config.js";

function createOnePayHarness(t, overrides = {}) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, name TEXT, until INTEGER DEFAULT 0, tier TEXT, jobLimit INTEGER, planUSD INTEGER);
    CREATE TABLE trials(id TEXT PRIMARY KEY, until INTEGER NOT NULL);
    CREATE TABLE downloads(id TEXT PRIMARY KEY, uid TEXT REFERENCES users ON DELETE CASCADE, draft TEXT, paid INTEGER DEFAULT 0, created INTEGER);
    INSERT INTO users(id, email, name, until) VALUES('u1', 'boss@example.com', 'Nila Perera', 0);
    INSERT INTO users(id, email, name, until) VALUES('u2', 'other@example.com', 'Other User', 0);
    INSERT INTO downloads(id, uid, draft, paid, created) VALUES('dl1', 'u1', '{}', 0, 1000);
  `);
  const one = (sql, ...args) => db.prepare(sql).get(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const check = (cond, msg, http = 400) => {
    if (!cond) throw Object.assign(Error(msg), { http });
  };

  const calls = [];
  let gatewayState = {
    paid: false,
    amount: null,
    currency: null,
  };

  const request = async (url, opts) => {
    const body = JSON.parse(opts.body);
    calls.push({ url, headers: opts.headers, body });
    if (url.endsWith("/checkout/link/")) {
      return Response.json({
        status: 1000,
        message: "success",
        data: {
          ipg_transaction_id: "OPTX-" + calls.length,
          gateway: {
            redirect_url:
              "https://checkout.onepay.lk/pay/OPTX-" + calls.length,
          },
        },
      });
    }
    if (url.endsWith("/transaction/status/")) {
      return Response.json({
        status: 1000,
        data: {
          status: gatewayState.paid,
          amount: gatewayState.amount,
          currency: gatewayState.currency,
          onepay_transaction_id: body.onepay_transaction_id,
        },
      });
    }
    return new Response(null, { status: 404 });
  };

  const app = express();
  const onepay = installOnePay({
    app,
    db,
    one,
    run,
    check,
    rateLimit: () => (req, res, next) => next(),
    base: "https://talent.youhandpick.com",
    env: {
      NODE_ENV: "test",
      DEMO: "false",
      ONEPAY_APP_ID: "APP12345",
      ONEPAY_APP_TOKEN: "tok_live_secret",
      ONEPAY_HASH_SALT: "salt_secret_xyz",
      ONEPAY_CURRENCY: overrides.currency || "USD",
      ONEPAY_LKR_RATE: overrides.lkrRate ? String(overrides.lkrRate) : "",
    },
    request,
  });
  app.use((err, req, res, next) =>
    res.status(err.http || 500).json({ error: err.message }),
  );
  return {
    db,
    app,
    onepay,
    calls,
    setGatewayState: (next) => {
      gatewayState = { ...gatewayState, ...next };
    },
  };
}

test("OnePay SHA-256 request signing and USD/LKR conversion follow v3 specification", () => {
  const expected = createHash("sha256")
    .update("APP12345USD100.00salt_secret_xyz")
    .digest("hex");
  assert.equal(
    signOnePayRequest({
      appId: "APP12345",
      currency: "USD",
      amount: 100,
      hashSalt: "salt_secret_xyz",
    }),
    expected,
  );
  assert.equal(
    convertAmountUSD(2, { currency: "USD", lkrRate: null }),
    "2.00",
  );
  assert.equal(
    convertAmountUSD(100, { currency: "LKR", lkrRate: 300 }),
    "30000.00",
  );
});

test("OnePay checkout verifies status server-to-server, blocks amount/currency tampering, and fulfills idempotently", async (t) => {
  const { db, app, onepay, calls, setGatewayState } = createOnePayHarness(t);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;

  // 1. Create recruiter plan checkout ($100 USD)
  const session = await onepay.createCheckout({
    user: { id: "u1", name: "Nila Perera", email: "boss@example.com" },
    plan: "pro",
    tier: { id: "starter", jobs: 3 },
    amountUSD: 100,
  });
  assert.equal(session.url, "https://checkout.onepay.lk/pay/OPTX-1");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers.Authorization, "tok_live_secret");
  assert.equal(calls[0].body.app_id, "APP12345");
  assert.equal(calls[0].body.currency, "USD");
  assert.equal(calls[0].body.amount, 100);
  assert.equal(
    calls[0].body.hash,
    signOnePayRequest({
      appId: "APP12345",
      currency: "USD",
      amount: 100,
      hashSalt: "salt_secret_xyz",
    }),
  );
  assert.equal(
    calls[0].body.transaction_redirect_url,
    "https://talent.youhandpick.com/?onepay=" + session.orderId,
  );

  // 2. Spoofed webhook before OnePay actually marks paid MUST NOT grant access
  setGatewayState({ paid: false, amount: 100, currency: "USD" });
  const spoofed = await fetch(url + "/onepay-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transaction_id: "OPTX-1",
      additional_data: session.orderId,
      status: "SUCCESS",
    }),
  });
  assert.equal(spoofed.status, 200);
  assert.equal(db.prepare("SELECT until FROM users WHERE id='u1'").get().until, 0);

  // 3. Amount mismatch from gateway MUST NOT grant access
  setGatewayState({ paid: true, amount: 1, currency: "USD" });
  await fetch(url + "/onepay-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transaction_id: "OPTX-1",
      additional_data: session.orderId,
    }),
  });
  assert.equal(db.prepare("SELECT until FROM users WHERE id='u1'").get().until, 0);

  // 4. Verified paid status settles atomically & marks trial consumed
  setGatewayState({ paid: true, amount: 100, currency: "USD" });
  const okHook = await fetch(url + "/onepay-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transaction_id: "OPTX-1",
      additional_data: session.orderId,
    }),
  });
  assert.equal(okHook.status, 200);
  const firstUntil = db
    .prepare("SELECT until FROM users WHERE id='u1'")
    .get().until;
  assert.ok(firstUntil > Date.now() + 29 * 86400000);
  assert.equal(
    db.prepare("SELECT status FROM payment_orders WHERE id=?").get(session.orderId)
      .status,
    "paid",
  );
  assert.ok(db.prepare("SELECT 1 FROM trials WHERE id='u1'").get());

  assert.deepEqual(
    { ...db.prepare("SELECT tier,jobLimit,planUSD FROM users WHERE id='u1'").get() },
    { tier: "starter", jobLimit: 3, planUSD: 100 },
  );

  // 5. Duplicate webhook & return confirmation MUST be idempotent (never double-extend)
  await fetch(url + "/onepay-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transaction_id: "OPTX-1",
      additional_data: session.orderId,
    }),
  });
  const confirmed = await onepay.confirmForUser("u1", session.orderId);
  assert.equal(confirmed.download, null);
  assert.equal(
    db.prepare("SELECT until FROM users WHERE id='u1'").get().until,
    firstUntil,
  );
});

test("OnePay $2 resume checkout in LKR enforces owner isolation and unlocks download", async (t) => {
  const { db, onepay, setGatewayState } = createOnePayHarness(t, {
    currency: "LKR",
    lkrRate: 300,
  });
  const session = await onepay.createCheckout({
    user: { id: "u1", name: "Nila", email: "boss@example.com" },
    plan: "pdf",
    amountUSD: 2,
    downloadId: "dl1",
    phone: "+94771234567",
  });
  const stored = db
    .prepare("SELECT amount, currency FROM payment_orders WHERE id=?")
    .get(session.orderId);
  assert.deepEqual({ ...stored }, { amount: "600.00", currency: "LKR" });

  // Another user cannot confirm or claim u1's order
  setGatewayState({ paid: true, amount: 600, currency: "LKR" });
  await assert.rejects(
    onepay.confirmForUser("u2", session.orderId),
    (err) => err.http === 404,
  );

  // Legitimate owner confirms and unlocks paid download
  const res = await onepay.confirmForUser("u1", session.orderId);
  assert.equal(res.download, "dl1");
  assert.equal(
    db.prepare("SELECT paid FROM downloads WHERE id='dl1'").get().paid,
    1,
  );
});

test("Strict DEMO=false allows loopback localhost HTTP with warning, blocks public HTTP, and validates OnePay env", () => {
  const baseEnv = {
    DEMO: "false",
    GOOGLE_CLIENT_ID: "123.apps.googleusercontent.com",
    GOOGLE_CLIENT_SECRET: "test-client-secret",
  };
  // Localhost with DEMO=false is allowed (with warning)
  const local = configProblems({
    ...baseEnv,
    BASE_URL: "http://localhost:4080",
  });
  assert.deepEqual(local.errors, []);
  assert.ok(local.warnings.some((w) => w.includes("local HTTP")));

  // Public non-HTTPS domain MUST still fail
  const publicHttp = configProblems({
    ...baseEnv,
    BASE_URL: "http://talent.youhandpick.com",
  });
  assert.equal(publicHttp.errors.length, 1);

  // Valid OnePay USD config passes cleanly with no missing-gateway warning
  const validOnePay = configProblems({
    ...baseEnv,
    BASE_URL: "https://talent.youhandpick.com",
    TRUST_PROXY: "1",
    ONEPAY_APP_ID: "APP123",
    ONEPAY_APP_TOKEN: "TOK123",
    ONEPAY_HASH_SALT: "SALT123",
    ONEPAY_CURRENCY: "USD",
  });
  assert.deepEqual(validOnePay.errors, []);
  assert.ok(!validOnePay.warnings.some((w) => w.includes("payment gateway")));

  // Partial OnePay credentials or LKR without rate fail startup validation
  assert.equal(
    configProblems({
      ...baseEnv,
      BASE_URL: "https://talent.youhandpick.com",
      ONEPAY_APP_ID: "APP123",
    }).errors.length,
    1,
  );
  assert.equal(
    configProblems({
      ...baseEnv,
      BASE_URL: "https://talent.youhandpick.com",
      ONEPAY_APP_ID: "APP123",
      ONEPAY_APP_TOKEN: "TOK123",
      ONEPAY_HASH_SALT: "SALT123",
      ONEPAY_CURRENCY: "LKR",
    }).errors.length,
    1,
  );
  assert.equal(
    onepayConfig({
      DEMO: "false",
      ONEPAY_APP_ID: "your-app-id",
      ONEPAY_APP_TOKEN: "tok",
      ONEPAY_HASH_SALT: "salt",
    }).configured,
    false,
  );
});
