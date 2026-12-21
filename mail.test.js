import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash } from "node:crypto";
import { installMail, payload } from "./mail.js";

for (const id of ["gmail", "outlook"])
  test(id + " delegated mail flow with simulated provider", async (t) => {
    const db = new DatabaseSync(":memory:");
    const sql = (q, ...args) => db.prepare(q).run(...args);
    const one = (q, ...args) => db.prepare(q).get(...args);
    const all = (q, ...args) => db.prepare(q).all(...args);
    db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT,email TEXT,visible INTEGER);
 CREATE TABLE jobs(id INTEGER PRIMARY KEY,owner TEXT,title TEXT,active INTEGER);
 CREATE TABLE actions(uid TEXT,job INTEGER,kind TEXT);
 INSERT INTO users VALUES ('r','Recruiter','sender@example.com',0),('a','Sample','a@example.com',0);
 INSERT INTO jobs VALUES(1,'r','Designer',1),(2,'other','Other',1);
 INSERT INTO actions VALUES('a',1,'apply');`);
    const app = express();
    app.use(express.json());
    const check = (ok, message, http = 400) => {
      if (!ok) throw Object.assign(Error(message), { http });
    };
    let deliveries = [],
      challenge,
      ok = true;
    const request = async (url, opts) => {
      if (url.endsWith("/token")) {
        if (opts.body.has("code"))
          assert.equal(
            createHash("sha256")
              .update(opts.body.get("code_verifier"))
              .digest("base64url"),
            challenge,
          );
        else assert.equal(opts.body.get("refresh_token"), "private-refresh");
        return Response.json({
          refresh_token: "private-refresh",
          access_token: "access",
          scope: "https://www.googleapis.com/auth/gmail.send",
        });
      }
      assert.equal(opts.headers.Authorization, "Bearer access");
      if (!opts.body)
        return Response.json({
          email_verified: true,
          email: "sender@example.com",
          mail: "sender@example.com",
        });
      deliveries.push(JSON.parse(opts.body));
      return new Response(null, {
        status: ok ? (id === "gmail" ? 200 : 202) : 502,
      });
    };
    installMail({
      app,
      db,
      one,
      all,
      run: sql,
      check,
      clean: (x) => x.trim(),
      base: "https://example.org",
      auth: (req, res, next) => {
        req.user = { id: "r" };
        req.cookies = { hp: req.headers.sid || "test" };
        next();
      },
      pro: (req, res, next) => next(),
      demo: false,
      rateLimit: () => (req, res, next) => next(),
      env: {
        GOOGLE_CLIENT_ID: "id",
        GOOGLE_CLIENT_SECRET: "secret",
        OUTLOOK_CLIENT_ID: "id",
        OUTLOOK_CLIENT_SECRET: "secret",
        MAIL_ENCRYPTION_KEY: randomBytes(32).toString("base64"),
      },
      request,
    });
    app.use((err, req, res, next) =>
      res.status(err.http || 500).json({ message: err.message }),
    );
    const server = app.listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    t.after(() => {
      server.close();
      db.close();
    });
    const api = (path, data, sid = "test") =>
      fetch("http://127.0.0.1:" + server.address().port + "/api/mail" + path, {
        redirect: "manual",
        headers: { "Content-Type": "application/json", sid },
        ...(data ? { method: "POST", body: JSON.stringify(data) } : {}),
      });
    const link = new URL(
      (await (await api("/connect", { provider: id })).json()).url,
    );
    challenge = link.searchParams.get("code_challenge");
    const callback =
      "/callback/" +
      id +
      "?state=" +
      link.searchParams.get("state") +
      "&code=one";
    const result = async (sid) =>
      (await api(callback, null, sid)).headers.get("location");
    assert.match(await result("wrong"), /connected=0/);
    assert.match(await result(), /connected=1/);
    assert.match(await result(), /connected=0/);
    assert.ok(
      !one("SELECT secret FROM mailboxes").secret.includes("private-refresh"),
    );
    const data = {
      job: 1,
      target: "a",
      from: "sender@example.com",
      provider: id,
      to: "a@example.com",
      kind: "interest",
      subject: "Designer role",
      message: "Hello, sample!",
    };
    for (const override of [
      { job: 2 },
      { to: "other@example.com" },
      { from: "other@example.com" },
    ])
      assert.equal(
        (await api("/send", { ...data, ...override })).status,
        403 + (override.from ? 6 : 0),
      );
    assert.equal(deliveries.length, 0);
    assert.equal((await api("/send", data)).status, 200);
    assert.equal((await api("/send", data)).status, 409);
    assert.equal(deliveries.length, 1);
    if (id === "gmail")
      assert.match(
        Buffer.from(deliveries[0].raw, "base64url").toString(),
        /To: a@example.com/,
      );
    else
      assert.equal(
        deliveries[0].message.toRecipients[0].emailAddress.address,
        data.to,
      );
    assert.equal((await (await api("")).json()).history[0].status, "accepted");
    ok = false;
    const follow = { ...data, kind: "question", message: "Available?" };
    assert.equal((await api("/send", follow)).status, 502);
    assert.equal((await api("/send", follow)).status, 409);
    sql("DELETE FROM actions");
    assert.equal(
      (await api("/send", { ...data, message: "Second" })).status,
      403,
    );
    await api("/disconnect", {});
    assert.equal(one("SELECT * FROM mailboxes"), undefined);
    assert.throws(() =>
      payload(id, data.from, data.to, "Hi\r\nBcc: unsafe", "Text"),
    );
  });
