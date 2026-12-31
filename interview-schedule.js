import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { installCalendarAccounts } from "./calendar-service.js";
import { address } from "./mail.js";
import { demoCompany } from "./company-sample.js";
import {
  durations,
  resolveTime,
  inviteMessage,
  organizerService,
  organizerName,
} from "./interview-time.js";

const day = 86400000;
const events = "/calendars/primary/events/";
const path = "/api/studio/calendar/";
const iso = (t) => new Date(t).toISOString();
const teamsEvent = (id) => "/me/events/" + encodeURIComponent(id);
const graphTime = (t) => ({ dateTime: iso(t).slice(0, 19), timeZone: "UTC" });
function joinLink(value, provider) {
  if (typeof value !== "string") return null;
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password || u.port)
      return null;
    if (provider === "teams")
      return /(^|\.)teams\.(microsoft\.com|cloud\.microsoft)$/.test(u.hostname)
        ? u.href
        : null;
    if (
      provider === "meet"
        ? u.hostname === "meet.google.com"
        : /(^|\.)zoom\.(us|com)$/.test(u.hostname)
    )
      return u.href;
  } catch {}
  return null;
}
// Google interprets event descriptions as HTML.
const escape = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\n", "<br>");
export function installSchedule(options) {
  const {
    app,
    db,
    one,
    all,
    run,
    check,
    clean,
    rateLimit,
    demo,
    studioAccess,
    onBooked,
    onCanceled,
  } = options;
  const accounts = installCalendarAccounts(options);
  const limit = rateLimit({ windowMs: 60000, limit: 12 });
  db.exec(`
  CREATE TABLE IF NOT EXISTS interview_bookings (
    id TEXT PRIMARY KEY,owner TEXT REFERENCES users(id) ON DELETE CASCADE,preview TEXT,
    company TEXT NOT NULL,role TEXT NOT NULL,name TEXT NOT NULL,email TEXT NOT NULL,
    provider TEXT NOT NULL,starts INTEGER NOT NULL,ends INTEGER NOT NULL,zone TEXT NOT NULL,
    note TEXT NOT NULL,organizer TEXT,zoom_host TEXT,zoom_id TEXT,link TEXT,
    state TEXT NOT NULL,created INTEGER NOT NULL,
    CHECK((owner IS NULL)!=(preview IS NULL))
  );
  CREATE INDEX IF NOT EXISTS booking_time ON interview_bookings(owner,preview,starts,ends);`);
  for (const [col, def] of Object.entries({
    teams_event: "TEXT",
    job_id: "INTEGER",
    candidate_uid: "TEXT",
  })) {
    if (
      !one(
        "SELECT name FROM pragma_table_info('interview_bookings') WHERE name=?",
        col,
      )
    )
      db.exec(`ALTER TABLE interview_bookings ADD COLUMN ${col} ${def}`);
  }
  const purge = () =>
    run(
      "DELETE FROM interview_bookings WHERE ends<=? OR (?=1 AND created<=?)",
      Date.now() - 30 * day,
      Number(demo),
      Date.now() - day,
    );
  purge();
  setInterval(purge, 3600000).unref();
  const scope = "owner IS ? AND preview IS ?";
  const view =
    "id,company,role,name,email,provider,starts,ends,zone,note,link,state,organizer,job_id AS jobId,candidate_uid AS candidateUid";
  const row = (id) =>
    one("SELECT " + view + " FROM interview_bookings WHERE id=?", id);
  app.get(path + "agenda", ...studioAccess, (req, res) => {
    const uid = req.scope[0];
    const company = uid
      ? one("SELECT company FROM recruiters WHERE id=?", uid).company
      : demoCompany.company;
    const records = all(
      "SELECT " +
        view +
        " FROM interview_bookings WHERE " +
        scope +
        " AND ends>? ORDER BY starts",
      ...req.scope,
      Date.now(),
    );
    let candidate;
    if (req.query.response) {
      candidate = one(
        "SELECT r.name,r.email,v.name AS role FROM voice_responses r JOIN voice_interviews v ON v.id=r.interview WHERE r.id=? AND v.owner IS ? AND v.preview IS ? AND v.expires>?",
        String(req.query.response),
        ...req.scope,
        Date.now(),
      );
    }
    res.json({
      company,
      records,
      accounts: accounts.status(uid),
      demo,
      candidate,
    });
  });
  async function remove(id, google, zoom, zoomId, notify) {
    await google(
      events + id + "?sendUpdates=" + (notify ? "all" : "none"),
      "DELETE",
    );
    if (zoomId) await zoom("/meetings/" + zoomId, "DELETE");
  }
  const release = (id) => run("DELETE FROM interview_bookings WHERE id=?", id);
  const update = (id, state) =>
    run("UPDATE interview_bookings SET state=? WHERE id=?", state, id);
  app.post(path + "book", ...studioAccess, limit, async (req, res) => {
    const [uid, preview] = req.scope,
      b = req.body || {};
    const role = clean(b.role, 150),
      name = clean(b.name, 100),
      email = clean(b.email, 254).toLowerCase();
    const note = typeof b.note === "string" ? b.note.trim() : "";
    const { provider, date, time, zone, duration } = b;
    check(
      address(email) &&
        !/[\r\n\0]/.test(name + role) &&
        note.length <= 1000 &&
        !note.includes("\0"),
      "Check the candidate email, interview title and message.",
    );
    check(
      ["meet", "zoom", "teams"].includes(provider),
      "Choose Google Meet, Zoom or Microsoft Teams.",
    );
    const starts = resolveTime(date, time, zone);
    check(
      starts !== null,
      "Choose a valid date and an unambiguous time in this time zone.",
    );
    check(
      starts > Date.now() && starts < Date.now() + 366 * day,
      "Select a future time within the next year.",
    );
    check(durations.includes(duration), "Choose a meeting duration.");
    const ends = starts + duration * 60000;
    const company = uid
      ? one("SELECT company FROM recruiters WHERE id=?", uid).company
      : demoCompany.company;
    const status = accounts.status(uid);
    const organizer = status[organizerService(provider)].email,
      zoomHost = provider === "zoom" ? status.zoom.email : null;
    check(
      demo === b.demo &&
        b.company === company &&
        (demo ||
          (organizer &&
            organizer === b.organizer &&
            (provider !== "zoom" || (zoomHost && zoomHost === b.zoomHost)))),
      "Check the connected accounts and company, then refresh the page.",
      409,
    );
    check(
      !organizer || organizer.toLowerCase() !== email,
      "Enter the candidate’s email, not the organizer’s.",
    );
    check(
      one(
        "SELECT count(*) AS n FROM interview_bookings WHERE " +
          scope +
          " AND created>?",
        ...req.scope,
        Date.now() - day,
      ).n < 75,
      "Daily scheduling limit reached.",
      429,
    );
    // Reserve the slot atomically before calling either provider. A second submit
    // from any tab cannot create a second meeting while the first is in flight.
    const id = randomBytes(16).toString("hex");
    const inserted = run(
      "INSERT INTO interview_bookings (id,owner,preview,company,role,name,email,provider,starts,ends,zone,note,organizer,zoom_host,state,created) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM interview_bookings WHERE " +
        scope +
        " AND starts<? AND ends>?)",
      id,
      uid,
      preview,
      company,
      role,
      name,
      email,
      provider,
      starts,
      ends,
      zone,
      note,
      organizer,
      zoomHost,
      demo ? "demo" : "creating",
      Date.now(),
      ...req.scope,
      ends,
      starts,
    );
    check(
      inserted.changes,
      "You already have an interview at this time. Choose another slot.",
      409,
    );
    const finalize = (bookingId) => {
      const saved = row(bookingId);
      if (onBooked && uid) {
        try {
          onBooked({
            booking: saved,
            recruiterId: uid,
            jobId: b.jobId ?? null,
            candidateUid: b.candidateUid ?? null,
          });
        } catch (err) {
          console.error("Post-booking pipeline sync failed", err.message);
        }
      }
      return row(bookingId);
    };
    if (demo) return res.status(201).json(finalize(id));
    let google,
      teams,
      teamsId,
      zoom,
      zoomId,
      link,
      creatingZoom = false,
      creatingEvent = false,
      sending = false;
    try {
      const summary = "First interview · " + role + " · " + company;
      const invitation = inviteMessage(name, role, company, provider, note);
      if (provider === "teams") {
        teams = await accounts.access(uid, "teams", organizer);
        const start = graphTime(starts),
          end = graphTime(ends);
        const availability = await teams("/me/calendar/getSchedule", "POST", {
          schedules: [organizer],
          startTime: start,
          endTime: end,
          availabilityViewInterval: 5,
        });
        const schedule = availability.value?.[0];
        check(
          !schedule?.error && Array.isArray(schedule?.scheduleItems),
          "Could not check your Outlook Calendar. Reconnect Microsoft Teams and try again.",
          502,
        );
        check(
          schedule.scheduleItems.every(
            (s) => s.status === "free" || s.status === "workingElsewhere",
          ),
          "Your Outlook Calendar is busy at that time. Choose another slot.",
          409,
        );
        creatingEvent = true;
        // Add the guest only after Graph has provisioned a Teams join URL.
        // An attendees-only PATCH preserves the Teams meeting body.
        let meeting = await teams("/me/events", "POST", {
          subject: summary,
          body: { contentType: "text", content: invitation },
          start,
          end,
          transactionId: id,
          isOnlineMeeting: true,
          onlineMeetingProvider: "teamsForBusiness",
          sensitivity: "private",
          isReminderOn: true,
          reminderMinutesBeforeStart: 15,
          responseRequested: true,
        });
        check(
          typeof meeting.id === "string" && meeting.id,
          "Check Outlook Calendar for an incomplete meeting.",
          502,
        );
        teamsId = meeting.id;
        run(
          "UPDATE interview_bookings SET teams_event=? WHERE id=?",
          teamsId,
          id,
        );
        for (
          let i = 0;
          i < 5 &&
          !meeting.onlineMeeting?.joinUrl &&
          meeting.isOnlineMeeting !== false;
          i++
        ) {
          await delay(350 * (i + 1));
          meeting = await teams(
            teamsEvent(teamsId) + "?$select=onlineMeeting,isOnlineMeeting",
          );
        }
        link = joinLink(meeting.onlineMeeting?.joinUrl, "teams");
        check(
          link,
          "Microsoft could not create a Teams link. Check that your organization has enabled Teams for your calendar.",
          502,
        );
      } else {
        google = await accounts.access(uid, "google", organizer);
        const busy = await google("/freeBusy", "POST", {
          timeMin: iso(starts),
          timeMax: iso(ends),
          items: [{ id: "primary" }],
        });
        const primary = busy.calendars?.primary;
        check(
          primary && !primary.errors?.length && Array.isArray(primary.busy),
          "Could not check your Google Calendar. Reconnect it and try again.",
          502,
        );
        check(
          !primary.busy.length,
          "Your Google Calendar is busy at that time. Choose another slot.",
          409,
        );
        if (provider === "zoom") {
          zoom = await accounts.access(uid, "zoom", zoomHost);
          creatingZoom = true;
          const meeting = await zoom("/users/me/meetings", "POST", {
            type: 2,
            topic: summary,
            start_time: iso(starts).replace(".000Z", "Z"),
            duration,
            settings: {
              waiting_room: true,
              join_before_host: false,
              auto_recording: "none",
              use_pmi: false,
            },
          });
          check(
            /^\d+$/.test(String(meeting.id)),
            "Check Zoom for a meeting without a join link.",
            502,
          );
          zoomId = String(meeting.id);
          run("UPDATE interview_bookings SET zoom_id=? WHERE id=?", zoomId, id);
          link = joinLink(meeting.join_url, "zoom");
          check(link, "Zoom did not return a valid join link.", 502);
        }
        // Request a private event first. A pending / failed Meet creation must
        // never send the candidate an invitation with a missing conference URL.
        creatingEvent = true;
        let event = await google(
          events.slice(0, -1) + "?conferenceDataVersion=1&sendUpdates=none",
          "POST",
          {
            id,
            summary,
            visibility: "private",
            guestsCanInviteOthers: false,
            start: { dateTime: iso(starts), timeZone: zone },
            end: { dateTime: iso(ends), timeZone: zone },
            reminders: {
              useDefault: false,
              overrides: [{ method: "popup", minutes: 15 }],
            },
            ...(provider === "meet"
              ? {
                  conferenceData: {
                    createRequest: {
                      requestId: id,
                      conferenceSolutionKey: { type: "hangoutsMeet" },
                    },
                  },
                }
              : { location: link }),
          },
        );
        if (provider === "meet") {
          for (let i = 0; i <= 6; i++) {
            link = joinLink(
              event.hangoutLink ||
                event.conferenceData?.entryPoints?.find(
                  (x) => x.entryPointType === "video",
                )?.uri,
              "meet",
            );
            if (
              link ||
              i === 6 ||
              event.conferenceData?.createRequest?.status?.statusCode ===
                "failure"
            )
              break;
            await delay(350 * (i + 1));
            event = await google(events + id);
          }
        }
      }
      check(
        link,
        "No conference link was available. Check the meeting provider and try again.",
        502,
      );
      check(
        run("UPDATE interview_bookings SET link=? WHERE id=?", link, id)
          .changes,
        "Booking unavailable.",
        409,
      );
      sending = true;
      if (teams) {
        await teams(teamsEvent(teamsId), "PATCH", {
          attendees: [
            { type: "required", emailAddress: { address: email, name } },
          ],
        });
      } else {
        const description =
          escape(invitation) + "<br><br>Join the interview<br>" + escape(link);
        await google(
          events + id + "?sendUpdates=all&conferenceDataVersion=1",
          "PATCH",
          { description, attendees: [{ email, displayName: name }] },
        );
      }
      update(id, "scheduled");
      res.status(201).json(finalize(id));
    } catch (e) {
      // A lost response may follow a successful email. Never resend blindly.
      if (sending && !(e.providerStatus >= 400 && e.providerStatus < 500)) {
        let confirmed = false;
        try {
          const event = teams
            ? await teams(teamsEvent(teamsId) + "?$select=attendees")
            : await google(events + id);
          confirmed = event.attendees?.some(
            (x) =>
              (teams ? x.emailAddress?.address : x.email)?.toLowerCase() ===
              email,
          );
        } catch {}
        update(id, confirmed ? "scheduled" : "check");
        if (confirmed) return res.status(201).json(finalize(id));
        return res.status(502).json({
          error:
            "Invitation status is uncertain. Check " +
            organizerName(provider) +
            " before sending again.",
        });
      }
      try {
        if (teamsId) await teams(teamsEvent(teamsId), "DELETE");
        else if (creatingEvent && google)
          await remove(id, google, zoom, zoomId, false);
        else if (zoomId) await zoom("/meetings/" + zoomId, "DELETE");
      } catch {
        update(id, "cleanup");
        return res.status(502).json({
          error:
            "No invitation was sent. A meeting may still exist. Use Cancel to clear it.",
        });
      }
      release(id);
      if (teams && creatingEvent && !teamsId && !e.providerStatus)
        return res
          .status(502)
          .json({
            error:
              "No invitation was sent. Check Outlook Calendar for an unsaved meeting before retrying.",
          });
      if (creatingZoom && !zoomId && !e.providerStatus)
        return res.status(502).json({
          error:
            "No invitation was sent. Check Zoom for an unsaved meeting before retrying.",
        });
      if (e.http) throw e;
      res.status(502).json({
        error: "No invitation was sent. Check the connection and try again.",
      });
    }
  });
  app.post(path + ":id/cancel", ...studioAccess, limit, async (req, res) => {
    const { id } = req.params;
    const item = one(
      "SELECT * FROM interview_bookings WHERE id=? AND " + scope,
      id,
      ...req.scope,
    );
    check(item, "Interview unavailable.", 404);
    check(
      item.state !== "creating" || Date.now() - item.created > 300000,
      "This booking is still in progress.",
      409,
    );
    if (!demo && item.provider === "teams") {
      if (item.teams_event) {
        const teams = await accounts.access(
          item.owner,
          "teams",
          item.organizer,
        );
        await teams(teamsEvent(item.teams_event), "DELETE");
      }
    } else if (!demo) {
      const google = await accounts.access(
        item.owner,
        "google",
        item.organizer,
      );
      const zoom = item.zoom_id
        ? await accounts.access(item.owner, "zoom", item.zoom_host)
        : null;
      try {
        await remove(id, google, zoom, item.zoom_id, item.state !== "cleanup");
      } catch {
        return res.status(502).json({
          error:
            "Cancellation is incomplete. Check your providers and retry to clear any remaining meeting.",
        });
      }
    }
    release(id);
    if (onCanceled && item.owner) {
      try {
        onCanceled({ booking: item });
      } catch (err) {
        console.error("Post-cancel pipeline sync failed", err.message);
      }
    }
    res.json({ ok: true });
  });
}
