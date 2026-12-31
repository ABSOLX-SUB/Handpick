# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary clients (paying customers):** Employers, hiring managers, and recruitment teams advertising open roles on **Handpick Talent** (`talent.youhandpick.com`), across Sri Lanka, UAE/Gulf, and global remote hiring markets. Their job is to post roles, verify company trust, screen applicants and resumes quickly, headhunt opt-in candidates, run first-round interviews, schedule calls, and deliver timely decisions and feedback without agency or manual screening bottlenecks.
- **Supply-side users (free core product):** Job seekers using **Handpick** (`youhandpick.com`) to browse regional and remote openings, create a digital resume and optional ATS-ready PDF/Word CV, save jobs, set custom job alerts, track live application statuses and scheduled interviews, and opt in to get "handpicked" directly by verified employers.
- **Internal operators:** Platform owners, support staff, and moderators using **Handpick Admin** (`/admin/` on the Talent host) to govern subscription plans across both platforms, verify employers, moderate job abuse reports and company reviews, manage billing overrides, and run backups and data hygiene.

## Product Purpose

Handpick replaces slow, fragmented recruitment with a unified employer-first hiring platform paired with a free candidate marketplace. Employers move from publishing a role to reviewing evidence-backed CV matches, shortlisting, scheduling interviews, and sending structured candidate feedback in one workspace. Job seekers gain transparent status updates, verified employer trust signals, and direct employer invitations while staying in full control of profile visibility and email consent.

## Positioning

- **Employer-first direct hiring:** Anyone advertising a job is a client; Handpick eliminates multi-tool recruitment friction by combining job posting, LinkedIn drafting/scheduling, opt-in headhunting, AI resume comparison, voice/live first-round interviews, calendar scheduling, and application pipeline tracking under one roof.
- **Get "handpicked":** Candidates build one profile and can choose to be discovered directly by subscribed employers instead of only applying cold.
- **Evidence-first, human-in-the-loop AI:** AI extracts verifiable quotes from CVs and highlights interview topic coverage (question, personal action, outcome) with follow-up prompts; hiring decisions stay with people—Handpick never auto-rejects candidates or scores personality, appearance, or tone.

## Operating Context

- **Multi-surface web architecture:** Three Vite/React web builds served by one Node.js/Express + SQLite (FTS5) backend sharing a single sign-in session cookie across `youhandpick.com` (job seekers), `talent.youhandpick.com` (Handpick Talent recruiters), and `/admin/` (RBAC-protected control plane).
- **Connected external workflows:** Google OAuth 2.0/OIDC sign-in; OnePay IPG v3 (LKR/USD) and Stripe billing; OpenAI structured analysis (`ai.js`) and local Whisper speech recognition; Gmail/Outlook delegated outreach; Google Calendar/Meet, Zoom, and Microsoft Teams scheduling; Google Drive CV import; LinkedIn publishing; Resend daily/weekly job alerts and transactional notifications; daily Sri Lanka evening job feed ingestion (SmartRecruiters, Lever, Jobicy, ITPro.lk) with 30-day listing expiry.
- **Primary markets:** Sri Lanka, UAE/Gulf, and global remote roles (with regional filtering across listed international markets).

## Capabilities and Constraints

- **Confirmed core capabilities:**
  - Dual-platform dynamic subscription & pricing management from Admin (Talent Starter/Growth/Business tiers + free trial length; Job Seeker Resume PDF/Word export pricing, free override, and optional Job Seeker Pro).
  - Employer verification workflow (`unverified` → `pending` → `verified` / `rejected`, auto-reset if company name changes) with public Verified Employer badges; candidate job abuse reporting and admin resolution queue.
  - Full candidate-to-recruiter application pipeline (`applied` → `reviewing` → `shortlisted` → `interview` → `offer` → `hired` / `rejected`), shortlist synchronization, scheduled interview linking, recruiter-to-candidate structured feedback (private vs. shared), automated in-app + optional email notifications, saved jobs, and daily/weekly filtered job alert preferences.
  - Resume Studio with 44 layouts, 12 role-specific CV examples, career guides, server-rendered A4 PDF and editable DOCX exports, plus Company Reviews with flag moderation.
- **Hard operational & security constraints:**
  - Strict fail-closed RBAC on `/admin` (hidden behind 404 for non-team users, owner allowlist via `ADMIN_EMAILS`, Support/Moderator role boundaries, scrypt dashboard password, immutable `admin_audit_log`).
  - Strict consent separation: directory discovery (`visible`), AI CV review (`aiConsent`), in-account matches (`offer_choices`), and email job alerts (`job_alerts`) are independent opt-ins with no marketing trackers.
  - Single-host SQLite architecture with automated verified daily backups (`backup.js`); `DEMO=false` disables all simulated sign-ins, payments, sample dashboards, and fake links.
  - Public job listings expire after 30 days (removing listing, share link, cached details, and application records).
- **Explicitly undecided / pending launch items:**
  - Final country-specific legal/privacy operator copy review with counsel (`PRIVACY_OPERATOR`, `PRIVACY_ADDRESS`, `PRIVACY_EMAIL`, `PRIVACY_HOSTING`).
  - External malware scanning for uploaded applicant PDFs beyond file-header and 5 MB size checks (noted in `README.md`).

## Brand Commitments

- **Product names:** **Handpick** (job seeker marketplace & resume studio), **Handpick Talent** (employer & recruiter platform), and **Handpick Admin** (internal control plane).
- **Voice & phrasing:** Direct, plain-spoken, evidence-oriented copy. Candidate-facing tagline centers on getting *"handpicked"* ("Let companies Handpick you"); employer-facing copy emphasizes hiring directly without recruitment friction.
- **Existing assets in repo:** `public/handpick.svg`, `public/mark.svg`, `public/seeker.webp`, `public/interview-invite.svg`, `public/resume-portraits.webp`, and footer credit `"Platform powered by Icorenic Pvt Ltd"` (`web-common.jsx`).

## Evidence on Hand

- **Real functional assets in repo:** Live regional job feeds (SmartRecruiters, Lever, Jobicy, ITPro.lk), 44 real server-rendered resume layouts, 12 fictional ATS-verified CV comparison examples (`resume-examples.js`), interactive fictional demo workspace (`company-sample.js`), and 95 automated unit/integration/browser tests.
- **Absences (must NOT be fabricated):** No verified live customer testimonials, employer client logos, hiring-speed case studies, or production user-count claims exist yet. Future surfaces must never invent testimonials, ratings, customer logos, or unverified metrics.

## Product Principles

1. **Employers buy speed and signal; candidates earn transparency:** Every recruiter feature should cut time to a confident shortlist while automatically keeping candidates informed of status changes, interviews, and shared feedback.
2. **Evidence over opaque scoring:** AI surfaces verifiable quotes, matched/missing skills, and interview topic coverage so humans make the hiring decision.
3. **Consent and privacy by default:** Candidate visibility, AI CV processing, in-account matches, and email alerts are separate explicit opt-ins, with zero third-party marketing trackers.
4. **Trust is visible and enforceable:** Verified Employer badges, job abuse reporting, moderation queues, and audited admin controls protect marketplace integrity on both sides.
5. **One honest system in production:** Zero simulated flows, demo buttons, or fake claims leak into production mode (`DEMO=false`).

## Accessibility & Inclusion

- Target **WCAG 2.1 AA** across all three web surfaces (Handpick, Handpick Talent, and Handpick Admin): minimum 4.5:1 text contrast (3:1 for large text/UI components), full keyboard navigation and visible focus states, semantic landmarks and native `<dialog>` modals, live status regions (`role="status"` / `role="alert"`), reduced-motion respect (`prefers-reduced-motion`), and responsive mobile support down to 320px without horizontal overflow.
