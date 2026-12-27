# Handpick Talent

The recruiter app is a Vite workspace with its own public website, dashboard, job posting form, candidate search, CV review and email tools. It builds into `handpick-talent/dist`.

## Run locally

Follow the [project setup](../README.md#try-it-locally) from the repository root. Run `npm run build` to build both websites, then `npm start` to serve them. Open [Handpick Talent](http://localhost:4080/talent/). For recruiter changes, run `npm run build:talent` from the root or `npm run dev` in this directory to watch and rebuild. Refresh the page after a rebuild.

## Shared services

The server mounts the recruiter build at `/talent/`. Keeping both sites on one origin allows the browser to reuse the existing session. Handpick handles sign-in, recruiter profiles and checkout. Talent uses the same authenticated API for all recruiter actions. Run one backend and one import scheduler for both apps.

The public [Talent home page](http://localhost:4080/talent/) has a dedicated [company sign-in](http://localhost:4080/talent/#signin) and interactive hiring examples. Select **Why this match?** for a skills comparison. In demo mode, **Compare 12 sample profiles** calls the local matcher with fictional data. Select a result to preview an outreach draft. The preview does not send email. The [company dashboard](http://localhost:4080/talent/#company) shows hiring totals and a searchable job report. Select a row’s application count to open its applicants. The resume review shortcut opens the same role. Export includes all filtered jobs and counts across pages.

Visitors can explore fictional jobs and candidates. Preview changes stay in the tab. An active recruiter subscription opens the live workspace. Links to published jobs open on the job seeker site at `/#job?ref=…`. Old `/#company` links forward to Talent and retain their selected tab.

## LinkedIn posts

Publishing a company job automatically saves a private LinkedIn draft with the vacancy, even before the recruiter connects LinkedIn. Each draft follows the same format with the role, company, location, workplace, job type, description, skills, invitation to apply and hashtags. Handpick adds the public job link when you copy, publish or schedule. Imported listings do not trigger drafts.

The draft opens immediately after publication. Select **Save draft** to keep your edits, or **Restore draft** to return to the original format. Reopen a draft from **Job posts** or [LinkedIn posts](http://localhost:4080/talent/#company?tab=linkedin). Review the text and destination, then approve immediate publication or select a date, time and time zone. Handpick supports one published feed post per vacancy. LinkedIn Jobs listings and paid campaigns are separate.

In demo mode the connection, publishing and schedule are simulated in the current browser tab. No LinkedIn credentials are needed. For live publishing, follow the [project setup](../README.md) and these steps.

1. Set `DEMO=false` and use a public HTTPS `BASE_URL` without a trailing slash. In your LinkedIn developer app register the exact callback URL `<TALENT_URL>/api/linkedin/callback`, or `<BASE_URL>/api/linkedin/callback` when Talent has no address of its own. Enable [Sign In with LinkedIn using OpenID Connect](https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/sign-in-with-linkedin-v2) and [Share on LinkedIn](https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/share-on-linkedin).
2. Set `LINKEDIN_CLIENT_ID` and `LINKEDIN_CLIENT_SECRET` on the server. Keep the existing `MAIL_ENCRYPTION_KEY` stable across restarts. On a fresh deployment use 32 random bytes encoded as base64. Changing the key invalidates existing encrypted connections.
3. Job links use `BASE_URL`. Set `PUBLIC_JOBS_URL` only if the job seeker site has another public HTTPS origin. Route `/j/<shareKey>` on that origin to the same backend. Open a sample link while signed out to verify that it leads to the vacancy.
4. For profile publishing leave `LINKEDIN_PAGES_VERSION` empty. To enable company Pages, obtain access to `r_organization_admin` and `w_organization_social` and set this variable to a supported [LinkedIn Posts API](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api) version in `YYYYMM` format. Reconnect after enabling Pages so LinkedIn can request those permissions.
5. Run `npm run build` and restart the backend with `npm start`. In a live recruiter workspace select **Connect LinkedIn** and authorize the account. Verify the selected profile or Page before approving a post.

Keep the server running with persistent SQLite storage. It checks for due posts every 15 seconds even when the browser is closed. A delayed server restart can delay publication. Cancel queued posts in the dashboard before they are sent. Closing a job or disconnecting the account clears pending posts. Existing public posts remain on LinkedIn. Reconnect if authorization expires. If delivery is uncertain, check the LinkedIn feed before taking further action. Handpick avoids automatically resending a post that may already have been published.

## Interview studio

Open [Interview studio](http://localhost:4080/talent/#company?tab=interviews) and select **Create interview**. Use a posted job, a custom brief or **Import FoloUp plan**. Review the candidate introduction and set 0–3 follow-ups on each of 1–8 questions. Create the link, then open the candidate page in a separate browser to test it. Localhost links work on the same machine. Use a public HTTPS origin and production accounts for remote interviews.

This feature adapts [FoloUp](https://github.com/FoloUp/FoloUp/tree/e97eac3) into the Handpick application. See the [MIT notice](../foloup/LICENSE) and [adapted prompt](../foloup/generate-questions.js). Import accepts a JSON array of question objects with `question` and `follow_up_count` or a plan containing `questions`, `name` and `description`. **Export plan** omits candidate data. Local drafting uses role skills and MiniLM to select questions. With a configured server `OPENAI_API_KEY`, a subscribed recruiter can explicitly choose FoloUp's prompt for the job brief.

Handpick uses its existing accounts and SQLite. No separate FoloUp server, Supabase, Clerk or Retell setup is required. Listen with an installed English browser voice and speak using the local speech model described below, or type. The local matcher highlights related text, checks for actions and results and selects follow-ups. These checks measure answer coverage. They do not establish skill, accuracy or candidate suitability.

Interview links are reusable. Anyone with an active link can submit once per email address. Addresses are self-reported. Only the creating recruiter can read submissions. Refresh responses to see new answers. Pausing blocks new answers. Deletion of an interview removes its responses. The server expires the interview and all responses 30 days after creation, or 24 hours in local demo mode. Studio data in the local demo persists separately from ordinary tab-only previews. Use fictional data only.

## Interview scheduling

Open [First interview](http://localhost:4080/talent/#company?tab=interviews&mode=call). Pick a date, start time, duration and time zone. Choose a candidate from Handpick or enter a name and email. Candidate profiles and completed Interview Studio responses also have a **Schedule interview** shortcut. Check the recipient, enter the role and choose Google Meet, Zoom or Microsoft Teams. **Preview email** shows the invitation content. **Schedule & send invite** creates the meeting and asks Google Calendar (Meet and Zoom) or Outlook Calendar (Teams) to email one invitation. The separate mailbox connection is optional.

**Local demo** uses simulated accounts and real local booking records. Use fictional information. The demo creates no provider events and sends no emails. Changes to simulated connections last for the tab session. Bookings expire after 24 hours. Signed-in demo recruiters share one local demo account.

### Production setup

1. Configure the normal production site and active recruiter accounts. In the private server environment set `DEMO=false`, set `BASE_URL` to the HTTPS origin without a trailing slash and set `MAIL_ENCRYPTION_KEY` to 32 random bytes encoded as base64. Retain the existing encryption key if mail is already configured.
2. Enable the Google Calendar API for a web OAuth client. Register `BASE_URL/api/calendar/callback/google`, substituting the real origin. Supply `CALENDAR_CLIENT_ID` and `CALENDAR_CLIENT_SECRET` or use the existing sign-in client. Scheduling requests its own authorization for OpenID, email, `calendar.events.owned` and `calendar.freebusy`. The primary Google calendar organizes Meet and Zoom interviews. Meet requires conferencing access on that account. See [Google Calendar conference creation](https://developers.google.com/workspace/calendar/api/guides/create-events), [availability](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query) and [guest notifications](https://developers.google.com/workspace/calendar/api/v3/reference/events/patch).
3. To enable Zoom, register a user-authorized [Zoom OAuth app](https://developers.zoom.us/docs/integrations/oauth/) with redirect `BASE_URL/api/calendar/callback/zoom`. Grant `user:read:user`, `meeting:write:meeting` and `meeting:delete:meeting`. Set `ZOOM_CLIENT_ID` and `ZOOM_CLIENT_SECRET`. The [Zoom Meetings API](https://developers.zoom.us/docs/api/meetings/) creates a scheduled meeting with a waiting room. Handpick shares only the participant join link.
4. For Teams use a Microsoft 365 work or school account with Teams enabled on its Outlook calendar. Register the web redirect URI `BASE_URL/api/calendar/callback/teams` in Microsoft Entra. Set `TEAMS_CLIENT_ID` and `TEAMS_CLIENT_SECRET` or reuse the Outlook client. Grant delegated `User.Read`, `Calendars.ReadWrite` and `offline_access` for the [authorization code flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow). Handpick checks [Outlook availability](https://learn.microsoft.com/en-us/graph/api/calendar-getschedule?view=graph-rest-1.0) and asks Microsoft Graph to [create a Teams meeting](https://learn.microsoft.com/en-us/graph/outlook-calendar-online-meetings). It adds the candidate only after Microsoft returns a join link. Teams scheduling works independently of Google.
5. Rebuild and restart the server. In **First interview → Connections**, authorize the accounts needed for your platform. The provider sign-in opens in a popup. Use the same Handpick origin for the dashboard and redirects. OAuth handshakes use a ten-minute session-bound state in server memory.

The scheduler checks local overlaps and the organizer’s calendar availability at booking. The calendar highlights Handpick bookings. It does not mirror other events or edits made outside Handpick. The connected calendar adds the candidate as an attendee only after the conference link is available. Calendar handles RSVP replies and requests a 15-minute organizer reminder. The invitation status indicates provider acceptance, which does not guarantee delivery. For an uncertain send, inspect the event on the organizer’s calendar before taking further action.

**Upcoming interviews** lists Handpick bookings. Open the meeting in a separate tab and use **Go to live call** for optional transcription. To cancel, choose **Cancel** and confirm. Keep the original accounts connected until cancellation finishes. A failed cleanup can be retried. Disconnecting or deleting a Handpick account leaves provider-side events intact. Booking records expire 30 days after the scheduled end in production. Expired rows are purged on startup and hourly.

## First interviews

Open [First interview](http://localhost:4080/talent/#company?tab=interviews&mode=call). The example uses a fictional conversation. Select **Review interview** for seven of nine coverage marks and suggested follow-up questions. The [single answer](http://localhost:4080/talent/#company?tab=interviews&mode=answer) view can review one short, anonymized English excerpt. Custom input requires an active recruiter subscription outside local demo mode. Use fictional data in the demo.

1. Run `npm.cmd run setup:speech` in the repository root before starting the server. This downloads the English [Whisper Tiny model](https://huggingface.co/Xenova/whisper-tiny.en/tree/79fb389fc764e7c395bd330e9531d9d32ada7049) into the ignored `models/whisper-en` directory. Repeat on each server. No speech service key is needed.
2. Use localhost or HTTPS in desktop Chrome. Join a one-to-one call in a separate browser tab. Get explicit agreement from everyone for transcription and AI review first. Other participants cannot see Handpick’s indicator. Tell them when you start and stop.
3. Choose **Live call**, confirm permission, select **Connect meeting tab** and share the call tab with **Share tab audio** enabled. Allow microphone access. Keep Handpick open. Wear headphones to reduce cross-talk. This uses the browser’s [tab audio sharing](https://developer.chrome.com/docs/web-platform/screen-sharing-controls) and microphone. No bot joins or connects to a meeting account. For native apps or unavailable tab audio, use **Paste transcript**.
4. The microphone is labeled Interviewer. All shared audio is labeled Candidate. Meeting mute does not mute Handpick. Click **Stop listening** to end both inputs immediately, including if anyone withdraws permission. The session stops after 45 minutes or when you leave the tool.
5. Check the speaker labels, wording and punctuation. Remove names, contact details and sensitive information. Use one turn per line, beginning with `Interviewer:` or `Candidate:`. Review up to 48,000 characters. Split longer calls into shorter excerpts.

The speech endpoint processes short 16 kHz mono PCM segments in memory on the Handpick server. Only audio goes to the transcriber. The app has no recording archive. No third-party transcription or generative service receives these inputs. The transcript stays in the tab until review, when it goes to the same server. Disable request-body logging in surrounding infrastructure.

MiniLM matches interviewer questions to teamwork, ownership and problem solving. For each topic, the tool counts a matching question, a relevant personal action and a possible result. Only candidate turns contribute action and outcome evidence. The English matching rules can miss wording and speech recognition can mishear names, accents and overlapping speakers. A gap is a prompt to ask for clarification. These marks describe interview coverage and must never drive a hiring decision.

## Verification

From the repository root run `npm run build` followed by `npm test`. The browser tests use an isolated database and simulated payments.
