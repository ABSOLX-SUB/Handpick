import React from "react";
import { Plus, ShieldCheck } from "lucide-react";

function Part({ title, children, expanded = false }) {
  return (
    <details open={expanded}>
      <summary>
        {title}
        <Plus size={19} aria-hidden="true" />
      </summary>
      {children}
    </details>
  );
}

export function Policy({ info, cookies = false }) {
  const { operator, address, email, hosting, version } = info.privacy || {};
  return (
    <section className="narrow policy">
      <div className="notice-label">
        <ShieldCheck size={17} /> Handpick privacy center
      </div>
      <h2>{cookies ? "Cookies & storage" : "Privacy policy"}</h2>
      {version && (
        <small>
          Last updated{" "}
          {new Date(version + "T00:00:00Z").toLocaleDateString("en-GB", {
            timeZone: "UTC",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </small>
      )}
      {cookies ? (
        <>
          <p>
            Handpick uses essential cookies for sign-in and access control. It
            also saves your choices in this browser. We use no advertising or
            analytics cookies.
          </p>
          <Part title="Sign-in and security" expanded>
            <p>
              <strong>hp</strong> keeps you signed in to Handpick and Handpick
              Talent for up to 30 days. Signing out clears it and ends that
              session. Expired sign-in records are removed on subsequent
              sign-ins.
            </p>
            <p>
              <strong>oauth</strong> checks your return from Google during
              sign-in. It lasts up to ten minutes and clears on a valid return.
            </p>
            <p>
              <strong>cvtab</strong> links a signed-out local preview to its
              temporary CV review session. It is a browser session cookie.
              Closing a tab may leave it in place, especially when your browser
              restores sessions.
            </p>
            <p>
              In local demo mode, <strong>hpStudio</strong> keeps preview
              interview results and bookings separate between browsers when
              signed out. It expires after one day of inactivity. This tab also
              remembers which demo scheduling connections you enabled. Only use
              fictional information in the demo.
            </p>
          </Part>
          <Part title="Preferences and drafts">
            <p>
              Your chosen job country stays in local storage under{" "}
              <strong>handpick-country</strong> until you change it or clear
              site data. Automatic mode uses your profile location or device
              time zone. It does not request GPS access.
            </p>
            <p>
              Tab storage holds resume drafts, demo dashboard and email
              previews, and your next step after signing in or checking out.
              Clear a draft in the builder or log out to clear this tab’s
              storage. Your browser may restore tabs after a restart.
            </p>
            <p>
              Job match preferences belong to your account. Clearing browser
              data won’t switch them off. Use <a href="#account">Account</a> to
              turn them off.
            </p>
          </Part>
          <Part title="Your browser controls">
            <p>
              Use the site settings in your browser to inspect, block or clear
              storage. Blocking essential cookies may stop sign-in and CV
              previews. External sites, including employers, Google, Microsoft
              and Stripe, control their own cookies when you visit them.
            </p>
          </Part>
          <p>
            <a href="#privacy">Read the privacy policy</a>
          </p>
        </>
      ) : (
        <>
          <p>
            You can search jobs without an account. Applying through Handpick
            shares your current details with the hiring company. Job matches and
            recruiter discovery are separate choices, both off by default.
          </p>
          <div className="notice-actions">
            <a href="#account">
              Manage my data
            </a>
            <a href="#cookies">
              Cookies & storage
            </a>
          </div>
          {info.demo && (
            <p className="demo-privacy">
              This local demo uses shared sample accounts. Anyone with access to
              the demo can sign in to them. Use fictional details and documents
              only.
            </p>
          )}
          <Part title="Applications and new job matches" expanded>
            <p>
              <strong>When you apply here,</strong> we link your account to that
              job. The employer with recruiter access can view your current
              profile, email, optional picture and LinkedIn link, skills,
              location, experience, pay expectations, digital resume (including
              education, projects, languages and work preferences) and uploaded CV,
              including later changes. You can apply with a private profile. To withdraw,
              open Applications in your account.
            </p>
            <p>
              <strong>When you save your profile or choose “Find jobs for me”,</strong>
              {" "}we use your target role, skills, location, job types and work
              arrangements for a private search. This does not turn on discovery,
              ongoing matches or emails.
            </p>
            <p>
              <strong>For ongoing job matches,</strong> check the optional box when
              applying or turn on matches in your account. We record the choice,
              time, where you made it and the notice version. We use your
              current role, skills and location to find open jobs, prioritizing
              your country. The results appear only in your account. No extra
              resume copy is made and no marketing email is sent.
            </p>
            <p>
              Leaving the box unchecked won’t affect your application. Turn off
              matches anytime in <a href="#account">Account</a> to stop that
              use. Withdrawing an application leaves this preference unchanged.
              Turning off matches leaves existing applications and discovery
              settings unchanged.
            </p>
            <p>
              <strong>Job alert emails are optional.</strong> Turn them on in
              your candidate profile or account. The daily email contains up to
              five recent jobs matched to your job title, skills and location.
              We skip days without new matches. This choice is independent of
              in-account matches and recruiter visibility. You can unsubscribe
              in any alert email or in your account.
            </p>
            <p>
              For delivery, Resend receives your account email address, the
              selected job details and links, and a link to unsubscribe. We
              store your current preference, when it changed, the notice version
              and an unsubscribe token while active. We track sent job IDs until
              the jobs expire and clear delivery records older than 30 days
              during scheduled runs. Deleting your account removes these
              records.
            </p>
            <p>
              <strong>External applications</strong> go to an employer or
              listing service such as Jobicy under its privacy terms. Opening
              that link sends no Handpick profile or CV. The destination can
              receive connection and browser information. Contact the employer
              directly to withdraw there.
            </p>
          </Part>
          <Part title="Who handles your data and your requests">
            <p>
              {operator ? (
                <>
                  The operator responsible for this Handpick service is{" "}
                  <strong>{operator}</strong>.
                </>
              ) : (
                "The operator of this installation has not yet provided its legal name."
              )}{" "}
              {address && <>Postal address — {address}.</>}
            </p>
            <p>
              {email ? (
                <>
                  For privacy questions and requests, email{" "}
                  <a href={"mailto:" + email}>{email}</a>.
                </>
              ) : (
                "For privacy requests, contact the operator who gave you access to this installation. A public privacy contact has not yet been configured."
              )}{" "}
              Include the account email and describe what you need. Never send
              passwords or payment details. We may need to confirm your
              identity.
            </p>
            <p>
              Depending on the law that applies, you can request access, a copy,
              correction, deletion or restriction, object to processing,
              withdraw consent, or ask for human review. Withdrawal applies
              going forward. You can ask us to reconsider a response or contact
              your local regulator, including the{" "}
              <a
                href="https://www.dpa.gov.lk/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Data Protection Authority of Sri Lanka
              </a>
              .
            </p>
            <p>
              Employers control their own recruitment records and decisions.
              Contact the employer about data it holds separately or supplied
              from its own files.
            </p>
          </Part>
          <Part title="Information we collect and why">
            <p>
              We use Google sign-in to verify your identity and keep your
              account name, email and an identifier derived from your Google
              account. Required profile fields let us identify you, complete
              applications and run hiring tools. Without them you can still
              browse jobs. Resume uploads, salary expectations and experience
              details are optional.
            </p>
            <p>
              You can add or remove your profile picture and LinkedIn link in
              your candidate profile. We crop the picture on your device before
              saving it. Recruiters with access to your profile can see these
              details. We don’t use the picture or LinkedIn field for matching.
              Opening the link takes you to LinkedIn.
            </p>
            <p>
              We use the details you submit to provide requested services,
              including saves, posts, messages, downloads and billing. Company
              profiles include your name, company, position and location. The
              saved company location determines your subscription price.
            </p>
            <p>
              We rely on your choices for optional job matching and profile
              discovery. We use connection data such as IP addresses, session
              identifiers, search inputs and request times to answer requests,
              limit abuse and maintain security. We use relevant records to meet
              applicable legal obligations. Where permitted, our interests
              include operating a reliable marketplace, preventing abuse and
              handling reports.
            </p>
            <p>
              Browse rankings may use your profile country, an explicit
              preference or your device time zone. We do not ask for precise GPS
              location. Public employer feeds, ITPro.lk and Jobicy supply job details and
              application links. Refreshes target job postings only.
            </p>
          </Part>
          <Part title="Recruiter access, AI and CV imports">
            <p>
              Enabling discovery in <a href="#profile">Edit profile</a> lets
              subscribing recruiters search your profile, view contact
              information, download your resume and invite you. Turn it off or
              remove your PDF at any time. Employers with another current
              application from you may still have access. Previously downloaded
              copies may remain with recipients.
            </p>
            <p>
              Authorized recruiters can compare profiles and CV text with job
              requirements using local software and a local AI model.{" "}
              {info.aiReview
                ? "If you allow AI reading in Edit profile, we also send your profile and CV text, with the job’s skill list, to OpenAI to find supporting evidence. Without it, recruiters still see a keyword comparison. You can switch it off anytime. Recruiters can also use this on CVs they import. We remove email addresses, links, phone and ID numbers and your account name first. Names and other details written inside a CV may remain. OpenAI may keep requests for up to 30 days to monitor abuse and does not use them to train its models by default. "
                : "CV text is not sent to an external AI service for these comparisons. "}
              Results may highlight related skills, stated experience, expected
              pay and estimated city-to-city distance. Text extraction and
              rankings can be wrong. Recruiters should check the original
              documents. Handpick does not automatically reject, hire or contact
              people based on a score.
            </p>
            <p>
              Companies may supply authorized CVs through uploads, a connected
              database or a selected Google Drive folder. Google Drive requests
              read access across the account. Handpick reads supported documents
              in the chosen folder for one import and does not save the access
              token afterward. Extracted text and supporting passages are
              available to the importing recruiter for up to 30 minutes in
              server memory. Recruiters can clear them sooner. They are never
              added to the public directory.
            </p>
          </Part>
          <Part title="Interview scheduling">
            <p>
              A recruiter can connect Google Calendar to check a proposed time
              on their primary calendar, create a meeting and email you a
              calendar invitation. Google receives your name, email, role,
              meeting time, link and invitation note. For a Zoom interview we
              also send Zoom the company, role, start time and duration to
              create the meeting. For a Teams interview, Microsoft checks the
              organizer’s Outlook Calendar and receives the invitation details
              to create the Teams meeting and invite the candidate. Scheduling
              never starts transcription.
            </p>
            <p>
              Handpick keeps the booking details and meeting identifiers until
              cancellation or the hourly cleanup after 30 days from the end of
              the interview. Demo bookings expire after 24 hours. Recruiters can
              cancel upcoming bookings in Handpick. Contact the organizer to
              change an invitation.
            </p>
            <p>
              We store the connected account email and an encrypted access
              credential. Disconnecting removes the credential. Deleting a
              recruiter account removes its Handpick records. Meetings,
              invitations and replies may remain with Google, Zoom, Microsoft or
              the people invited. Cancel upcoming meetings before disconnecting.
            </p>
          </Part>
          <Part title="Self-guided voice and text interviews">
            <p>
              Companies create a question plan and can share an interview link.
              Anyone with an active link can see the introduction and answer
              questions. Only the recruiting account can access submitted
              responses. Companies can optionally use OpenAI to draft questions
              from a role title, objective and skills. The interview uses local
              models to process your answers.
            </p>
            <p>
              You can type or allow microphone access. We process short audio
              segments on our server to produce editable text without saving
              recordings. Continuing sends your current answer for follow-up
              suggestions. Leaving before submission discards the draft.
            </p>
            <p>
              When you submit, Handpick saves your name, email, answers,
              follow-ups, evidence checks, submission date and review status for
              the hiring company. It can delete responses early. Handpick
              removes the link and its responses 30 days after link creation, or
              after 24 hours in the demo. Pausing a link stops new submissions.
              Contact the employer to correct or remove a submitted response or
              ask about copies it retained.
            </p>
          </Part>
          <Part title="Live calls and single-answer review">
            <p>
              Recruiters should explain the review to the candidate, get
              permission and remove names, contact details and sensitive
              information before submitting a written interview excerpt or
              transcript. Handpick processes the text on its server with a local
              model and language rules to highlight relevant text and suggest a
              follow-up question. We do not send it to a third-party AI service,
              use it for training or save the answer or feedback to an account
              or database.
            </p>
            <p>
              For live transcription, the recruiter must get everyone’s
              agreement before sharing a meeting tab with audio and enabling the
              microphone. Handpick processes short audio segments in server
              memory using a local speech model. It does not save recordings or
              send audio to an external transcription service. The browser
              requires screen sharing to supply tab audio. Handpick does not
              process or transmit video. Muting the meeting does not mute
              Handpick. Stop listening in Handpick to end both audio inputs. A
              participant who wants to stop should tell the recruiter.
            </p>
            <p>
              The recruiter can correct the transcript before review. The
              transcript and feedback clear when the recruiter clears them or
              leaves the tool. The mark covers questions, actions and results in
              the conversation. We do not assess appearance, tone of voice,
              personality or honesty. Transcription and feedback can miss
              context. The hiring team should check it against the full
              conversation and make its own decisions. Contact the employer
              about interview records they keep separately.
            </p>
          </Part>
          <Part title="Public posts, company reviews and contact">
            <p>
              Anyone with a link can view a published job. Do not put private
              contact or candidate details in public posts or sample links.
              Reviews show your job role, employment status, ratings and
              comments publicly. Even without your name, your story may identify
              you. Your account is linked internally for editing, deletion and
              handling reports.
            </p>
            <p>
              When you connect LinkedIn, we store an encrypted access token,
              its expiry, and the names and IDs of the accounts you can publish
              from. Publishing a vacancy creates a private LinkedIn draft from
              public job details. Saved drafts expire with the job. When you publish
              or schedule a post, we send the approved text and job link to
              LinkedIn for public display at the selected time. We keep the
              post, schedule and delivery status until the job is deleted.
              Disconnecting removes the connection and cancels queued posts.
              Posts already sent remain on LinkedIn until you remove them there.
            </p>
            <p>
              In-app invitations share the sender’s name, company if available,
              email and message with the recipient. Recruiters can connect Gmail
              or Outlook to send individual emails. The provider receives the
              recipient, subject and message. We keep an encrypted connection
              token, mailbox address and send history with a message digest,
              recipient account, job, type, time and submission status.
              Disconnecting removes the stored connection. You can revoke access
              with the provider. Mail already sent may remain in mailboxes.
            </p>
          </Part>
          <Part title="Resume builder, payments and service providers">
            <p>
              Drafts stay in this browser tab until you request writing
              assistance, download or check out. If AI writing is connected,
              requesting it sends your target role, skills and work notes (or
              project notes if you have no work entries) to OpenAI. Omit
              sensitive information and check the result. Local sample writing
              uses no external AI service.
            </p>
            <p>
              When you download or check out, we save the resume draft,
              including any photo and LinkedIn link you added to it, to generate
              your PDF and Word files and support repeat downloads. Changes to
              your candidate profile do not update a saved resume. Stripe
              handles live payments and receives purchase details, account
              references and your billing contact. Handpick retains transaction
              and subscription references, status and access dates. It does not
              store card numbers.
            </p>
            <p>
              {hosting
                ? "Handpick hosting locations include " + hosting + "."
                : info.demo
                  ? "This demo stores account and job records in a local SQLite database."
                  : "Contact the operator for the hosting locations for this installation."}{" "}
              Employers and providers such as Google, Microsoft, Stripe and
              OpenAI may process information in other countries with different
              protections. Ask the operator which transfers and safeguards apply
              to your account. Provider terms govern their separate services.
            </p>
          </Part>
          <Part title="What expires and what you can delete">
            <p>
              <strong>Jobs expire 30 days after first publication.</strong>{" "}
              Cleanup removes the job, its link, cached description, bookmarks,
              associated applications and linked send history. An employer may
              close a job sooner. When the service is offline, cleanup resumes
              at startup. We keep the public source identifier to prevent
              expired ads from returning. Import run statistics are cleared
              after 90 days during subsequent imports.
            </p>
            <p>
              You can remove bookmarks, withdraw applications, edit your
              profile, replace or delete your resume, and edit or delete
              reviews. Withdrawal removes the application link. It does not
              remove other applications, email copies, independent invitations
              or separate recruiter records.
            </p>
            <p>
              The account retains profile details, job match choices,
              invitations, shortlists, remaining reviews, billing references and
              paid or free resume downloads until removed or the account is
              deleted. Unpaid drafts older than seven days are cleared on
              subsequent checkouts. External recipients, payment providers and
              backups may have separate retention periods.
            </p>
            <p>
              End any active paid subscription first. Use{" "}
              <a href="#account">Delete account</a> to remove the account and
              linked records from the active database, including access to paid
              resume files. Clear site data on shared devices as well.
            </p>
            <p>
              If you used the recruiter trial or a paid plan, we keep a coded
              account ID and the trial end date after deletion, so that each
              account gets one trial. This record has no name, email or company.
            </p>
          </Part>
          <Part title="Security, younger users and changes">
            <p>
              Handpick checks account and recruiter permissions, limits requests
              and restricts access to uploaded documents. No system can
              guarantee complete security. Keep your sign-in secure, sign out on
              shared devices and report suspected misuse to the operator.
            </p>
            <p>
              This hiring service is intended for people eligible to work. Avoid
              sharing government IDs, bank details, health information or data
              about other people without permission. If a child’s information
              was submitted in error, contact the operator for removal.
            </p>
            <p>
              We will update the date on this page when the notice changes. We
              will seek a new choice where required before using your details
              for a new optional purpose.
            </p>
          </Part>
        </>
      )}
    </section>
  );
}
