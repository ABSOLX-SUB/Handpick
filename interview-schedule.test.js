import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import express from "express";
import { installSchedule } from "./interview-schedule.js";
import { resolveTime } from "./interview-time.js";

test("Scheduling honors the selected zone, invalid dates and daylight saving transitions", () => {
  assert.equal(
    resolveTime("2026-01-15", "10:00", "Asia/Colombo"),
    Date.parse("2026-01-15T04:30Z"),
  );
  assert.equal(
    resolveTime("2026-01-15", "10:00", "Asia/Dubai"),
    Date.parse("2026-01-15T06:00Z"),
  );
  for (const [date, time] of [
    ["2026-03-08", "02:30"],
    ["2026-11-01", "01:15"],
    ["2026-02-30", "09:00"],
    ["2026-03-09", "25:00"],
  ])
    assert.equal(resolveTime(date, time, "America/New_York"), null);
  assert.equal(resolveTime("2026-01-15", "10:00", "Unknown/City"), null);
});

test("Meet, Zoom and Teams scheduling with simulated OAuth, availability, notification and recovery", async (t) => {
  const app = express(),
    db = new DatabaseSync(":memory:");
  const run = (q, ...values) => db.prepare(q).run(...values);
  const one = (q, ...values) => db.prepare(q).get(...values);
  const all = (q, ...values) => db.prepare(q).all(...values);
  db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
    CREATE TABLE recruiters(id TEXT PRIMARY KEY, company TEXT);
    INSERT INTO users VALUES('one'),('two');
    INSERT INTO recruiters VALUES('one','Test Studio'),('two','Second Studio');`);
  app.use(express.json());
  const auth = (req, res, next) => {
    req.cookies = { hp: req.headers.sid || "session" };
    req.user = { id: req.headers.uid || "one" };
    req.scope = [req.user.id, null];
    next();
  };
  const check = (v, m, http = 400) => {
    if (!v) throw Object.assign(Error(m), { http });
  };
  let busy = false,
    fail = false,
    uncertain = false,
    noTeams = false;
  const calls = [];
  async function request(url, options) {
    const { method, body } = options;
    if (url.endsWith("/token")) {
      if (url.includes("zoom.us"))
        assert.match(options.headers.Authorization, /^Basic /);
      const refresh = body.get("grant_type") === "refresh_token";
      if (refresh) assert.ok(body.get("refresh_token").startsWith("secret-"));
      return Response.json({
        refresh_token: "secret-" + Math.random(),
        access_token: "access",
        scope: url.includes("microsoftonline.com")
          ? "User.Read Calendars.ReadWrite"
          : "https://www.googleapis.com/auth/calendar.events.owned https://www.googleapis.com/auth/calendar.freebusy",
      });
    }
    assert.equal(options.headers.Authorization, "Bearer access");
    if (url.includes("graph.microsoft.com/v1.0/me?$select=mail"))
      return Response.json({ mail: "teams@example.com" });
    if (url.endsWith("/userinfo") || url.endsWith("/users/me"))
      return Response.json({
        email: "organizer@example.com",
        email_verified: true,
      });
    const payload = body ? JSON.parse(body) : null;
    calls.push({ url, method, payload });
    if (method === "DELETE") return new Response(null, { status: 204 });
    if (url.endsWith("/me/calendar/getSchedule"))
      return Response.json({
        value: [{ scheduleItems: busy ? [{ status: "busy" }] : [] }],
      });
    if (url.endsWith("/me/events"))
      return Response.json({ id: "opaque+id/1=", isOnlineMeeting: !noTeams });
    if (url.includes("graph.microsoft.com") && method === "GET")
      return Response.json({
        isOnlineMeeting: true,
        onlineMeeting: {
          joinUrl: "https://teams.microsoft.com/l/meetup-join/meeting",
        },
      });
    if (url.endsWith("/freeBusy"))
      return Response.json({
        calendars: { primary: { busy: busy ? [{}] : [] } },
      });
    if (url.endsWith("/users/me/meetings"))
      return Response.json({
        id: 123456789,
        join_url: "https://us02web.zoom.us/j/123456789?pwd=test",
        start_url: "private-host-link",
      });
    if (method === "POST")
      return Response.json({
        id: payload.id,
        conferenceData: {
          createRequest: { status: { statusCode: "pending" } },
        },
      });
    if (method === "GET")
      return Response.json({
        hangoutLink: "https://meet.google.com/abc-defg-hij",
      });
    if (method === "PATCH") {
      if (uncertain) throw Error("Simulated timeout");
      if (fail) return new Response(null, { status: 403 });
      return Response.json({});
    }
    throw Error("Unexpected request");
  }
  installSchedule({
    app,
    db,
    run,
    one,
    all,
    check,
    request,
    auth,
    pro: (req, res, next) => next(),
    studioAccess: [auth],
    demo: false,
    base: "https://handpick.example.com",
    rateLimit: () => (req, res, next) => next(),
    clean: (s) => s.trim(),
    env: {
      GOOGLE_CLIENT_ID: "google",
      GOOGLE_CLIENT_SECRET: "google-secret",
      ZOOM_CLIENT_ID: "zoom",
      ZOOM_CLIENT_SECRET: "zoom-secret",
      TEAMS_CLIENT_ID: "teams",
      TEAMS_CLIENT_SECRET: "teams-secret",
      MAIL_ENCRYPTION_KEY: randomBytes(32).toString("base64"),
    },
  });
  app.use((e, req, res, next) =>
    res.status(e.http || 500).json({ error: e.message }),
  );
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => {
    server.close();
    db.close();
  });
  const api = (part, body, headers = {}) =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/" + part, {
      redirect: "manual",
      headers: { "Content-Type": "application/json", ...headers },
      ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
    });
  const book = "studio/calendar/book",
    agenda = "studio/calendar/agenda";
  const input = {
    provider: "meet",
    date: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
    time: "10:30",
    zone: "Asia/Colombo",
    duration: 30,
    role: "Engineer",
    name: "Alex Morgan",
    email: "alex@example.com",
    company: "Test Studio",
    note: "Bring your <examples>",
    demo: false,
    organizer: "organizer@example.com",
    zoomHost: "organizer@example.com",
  };
  assert.equal((await api(book, input)).status, 409);
  for (const provider of ["google", "zoom", "teams"]) {
    const link = new URL(
      (await (await api("calendar/connect", { provider })).json()).url,
    );
    const callback =
      "calendar/callback/" +
      provider +
      "?code=sample&state=" +
      link.searchParams.get("state");
    assert.match(
      (await api(callback, null, { sid: "other" })).headers.get("location"),
      /linked=failed/,
    );
    assert.match(
      (await api(callback)).headers.get("location"),
      new RegExp("linked=" + provider),
    );
    assert.match(
      (await api(callback)).headers.get("location"),
      /linked=failed/,
    );
    assert.ok(
      !one(
        "SELECT secret FROM calendar_accounts WHERE provider=?",
        provider,
      ).secret.includes("secret-"),
    );
  }
  assert.equal((await api(book, { ...input, email: "invalid" })).status, 400);
  assert.equal((await api(book, { ...input, demo: true })).status, 409);
  busy = true;
  assert.equal((await api(book, input)).status, 409);
  assert.equal(calls.length, 1);
  busy = false;
  for (const provider of ["meet", "zoom"]) {
    calls.length = 0;
    const response = await api(book, { ...input, provider });
    assert.equal(response.status, 201);
    const item = await response.json();
    assert.equal(item.state, "scheduled");
    assert.ok(!JSON.stringify(item).includes("private-host-link"));
    assert.match(
      item.link,
      provider === "zoom" ? /zoom\.us/ : /meet\.google\.com/,
    );
    const creation = calls.find((c) => c.url.includes("/events?"));
    assert.equal(creation.payload.attendees, undefined);
    assert.match(creation.url, /sendUpdates=none/);
    assert.equal(
      creation.payload.start.dateTime,
      input.date + "T05:00:00.000Z",
    );
    if (provider === "meet")
      assert.equal(
        creation.payload.conferenceData.createRequest.conferenceSolutionKey
          .type,
        "hangoutsMeet",
      );
    else assert.equal(creation.payload.location, item.link);
    const notification = calls.at(-1);
    assert.equal(notification.method, "PATCH");
    assert.match(notification.url, /sendUpdates=all/);
    assert.equal(notification.payload.attendees[0].email, input.email);
    assert.match(
      notification.payload.description,
      /Bring your &lt;examples&gt;/,
    );
    assert.equal((await api(book, input)).status, 409);
    assert.equal(calls.filter((c) => c.method === "PATCH").length, 1);
    assert.deepEqual(
      (await (await api(agenda, null, { uid: "two" })).json()).records,
      [],
    );
    const cancel = "studio/calendar/" + item.id + "/cancel";
    assert.equal((await api(cancel, {}, { uid: "two" })).status, 404);
    assert.equal((await api(cancel, {})).status, 200);
    assert.equal(
      calls.filter((c) => c.method === "DELETE").length,
      provider === "zoom" ? 2 : 1,
    );
    assert.match(
      calls.find((c) => c.method === "DELETE").url,
      /sendUpdates=all/,
    );
  }
  fail = true;
  calls.length = 0;
  assert.equal((await api(book, { ...input, provider: "zoom" })).status, 502);
  assert.equal(calls.filter((c) => c.method === "DELETE").length, 2);
  assert.deepEqual((await (await api(agenda)).json()).records, []);
  fail = false;
  uncertain = true;
  assert.equal((await api(book, input)).status, 502);
  assert.equal((await (await api(agenda)).json()).records[0].state, "check");
  assert.equal((await api(book, input)).status, 409);
  await api("calendar/disconnect", { provider: "google" });
  assert.equal((await (await api(agenda)).json()).accounts.google.email, null);
  calls.length = 0;
  const ms = {
    ...input,
    provider: "teams",
    organizer: "teams@example.com",
    time: "15:30",
  };
  uncertain = false;
  busy = true;
  assert.equal((await api(book, ms)).status, 409);
  assert.deepEqual(calls[0].payload.schedules, ["teams@example.com"]);
  busy = false;
  noTeams = true;
  assert.equal((await api(book, ms)).status, 502);
  assert.equal(calls.at(-1).method, "DELETE");
  assert.equal(calls.filter((c) => c.method === "PATCH").length, 0);
  noTeams = false;
  const msResult = await api(book, ms);
  assert.equal(msResult.status, 201);
  const item = await msResult.json();
  assert.match(item.link, /teams\.microsoft\.com/);
  const event = calls.find((c) => c.url.endsWith("/me/events")).payload;
  assert.equal(event.onlineMeetingProvider, "teamsForBusiness");
  assert.equal(event.attendees, undefined);
  assert.equal(event.start.dateTime, input.date + "T10:00:00");
  assert.deepEqual(calls.at(-1).payload, {
    attendees: [
      {
        emailAddress: { address: input.email, name: input.name },
        type: "required",
      },
    ],
  });
  assert.equal(
    (await api("studio/calendar/" + item.id + "/cancel", {})).status,
    200,
  );
  assert.equal(calls.at(-1).method, "DELETE");
  assert.match(calls.at(-1).url, /opaque%2Bid%2F1%3D/);
  assert.ok(
    calls.every((c) => c.url.startsWith("https://graph.microsoft.com/")),
  );
});
