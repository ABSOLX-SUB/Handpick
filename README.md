# Handpick

Handpick connects job seekers with employers through public job listings and a private, opt-in talent directory. It includes an AI-assisted resume editor, 44 distinct layouts with five color options each, server-rendered A4 PDFs and editable Word files.

## Try it locally

[Handpick](http://localhost:4080/) is the job seeker site. [Handpick Talent](http://localhost:4080/talent/) is the recruiter site. They have separate web builds and share the same API, session and database.

For a fresh copy, install Node 24, Python 3.12 and Google Chrome, clone the repository or extract the archive, open PowerShell in the project directory and run the following commands.

```powershell
npm.cmd ci
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd run build
npm.cmd run sync
npm.cmd start
```

After a restart, use `npm.cmd start`. After an edit, use `npm.cmd run dev` to rebuild and start. Stop an existing server on that port first. The default local address is http://localhost:4080. Set CHROME_PATH if your Chrome executable lives elsewhere.

The recruiter project lives in [handpick-talent](handpick-talent/README.md). Run `npm.cmd run build:talent` to rebuild just the recruiter project. The main build includes both apps.

### Explore both sides

1. Choose **Sign up** and **Job seeker demo**. On first sign-in, choose **Job seeker** and complete your profile. Upload a sample PDF and turn on discovery if you want to test invitations. Only use fictional data in the shared demo accounts.
2. Open a separate private window and choose **Sign up**. Select **Recruiter demo**, choose **Handpick Talent**, fill in your hiring profile and select **Save profile**. Pricing becomes available after completing a profile. Choose **Start free trial**. No card details are requested. From the company dashboard, choose **Post a job** to publish a role or use **Find talent** to search for the candidate by skill. Send an invitation.
3. In the first window, refresh and open the account via the initial at the top right to see the invitation. Apply to a job to share your current profile and PDF with that employer independently of directory visibility. Invitations stay on Handpick. Replies open your mail app.
4. Open **Resume builder**, choose a template, select a major and complete the questions. In **Review**, try different fonts and spacing. Choose PDF or Word as the first file and simulate checkout. Open **Your resumes** in the account and download the other format.

Demo mode runs on loopback and allows simulated purchases only. Public job listings open on real employer websites. Handpick never submits them automatically. Only use sample data with demo accounts. It stores changes in data/demo.sqlite. Tests use a separate in-memory database. Run `npm.cmd test` after building, with Chrome installed and port 4179 free. These tests cover simulated journeys and access checks, not external services or load at scale.

## Resume builder and career guide

[Browse templates](http://localhost:4080/#builder) to compare 44 layouts. Choose a major or enter another field. Handpick suggests job titles and skills, then asks about your projects and achievements in that field. Add as many work, project and education entries as you need within the displayed character limits. The draft stays in this browser tab as you move between steps or change templates. Use **Load example** to try fictional data.

For **IT**, type a job title, technology or abbreviation such as React or SRE in **Profile**. Choose **Browse all 186 roles** to filter by one of 18 specialties. You can also type a custom title and continue. Changing roles updates the suggested skills and questions while keeping the information you entered. The role list and prompts live in `it-roles.js`, with the search and selection controls in `it-role-picker.jsx`.

Use **Review** to choose a template, color, font, text size and line spacing. Previews show a Handpick watermark. The PDF keeps the template layout. Word uses editable headings, paragraphs and lists in a single column, with your chosen color and text settings. Page breaks may vary between formats and fonts.

Writing and previewing are free. The payment panel shows the one-time price before asking for any missing account details. A completed profile is required for payment. One $2 USD payment covers both formats for the purchased version. Pick which file downloads first, then use **Your resumes** in the account for free repeat downloads of either format. Keep the original account when switching devices. Local checkout simulates payment. See **Enable services** for production configuration.

The [career guide](http://localhost:4080/#builder?guide=examples) compares weak and strong versions of 12 fictional CVs. Each detailed example includes three dated entries, grouped skills, a project, education and training. The internship example draws on coursework and volunteering. Select **ATS Classic**, Cambridge, Pacific or Windsor. Click either page to enlarge it. **Plain text** opens a readable text version of the example and is the initial view on small phones.

ATS Classic is the default for these comparisons. It uses selectable text, a single column, standard headings and inline dates, without a portrait or tables. The tests export all 12 strong examples as A4 PDFs and verify the extracted sections and job details in order. Different hiring systems may interpret the same document differently. See the [Greenhouse parsing guide](https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse).

**Try the strong example** copies the sample text and selected layout into the editor. It asks before replacing a saved draft. Replace the fictional information with your own.

The gallery features four new designs. Horizon has a circular photo and a work timeline. Sterling pairs a large title with a separate skills column. Northwell uses an arched portrait and a tinted sidebar. Clarity uses a single column with shaded headings.

Every layout supports an optional photo and a clickable LinkedIn link. ATS Classic stays text-only unless you add a photo. Pacific uses a text header and shaded skill groups. The generated sample portraits are for previews only. Choose a JPG, PNG or WebP up to 5 MB in Profile or Review. Zoom and position it, then confirm the crop. Only the resized JPEG is included in the purchased draft. Enter a LinkedIn username or a profile URL. Both PDF and DOCX include the link. Photos are excluded from AI writing. These layouts also support portfolio links, projects, certifications and languages. Separate job entries with a blank line. Enter each skills group on its own line, for example **Tools | Excel, Power BI**.

The additional guides let candidates compare [remote and worldwide roles](http://localhost:4080/#builder?guide=remote), choose [an overseas destination](http://localhost:4080/#builder?guide=overseas) or search for [executive titles](http://localhost:4080/#builder?guide=executive). Results depend on available listings. Destination searches do not imply sponsorship.

The job search and internship guides link to Handpick’s [open roles](http://localhost:4080/#jobs) and [internships](http://localhost:4080/#jobs?type=Internship). The CV writing, employer and skills guides link to further reading.

## Regional job feeds

The server reads public listings from [SmartRecruiters](https://developers.smartrecruiters.com/docs/posting-api), [Lever](https://github.com/lever/postings-api), [Jobicy](https://jobicy.com/jobs-rss-feed) and [ITPro.lk](https://itpro.lk/developer/). Coverage depends on connected boards and includes local, hybrid and remote roles around the world.
- The first successful import with jobs hides the starter sample jobs. The importer stores public listing metadata and a link to the original posting, never applicant data. Job details show employer-provided descriptions, requirements and additional information when available. SmartRecruiters details are fetched when opened and cached for six hours. Lever details come from the latest feed. Applications open on the employer site or the original Jobicy posting. Jobs posted directly to Handpick keep the in-app application process.
- The importer updates listings by employer and posting ID. A successful snapshot closes absent listings for that feed. An incomplete request preserves the last successful data. During automatic sync, entries without confirmation for 72 hours are hidden. Saved links to closed jobs remain marked closed.
- Search for [IT jobs](http://localhost:4080/#jobs?q=IT) or [IT jobs in Sri Lanka](http://localhost:4080/#jobs?q=IT&region=lk). Handpick uses job titles, technical categories and the IT role list. It also supports searches such as `IT support jobs in Colombo`. Employer industry alone does not qualify a role. Unusual titles can be missed.
- **Join with us** takes job seekers through sign-in to a free profile. Start with your name, contact email, target role, location and skills. Preview your digital resume during editing or open it later through **My profiles**. Adding a photo, LinkedIn profile, PDF CV up to 5 MB, career preferences, work history and education is optional. An attached PDF stays separate from the digital resume.
- Saving a profile opens a private **Jobs for you** search, unless you have an application or another pending action to finish. Use **Find jobs for me** to search again. The search uses title and skill matches, then location, job type and workplace preferences to order up to 24 results, excluding applications, expired postings and your own jobs. Visibility, ongoing matches and email alerts are independent opt-ins.
- See [About us](http://localhost:4080/#about) and [How it works](http://localhost:4080/#how-it-works) for a candidate introduction and FAQs. [Jobs by location](http://localhost:4080/#locations) lists countries and territories with active jobs. Counts include roles listed in multiple markets.
- The homepage shows the latest job from each of up to 30 different employers in the selected country. Full previews scroll in five alternating rows. Hover or focus to pause, swipe to explore, or enable reduced motion for manual scrolling. The search bar supports keyword, location, job type and workplace.
- Automatic selection uses the profile location first, then estimates the country from the browser time zone. The selector remembers an override on that device. If the country is unknown, the preview shows only explicitly worldwide remote roles.
- Guests can open regional and shared jobs. Until a candidate profile exists, Handpick sends up to 75% of each job description and fades its last lines. **Connect with us** returns a reader to the full job after profile creation or sign-in. Only candidates with profiles receive the external application link. A private profile works. Publishers can read their own posts.
- **View more jobs** takes new candidates through profile creation and back to the selected jobs. Full search, pagination and company vacancy lists require sign-in. The full job board shows 12 roles per page.
- Choose **Canada** or **USA** from the homepage or **Find jobs**. Combine these with **Remote only** or select **Work from anywhere** for listings explicitly marked worldwide. Check residency, work authorization and time zone requirements in the full posting. A single listing open to both Canada and the US appears under both country filters and only once in combined results. Select **Gulf countries** for all six countries or choose one from the menu. Job availability can change between refreshes. Check source permissions and branding requirements before public redistribution.
- Each account can hold both a job seeker profile and a hiring profile. The directory lists only candidates who opted in. A completed hiring profile and a subscription are required for recruiter access.

### Evening job refresh

The importer reads 19 SmartRecruiters boards and 3 Lever boards. Each board has separate snapshots for ten primary countries, other remote roles and other international jobs. It also reads the Jobicy remote feed and up to 400 recent ITPro.lk listings for Sri Lanka. A complete run records 266 snapshots, including empty results. It skips jobs 30 days old or older. Public feed coverage varies.
- Each day the server checks for due work from **6 pm to 8 pm Sri Lanka time** (`Asia/Colombo`). A running server checks once per minute. Completed feeds are skipped for the rest of the evening. Failed or unfinished feeds retry at roughly 15 minute intervals. A deadline stops scheduled requests at 8 pm. After a missed window the next automatic attempt is the following evening.
- On a new Windows installation, open PowerShell in the project folder and run `.\install-job-sync.ps1` once. The Windows task **Handpick - Sri Lanka evening job refresh** calls the same script at 6 pm and every 15 minutes through 7.45 pm. It runs while the installing user is signed in, even when the website is stopped. Keep the computer awake and online for an evening refresh. For unattended hosting use an always-on server with persistent storage.
- To check the task, run `Get-ScheduledTaskInfo -TaskName 'Handpick - Sri Lanka evening job refresh'`. To test the time guard, use `npm.cmd run sync:scheduled`. To fetch immediately, including during initial setup, use `npm.cmd run sync`. To retry incomplete feeds from the latest manual run use `npm.cmd run sync -- --retry`. Set `IMPORT_JOBS=false` in the project's .env and restart to disable automatic fetching. Expiry cleanup still runs.
- The site and the task must share the same project directory and .env. SQLite stores listings in `jobs`, descriptions in `job_details`, successful feed timestamps in `feeds`, and run history in `import_runs`. Use `SELECT mode, datetime(started/1000,'unixepoch') AS started_utc, status, succeeded, failed, listings FROM import_runs ORDER BY id DESC LIMIT 10` to inspect runs. The history covers up to 90 days as new runs start. A database lock prevents overlapping imports and can recover after three minutes without a heartbeat.
- Demo mode uses `data/demo.sqlite`. With `DEMO=false` the site uses `data/handpick.sqlite`. The source archive intentionally excludes user records and live databases.

### Job expiry, applications and private matches

- The server checks for expired jobs on startup and once per minute while running. Scheduled and manual command launches also perform cleanup. The deadline is 30 times 24 hours after original publication, including days before import. Repeated imports cannot extend it. A new posting needs a new public posting ID.
- Expiry deletes the listing, its search entry, share link, cached details, saved-job links, application records and linked mail log entries. A public source identifier remains in `expired_sources` to prevent reimport. Applicant accounts, their own resumes, invitations, independent shortlists and match preferences remain. Earlier closure stops applications while the listing remains marked closed until expiry.
- In **Submit application**, the job match checkbox starts unchecked. Submitting without it is allowed. Checking it saves the application and the choice in one transaction. The account can also enable or disable matches independently. **Apply on employer site** opens the provider's link without submitting a Handpick application. The listing offers a separate opt-in.
- **Account → Your latest job matches** shows up to six open roles using the current profile title and skills, prioritizing the candidate's country. Reopening Account loads fresh results. The match setting never enables discovery or sends email. The `offer_choices` table stores consent changes, account ID, time, source and notice version. Deleting the account removes that history.
- Before a public launch, provide `PRIVACY_OPERATOR`, `PRIVACY_ADDRESS`, `PRIVACY_EMAIL` and `PRIVACY_HOSTING` in .env. Verify the [privacy policy](http://localhost:4080/#privacy) and [cookie notice](http://localhost:4080/#cookies) against actual processors, backups, transfers and applicable law with local counsel. Update `noticeVersion` in job-offers.js when the notice changes.

## Candidate profiles and job alerts

Add a picture and LinkedIn profile in **Edit profile**. These fields follow the same access rules as a candidate’s uploaded resume. Recruiters need a subscription and either a discoverable profile or an application to their job. The fields are separate from resume drafts. Select **Use saved photo** or **Use saved LinkedIn profile** to copy a field into a draft. Changing a profile leaves paid copies unchanged.

**Continue to download** opens the $2 checkout summary. Sign in and complete a private profile if needed. Checkout returns to the same draft. In demo mode, **Simulate payment** creates a local order without charging a card. In production, payment details are entered on Stripe. Check the Stripe setup section before switching out of demo mode.

Enable **Email me matching jobs** when editing a candidate profile, or **Turn on emails** in Account. **Preview email matches** shows upcoming options without sending an email. Email consent is separate from discovery and in-account matches.

1. Set `BASE_URL` to your public HTTPS origin and set `DEMO=false` in the production environment. Keep demo and production accounts separate.
2. Set `RESEND_API_KEY` and `JOB_ALERT_FROM` to a sending key and a verified sender such as `Handpick <jobs@yourdomain.com>`. The server uses the [Resend email API](https://resend.com/docs/api-reference/emails/send-email) with a [daily idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys). Store credentials outside Git.
3. Restart the server and keep it running after the evening job refresh. Starting at 8 pm Sri Lanka time, the server checks every five minutes through midnight. It processes batches of 500 profiles, with one delivery attempt per subscribed user per day. The import task alone does not send emails. Demo mode and missing provider configuration disable outbound alerts.
4. Each digest includes up to five active, recent matches from the last seven days. Own jobs, prior applications, previously sent listings and expired jobs are excluded. A day with no new results produces no email. On a failed request the listings remain eligible the next evening. The `alert_days` table records delivery status. A provider acceptance does not guarantee inbox delivery.
5. Subscribers can disable alerts from their account, via the confirmation link in an email, or via the one-click unsubscribe header. A later opt-in generates a new token.

## Handpick Talent pricing

New recruiters get one free trial with no card details. TRIAL_DAYS sets its length to 7 or 14 days (default 14). It works without a payment gateway, ends by itself and never starts a subscription. Changing TRIAL_DAYS affects new trials only. When a trial ends, recruiter tools and interview links stop working, and the account data stays. The `trials` table remembers used trials by account ID, including after account deletion. A person with several Google accounts can still start several trials.

Until STRIPE_SECRET_KEY is set, the pricing page shows **Paid plans open soon** after a trial, and resume downloads are free: signed-in users with a profile get PDF and Word at no cost, up to 20 new versions a day. Connecting Stripe or OnePay and restarting turns the $2 price on. Versions saved during the free period stay available. To extend a trial by hand, stop the app, back up the database, then set the same new end time in `users.until` and `trials.until` (milliseconds since 1970).

Recruiters choose one of three monthly plans, the same in every country:

| Plan | Default price | Active jobs |
| --- | --- | --- |
| Starter | USD 100 | 3 |
| Growth | USD 250 | 10 |
| Business | USD 500 | Unlimited |

Every plan includes all recruiter tools. Admins change prices and job limits under **Pricing** in the admin dashboard, and each change is recorded in the audit log. A change applies to new purchases only: customers keep the job limit they paid for until their plan ends. The server checks the price again at checkout, so a stale page must be refreshed.

Free trials, and access an admin grants to someone who never bought a plan, have no job limit. Jobs already posted stay open when a smaller plan starts, but the recruiter must close some before posting more. With OnePay, a customer can move to a bigger plan at any time, and the time left is converted by price. With Stripe, they can choose another plan after the current one ends.

## Share a job

After publishing, open [Job posts](http://localhost:4080/talent/#company?tab=jobs). Choose **Copy link** beside a job or select its title to open the sharing panel. **Share by email** starts an editable message in the device's mail app. Connected recruiter drafts also include the published role link. The recipient can open the link without signing in. Candidates sign in to apply. Closing the role marks its page closed and blocks new applications.

Each company posting has a unique random key stored in the jobs table for the lifetime of the listing. Existing direct postings receive one on startup. Preview links are separate, read-only examples. Custom previews include the sample job text in the URL, so use fictional data only. Localhost links work on the same computer. For external recipients, deploy Handpick at an HTTPS origin, configure BASE_URL, then copy the job link from that site.

## Enable services

Copy .env.example to .env and keep it private. Restart the server after configuration. Do not put secret keys in the frontend or commit them.

- **BASE_URL** should match the exact public origin with no trailing slash. Use HTTPS outside local development. Set DEMO=false to disable everything simulated: sample sign-ins, payments, the sample dashboard, sample job links, example interviews and writing without AI. Then start with a separate empty data/handpick.sqlite database.
- **Google** requires a web OAuth client. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Register the exact return URL formed by appending /api/callback to BASE_URL. For local testing use http://localhost:4080/api/callback. [OAuth setup](https://developers.google.com/identity/protocols/oauth2/web-server)
- **Stripe** requires STRIPE_SECRET_KEY with DEMO=false. Start with test credentials. Configure the billing portal for subscription management and cancellation. Send checkout.session.completed, checkout.session.async_payment_succeeded, customer.subscription.updated and customer.subscription.deleted events to /stripe-events and set STRIPE_WEBHOOK_SECRET. The server sets prices in USD, verifies payment and grants access. New recruiter plans use the monthly rate for the saved company location. Each $2 purchase covers both PDF and Word for one version. [Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment)
- **OpenAI** requires OPENAI_API_KEY. OPENAI_MODEL defaults to gpt-6-luna and must support structured output and the reasoning setting. All requests go through ai.js. CV review also uses the key: always in local demo mode, and in production only with AI_CV_REVIEW=true. See **Hosted CV evidence** below. With a key, AI writing requires sign-in. Drafting sends job title, skills and experience (or project notes when experience is blank) to the service even in demo mode and may incur costs. Without it, the button explicitly produces a local sample. [Responses API](https://platform.openai.com/docs/api-reference/responses/create)

## Deploy with Docker

compose.yml runs one app container and Caddy, which obtains HTTPS certificates. Use a Linux server with at least 4 GB of memory, Docker, ports 80 and 443 open, and a domain pointing to it.

1. Copy .env.example to .env. Set DOMAIN, the Google sign-in credentials and the four PRIVACY_ values. Add Stripe, OpenAI, mail and calendar credentials as needed. Register `https://DOMAIN/api/callback` with Google.
2. In Stripe, send checkout.session.completed, checkout.session.async_payment_succeeded, customer.subscription.updated and customer.subscription.deleted to `https://DOMAIN/stripe-events`.
3. Run `docker compose up -d --build`, then check `docker compose ps` and `docker compose logs app`. With DEMO=false the server refuses to start with unsafe settings and prints the reason. /healthz reports whether the database responds.
4. Back up daily, for example from cron: `docker compose exec -T app npm run backup`. It saves a checked copy in data/backups and keeps the latest 14. Copy those files to another machine and encrypt them, since they contain CVs. To restore, stop the app, replace data/handpick.sqlite with a backup, delete handpick.sqlite-wal and handpick.sqlite-shm, and start again.
5. To update, back up, pull the new code and run step 3 again. The server finishes active requests before stopping.

If the server already runs nginx for other sites, follow the notes in compose.nginx.yml. The app then listens only on 127.0.0.1:4180, Caddy never starts, and ops/nginx-handpick.conf is the nginx site.

To give each site its own address, set DOMAIN=youhandpick.com (job seekers) and TALENT_DOMAIN=talent.youhandpick.com (recruiters). TALENT_DOMAIN must be a subdomain of DOMAIN, because one sign-in cookie covers both. Both sites still run in one container with one database. Google sign-in then returns to `https://TALENT_DOMAIN/api/callback`, and so do the Gmail, calendar and Drive connections. Payment events go to DOMAIN. Without TALENT_DOMAIN, Handpick Talent stays at /talent/.

Run a single app container. SQLite, rate limits, imports and AI allowances live in that process. The GitHub workflow in .github/workflows/ci.yml builds and tests every pull request.

## Admin dashboard security

- `/admin` and `/api/admin` answer "not found" to everyone except a signed-in team member. With separate addresses, they exist only on the Talent one. Opening the dashboard takes two steps: sign in to Handpick with Google, open **Admin console** from the account page, then enter the dashboard password.
- Owners are the Google accounts in `ADMIN_EMAILS`. They can do everything, and can only be changed on the server. Owners add other people under **Team**: *Support* can view, suspend, sign out and hide user accounts, and *Moderator* can manage jobs, reviews and reported content. Everything else is for owners only. The server checks the role on every request, so removing someone works immediately.
- To create or reset the password, continue with Google. That works for 15 minutes and opens nothing else. Every team member should turn on 2-Step Verification, because whoever controls the Google account can reset the password.
- Passwords have at least 15 characters and are stored as salted scrypt hashes. Setting a new one ends every open dashboard session of that admin.
- Ten wrong passwords for one account block more tries for 15 minutes.
- A dashboard session ends after 1 hour idle or 12 hours in total. Changing access, deleting, exporting, downloading backups and changing settings need the password from the last hour.
- Sign-ins, wrong passwords, password changes and team changes are in the audit log.

## Before public launch

The frontend uses React and Vite. Express serves the static build and API. SQLite with FTS5 provides indexed keyword and prefix searches with pagination. Jobs, candidate data, uploaded PDFs up to 5 MB and orders live in the local database. The current setup targets a single host and has not been tested with a large production candidate pool.

- Use a persistent volume, encrypted backups and a tested restore procedure. Serve the application behind HTTPS. Restrict access to the server, database and credentials.
- Verify Google login, Stripe test transactions and webhook delivery, AI quality, PDF pagination and deletion against a staging environment. Set provider budgets and tune limits for your proxy and expected traffic.
- Add recruiter verification, abuse reporting and file scanning before accepting real applicant documents. Current PDF checks cover basic file markers and size. Subscribed recruiters can see contact information and PDFs of opted-in profiles.
- Tailor the draft privacy and cookie pages to your operator, contact information, retention policy and launch regions. The current app uses session and sign-in cookies and tab storage with no marketing trackers.
- Load-test candidate search, file delivery and concurrent writes using representative synthetic data. For multiple servers, migrate records and search indexes to shared infrastructure, store documents in restricted object storage and queue PDF rendering.

## Source map

- main.jsx and style.css contain the responsive frontend, policies and workflows.
- server.js contains database setup, authentication, access checks, payments and AI requests.
- resume.js, resume-designs.js and reference-resume.js define the template catalog, resume price and shared A4 rendering.
- resume-flow.jsx and resume-flow.css implement the major-specific questions and customization. resume-word.js generates DOCX files on the server. The download endpoint checks the order owner and payment before either file is created. Existing PDF orders support Word downloads too.
- resume-studio.jsx and resume-studio.css provide the gallery and template controls. career-guide.jsx and resume-examples.js contain the career guides and role-specific samples.
- public contains original generated photography and the Handpick mark.
- import-jobs.js, remote-jobs.js, job-schedule.js, install-job-sync.ps1, job-details.js and regions.js define job synchronization and regional coverage.
- seed.js contains fictional local examples. marketplace.test.js exercises the local app in Chrome.




## Job cards and motion

Imported jobs use a local employer mark matched by the feed identifier. The same badge appears in the details view. See EMPLOYERS.md for asset sources and employers.json for the mappings. Job postings without a mapped logo, including direct postings, use a matching role icon or a briefcase. A failed image also falls back to an icon.

Cards animate once when they enter the viewport. The floating arrow tracks page progress and returns to the top. These interactions respect the device's reduced motion setting.


## Handpick Talent dashboard

For live one-to-one interview transcription, run `npm.cmd run setup:speech` once before starting the server. This installs the pinned English speech model locally. The [first interview guide](handpick-talent/README.md#first-interviews) covers tab sharing, transcript review, privacy and the nine checks. Written review works without the speech model.

[Handpick Talent](http://localhost:4080/talent/) introduces the hiring tools. Choose **Sign in** for the company sign-in flow, **Start hiring** to set up your recruiter profile, or **Explore demo** to try the [company dashboard](http://localhost:4080/talent/#company). Visitors can try the Serendib Studio preview with fictional jobs and people. Preview changes stay in the current tab and can be reset. An active recruiter account manages its own posts, applicants, shortlist and invitations. A candidate who disables discovery disappears from the directory and remains visible to an employer they applied to through that application.

In **Overview** or **Job posts**, search by title, location, work mode or skill. Filter by status and sort by column heading or use the sort menu on small screens. Select an application count to see that job’s applicants, or select the sparkles icon to review resumes for that role. **Export** saves all matching rows as a CSV, including jobs on other pages. It contains job details and aggregate counts only. The per-job shortlist count includes applicants for that role who are also on the company shortlist.

### Python CV agent

Open [AI resume review](http://localhost:4080/talent/#company?tab=ai) and choose a company job. Edit the required and preferred skill tags with Enter or commas. Set minimum experience in years, work mode, job location, radius and a monthly salary cap with its currency. Choose a candidate source and press **Compare resumes**. These edits apply only to the current comparison. **Reset to job** restores the original posting. The sample Product Designer job works without signing in on the local demo. Try **Company database** and **Load sample CVs** to compare six fictional records. Demo mode uses a temporary SQLite database and a simulated Google Drive folder. **Upload CVs** runs the real parser, even in the local demo. Use fictional documents for testing.

The Node API in cv-agent.js checks recruiter access, job ownership and the selected pool. It starts cv_agent.py as a short-lived process with JSON over standard input and output. The worker reads text and uses the bundled MiniLM model for related skills. No hosted AI key is required for the basic review. With one, see **Hosted CV evidence**. cv-review.jsx displays the evidence, source label and PDF page where available.

- Enter up to 30 recognized English skills separated by commas. The reviewer uses a vocabulary and aliases in matching.js. Terms it cannot score need manual review. Use short skill names, since the parser may recognize only part of a sentence. It cannot verify proficiency, seniority, dates, negation or truthfulness.
- Direct matches on required skills come first. Confirmed job preferences, preferred skills and related skill suggestions break ties in that order. The AI best fit badge requires a direct match for each recognized required skill and evidence for every active job preference. Unrecognized required entries and unreadable documents prevent a badge. Equally ranked leaders may share one. Review all original CVs before acting. No automatic rejections or messages are triggered.
- For Handpick applicants or opt-in profiles, the review checks profile skills, experience text and attached PDF text. Structured profile data takes priority. For missing fields and company imports, the reader looks for explicit English statements of experience, city, expected monthly pay, role and notice period. Check the evidence before acting. The reader does not calculate tenure from dates, convert currencies or assume current pay is expected pay. Missing or conflicting values need verification.
- For example, use separate lines such as "Experience: 6 years", "Location: Colombo, Sri Lanka", "Expected monthly salary: LKR 275000" and "Notice period: 30 days" in a test CV. See the result card for the role, skill gaps, other recognized skills and evidence. Experience is self-reported and may cover several roles.
- For hybrid and on-site jobs, enter a city and country. Leave the radius blank for a city match, or clear both fields to ignore location. A remote comparison skips distance. Distances use approximate city centers. Unsupported locations and different currencies may leave a preference unconfirmed. External records do not create accounts or enter the directory.
- Each upload accepts 1–25 PDF, DOCX or UTF-8 TXT files of up to 5 MB each. PDF reading covers up to 40 pages. Extraction is limited to 60,000 characters per CV. There is no OCR. Check scans, unusual layouts, encrypted files and partial results manually.
- Temporary imports are tied to a session. **Clear** deletes the server copy. Another import replaces the current one. Leaving the tab attempts cleanup. Otherwise access expires after 30 minutes and the server sweeps expired entries once per minute. Restarting clears the in-memory workspace. Source documents stay with their original owner. Only process documents you are authorized to review.

### Hosted CV evidence

With an OpenAI key, cv-reader.js improves both **AI resume review** and **Find best fit**. It works after the local comparison.

1. Handpick extracts the text locally and removes emails, links, phone and ID numbers and the account name. Names written inside an uploaded CV may remain.
2. The model labels each job skill as used, listed, related or missing, with an exact quote, and lists job dates. Any skill name works, including ones outside matching.js, and the CV can be in another language.
3. Code discards quotes that are not in the CV, estimates years from the job dates without double counting overlaps, and ranks the results. The model never scores or ranks people. A stated number of years takes priority over the estimate.
4. The first 100 CVs in local order are read per comparison, with a limit of 2,000 reads per recruiter per day in each server process. The rest, and any failed read, keep the local result and show **Basic match**.

Replies are not stored and prompts are never logged. Scanned CVs still need manual review. In production this stays off until AI_CV_REVIEW=true. Account holders are read only after they tick **Let AI read my resume for job matches** in Edit profile. Everyone else keeps a keyword comparison marked Basic match. Recruiters are responsible for permission to process CVs they import. Take legal advice on overseas transfers before enabling it.

### Connect Google Drive

1. Configure live sign-in and a subscribed recruiter with DEMO=false. Set BASE_URL to the HTTPS origin without a trailing slash. Enable the Drive API in your Google project, configure OAuth consent and a web application with the exact callback `BASE_URL/api/cv/drive-return`. Replace BASE_URL with the actual origin.
2. Set DRIVE_CLIENT_ID and DRIVE_CLIENT_SECRET in the server secret store. They otherwise fall back to the Google sign-in credentials. Restart Handpick. Choose **Google Drive**, paste the folder URL or ID and authorize via the popup.
3. The [Drive read-only scope](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) gives broad read access across the connected account. Prefer a dedicated recruiting account that can access only authorized CVs. Complete any required Google verification before public distribution. Handpick queries only direct children of the selected folder, exports Google Docs as plain text, and reads supported PDF, DOCX and TXT files. See [Drive downloads and exports](https://developers.google.com/workspace/drive/api/guides/manage-downloads). The app requests online access and does not persist a Drive token.
4. Each import is a snapshot of up to 25 recent supported files with a 25 MB batch limit. Use smaller folders for more records. A new import requires authorization. There is no continuous sync. The mail integration is separate.

### Connect an existing company database

Use **Company database** in an active recruiter account with DEMO=false to find the recruiter ID before configuring a source. For each company, provide a dedicated read-only database account or a restricted SQLite export. Expose only CVs authorized for that employer. The view needs a stable unique ID, a display name and extracted text. Adapt the following SQL to your schema.

```sql
CREATE VIEW handpick_cvs AS
SELECT id AS candidate_id, full_name AS display_name, cv_text AS resume_text
FROM authorized_recruiting_records
WHERE allow_cv_review = TRUE;
```

1. For PostgreSQL, grant the connection account SELECT only on the approved view and allow access to its schema. Configure the DSN in a private environment variable such as ACME_CV_DSN. Use the certificate hostname and provide a trusted root certificate. The worker requests verify-full TLS, a read-only transaction and a statement timeout. For SQLite, grant the service account read access to the dedicated database file. The adapter opens the file in read-only mode.
2. Copy cv-sources.example.json outside all web-accessible folders, set CV_SOURCES_FILE to that absolute path and map each authorized recruiter ID to one source. Use the DSN environment variable name for PostgreSQL or an absolute path for SQLite. Never place passwords in the JSON, the browser or the source archive. Remove example entries.
3. Restart Handpick and choose **Company database** and **Import CVs**. The query reads the first 100 rows ordered by candidate_id and checks for a 101st row to indicate more data. Use a narrower approved view to review the remainder. The browser cannot supply SQL or choose a server address.

### Production backend recommendation

Keep Express for accounts, billing and recruiter permissions. The bundled local Python process is suitable for testing. Before opening the system to untrusted documents, isolate parsing in low-privilege workers with memory and CPU limits, scan uploads and restrict network access. For large company datasets, move application data to PostgreSQL with organization-level access controls. Queue batch imports and run persistent Python workers that load MiniLM once. A private FastAPI service can provide job status if deployed separately. Avoid copying whole CVs into the queue. Use short-lived document references, access logs without CV contents and defined retention limits. Evaluate results against recruiter-reviewed samples in each supported language before expanding coverage. The present implementation runs up to three Python processes concurrently per Node instance and keeps imports in local memory. Multi-server deployment needs shared expiring state or session affinity.

### Quick comparisons on Applicants and Find talent

Search directly in **Discover talent**, **Find talent**, **Applicants** or **Shortlist**. For example, enter `Figma 4+ years` or select an experience minimum. Search checks the role, skills, location, name and work summary. An explicit minimum excludes unreported experience. Compared profiles can also be searched by matching skills found in PDF text.

Choose a job in [Applicants](http://localhost:4080/talent/#company?tab=applicants) or [Find talent](http://localhost:4080/talent/#company?tab=talent). Use **Find best fit** to compare the whole eligible pool. Your search then narrows those results. In the local preview, a sample comparison runs when you select a role under Applicants. Use the sliders button to change the minimum years, monthly pay ceiling and radius for a comparison. Candidates can add relevant work history, years in their field and expected monthly pay under Edit profile. Employers set default criteria when posting.

The quick comparison on these two tabs uses the existing Node matcher. It reads profile skills, work summaries and up to 40 pages of PDF text. It identifies recognized English skill terms from matching.js. The local [MiniLM model](https://huggingface.co/Xenova/all-MiniLM-L6-v2) compares recognized terms for semantic similarity. Direct skill counts come first, then the number of confirmed preferences, then AI-suggested related skills. The best-fit badge requires at least half of recognized job skills to match directly. Exact ties share the badge. Unknown values cannot confirm a preference. Higher experience above the threshold or asking for less than the budget earns no extra credit. The checks compare monthly amounts only within the same currency. Only recognized skill terms reach the local model. Separate rules compare the optional experience, salary and city criteria. Names do not contribute to ordering. Related skills need confirmation. The process caches recognized terms by PDF digest in memory for up to 4,096 files. Without hosted CV evidence it never uploads resumes to an external AI service for matching. The separate resume writing feature has its own setup.

This is a skill search aid. It cannot verify proficiency, dates or statements in a resume. Check the original PDF for unrecognized skills, scanned pages, parsing errors and negated statements. Manually review candidates before taking action. No one is automatically contacted or rejected. Test processing times with realistic applicant volumes before rollout. Running a large directory search reads each available PDF on the server.

Keep models/minilm intact. The quantized ONNX model and tokenizer are bundled from revision 751bff37182d3f1213fa05d7196b954e230abad9. See models/minilm/LICENSE and README.md.

### Location estimates

City distances are approximate straight lines, measured locally without GPS or a third-party lookup. Enter a city and country, for example `Negombo, Sri Lanka`. Unrecognized cities show as unknown. Remote roles skip distance. A city estimate says nothing about actual travel time or willingness to relocate.

The bundled cities.json adapts the [GeoNames cities5000 dataset](https://download.geonames.org/export/dump/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit goes to [GeoNames](https://www.geonames.org/). We filtered the data to Sri Lanka, India and six Gulf countries, normalized ASCII place names, discarded duplicate keys and rounded coordinates to three decimals.

### Company reviews

Choose [Companies](http://localhost:4080/#companies) or an employer name on a job card. Profiles group imported and recruiter-posted jobs by company name. Employers with the same name may be grouped together. Where available, the About section quotes the company description from a linked job listing. Location and workplace counts refer to active listings.

Signed-in users can publish, edit and remove one review per listed company. Overall stars, employment status, role, title, pros, cons and recommendation are required. Category scores and management advice are optional. Reviewers confirm their employment themselves. A recruiter cannot review the company on their current recruiter profile. Names and emails are omitted from public reviews, but written details can identify a person. Handpick stores the account association internally.

Reports from signed-in readers are recorded in the review_flags table by review ID. They require manual follow-up. There is no moderation console or automatic takedown. Assign a moderator and establish a review and appeals process before public launch. Demo accounts are shared. Only use fictional reviews in local testing.



## Recruiter email

Open [Applicants](http://localhost:4080/talent/#company?tab=applicants) and select **Email candidate**. Choose Gmail or Outlook. A draft uses the candidate's name, the selected role, the employer, and a matched skill if available. Choose **Job interest** or **Ask a question**. Both drafts can be edited. A connected mailbox also shows a ready-to-send draft directly on the top match. Only a click on the send button submits an email. No automatic background sends occur. Replies go to the recruiter’s connected mailbox.

The public preview and accounts using DEMO=true only simulate connection and sending. The preview uses example addresses. **Invitations** includes a separate email activity history. A provider acceptance records submission, with delivery still subject to the mail system. If the status is uncertain, check the connected mailbox's Sent folder first.

### Configure real sending

1. Complete production setup above, including DEMO=false, an HTTPS BASE_URL without a trailing slash, real sign-in and a recruiter subscription. Add the following server variables in your deployment secret store. No production credentials are included.
2. Set MAIL_ENCRYPTION_KEY to a stable, private base64-encoded 32-byte random key. Generate it once with `node -p "require('node:crypto').randomBytes(32).toString('base64')"`. Keep the key separate from the database. A change requires reconnecting mailboxes.
3. For Gmail enable the Gmail API, configure the OAuth consent screen and register a web client with the redirect path `/api/mail/callback/gmail` on BASE_URL. Set GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET or add the new callback to the existing Google web client. Permissions include openid, email and gmail.send. Review [Google OAuth setup](https://developers.google.com/identity/protocols/oauth2/web-server) and [Gmail sending](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send). Configure test users or provider verification as applicable.
4. For Outlook register a Microsoft Entra web app for the intended work, school and personal Microsoft accounts. Use the redirect path `/api/mail/callback/outlook` on BASE_URL. Set OUTLOOK_CLIENT_ID and OUTLOOK_CLIENT_SECRET. Grant delegated User.Read, Mail.Send and offline_access. See [Microsoft authorization code flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow) and [Graph sendMail](https://learn.microsoft.com/en-us/graph/api/user-sendmail).
5. Restart the server and select **Connect email**. Enable the provider sign-in popup. The server keeps a single connected mailbox per recruiter. Use the mailbox button to disconnect it. To revoke consent at the provider, remove the app from your Google or Microsoft account. Test a live connection with your own authorized test address before rollout.

Both provider integrations use authorization code flow with PKCE and session-bound state. The pending authorization is in memory for ten minutes. Use sticky sessions or shared state if deploying across servers. Encrypted refresh tokens stay on the server. Sending requires an active job that belongs to the recruiter and a candidate who applied to that job or enabled discovery. Each send rechecks the recipient. The dashboard allows one interest email and one question per candidate and role. The server blocks duplicate identical submissions and caps submissions at 75 per recruiter per day. The server records a digest and activity metadata without keeping message bodies in the mail log. Automated integration tests use mock provider responses and never contact real recipients.
