// Both versions use the same fictional history. Only the wording and level of detail change.
export const resumeExamples = [
  {
    role: "Software Engineer",
    name: "James Carter",
    city: "London",
    focus:
      "Show which part of the product you built, how you tested it and what changed for users.",
    weak: {
      summary:
        "Hardworking developer looking for a challenging position in a growing company.",
      skills: "Coding, problem-solving, teamwork",
      note: "A hiring manager can’t tell which feature James owned or how he measured performance.",
    },
    strong: {
      summary:
        "Software engineer with five years of experience building e-commerce applications in TypeScript, React and Node.js. Owns checkout and order tracking services for a retailer processing 80,000 orders a month. Specialises in database performance, automated testing and production reliability.",
      skills: [
        "Development | TypeScript, JavaScript, SQL, React, Node.js, Express",
        "Data & infrastructure | PostgreSQL, Redis, Docker, AWS ECS, CloudWatch",
        "Testing & delivery | Jest, Playwright, REST APIs, GitHub Actions, continuous integration",
      ],
      note: "James names the query he changed, gives before-and-after timings and describes the load test. His later bullets show how that work helped customers and the support team.",
    },
    experience: [
      {
        heading: "Software Engineer · Kite Labs · Jan 2024 – Present",
        weak: "Worked on the website, fixed bugs and helped the team improve performance.",
        bullets: [
          "Rewrote the PostgreSQL order search query and added a composite index. Cut average response time from 1.8 seconds to 600 ms in repeat load tests with 200 concurrent users.",
          "Built a React checkout step that saves delivery details between visits. In a four-week A/B test with 12,400 sessions, checkout completion rose from 71% to 76%.",
          "Added idempotency keys to the Node.js payments API so retries could reuse a confirmed transaction. Duplicate payment reports fell from 18 to two per month.",
          "Set up CloudWatch alerts for failed orders and wrote a recovery guide with the support team. Reduced median incident resolution time from 46 to 25 minutes over two quarters.",
        ],
      },
      {
        heading:
          "Junior Software Engineer · Northbank Retail · Jul 2021 – Dec 2023",
        weak: "Helped with testing and made changes to various pages on the site.",
        bullets: [
          "Built a REST endpoint that combined dispatch events from three carriers. Support agents could track split shipments without opening separate carrier portals.",
          "Automated 32 checkout and refund scenarios in Playwright and ran them in GitHub Actions. Reduced manual release checks from three hours to 45 minutes.",
          "Worked with a designer to replace a mouse-only address picker with a keyboard-accessible search field and verified the change with screen reader users.",
        ],
      },
      {
        heading:
          "Software Development Intern · Willow Systems · Jun 2020 – Sep 2020",
        weak: "Worked on a dashboard and learned development tools.",
        bullets: [
          "Created a React dashboard for 12 support agents to filter open orders by age, region and fulfilment status.",
          "Reproduced two support issues and added Jest tests for empty results and expired sessions.",
        ],
      },
    ],
    project: [
      "ParcelWatch · Independent project · 2025",
      "Developed a TypeScript service that polls carrier APIs and queues delivery updates in Redis. Used Docker Compose to run the API, worker and database locally.",
      "Replayed 10,000 events to verify that late updates could not reverse a delivered status.",
    ],
    education: "BSc (Hons) Computer Science · Brookfield University · 2021",
    training:
      "AWS Certified Developer – Associate · Amazon Web Services · 2025",
  },
  {
    role: "Data Analyst",
    name: "Emily Parker",
    city: "Manchester",
    focus:
      "Connect the question you investigated to the decision someone made with your analysis.",
    weak: {
      summary:
        "Detail-oriented individual with a passion for numbers and technology.",
      skills: "Reporting, Microsoft Office, analytics",
      note: "The reader knows Emily made reports, but who needed them and why?",
    },
    strong: {
      summary:
        "Data analyst with four years in multi-site retail. Builds SQL datasets and Power BI reports for buying, stock control and finance teams. Turns questions about stock shortages into weekly transfer decisions across 12 stores.",
      skills: [
        "Analysis | SQL, Python, pandas, cohort analysis, demand forecasting, descriptive statistics",
        "Reporting | Power BI, DAX, Excel, Power Query, pivot tables, data visualisation",
        "Data quality | PostgreSQL, data modelling, reconciliation, source validation, Git",
      ],
      note: "Emily links SQL and Power BI to a decision store managers made. The pilot size, measurement period and checks against finance records make the result easier to assess.",
    },
    experience: [
      {
        heading: "Data Analyst · Hill Stores · Apr 2024 – Present",
        weak: "Prepared reports, updated spreadsheets and analyzed different kinds of data.",
        bullets: [
          "Joined sales, deliveries and stock snapshots in SQL for 12 stores and 8,600 products. Built a Power BI report to flag fast-selling lines with less than seven days of stock.",
          "Tested the report with four store managers, then added transfer suggestions based on surplus stock nearby. Stockouts in the pilot group fell by 16% over 12 weeks.",
          "Replaced a weekly spreadsheet merge with a scheduled Power Query refresh, cutting preparation time from four hours to 25 minutes every Monday.",
          "Found that online returns were counted twice in store margin reports. Corrected the join, backfilled six months of data and added a daily check against the finance ledger.",
        ],
      },
      {
        heading: "Reporting Assistant · Hill Stores · Jul 2022 – Mar 2024",
        weak: "Prepared weekly figures and assisted the buying team.",
        bullets: [
          "Prepared weekly sales and margin packs for three category buyers. Separated price changes from changes in units sold so buyers could assess each promotion.",
          "Built a calendar table in Power BI to compare holiday trading periods on the same weekdays across years.",
          "Documented 22 performance measures with the finance lead and ran two workshops for managers on how to interpret them.",
        ],
      },
      {
        heading: "Data Assistant · Harbour Foods · Jun 2021 – Sep 2021",
        weak: "Maintained data files and helped with daily tasks.",
        bullets: [
          "Checked morning sales imports against till totals and escalated missing files before the daily trading call.",
          "Created an Excel log of recurring file errors that helped the supplier correct a date format mismatch.",
        ],
      },
    ],
    project: [
      "Demand forecasting study · Independent project · 2025",
      "Compared a rolling average with a seasonal forecast in Python using two years of weekly sales data.",
      "Held back eight weeks for evaluation. The seasonal model reduced mean absolute error from 14 to nine units per product.",
    ],
    education: "BSc (Hons) Statistics · Westbridge University · 2022",
    training:
      "Microsoft Certified Power BI Data Analyst Associate · Microsoft · 2026",
  },
  {
    role: "Product Designer",
    name: "Olivia Bennett",
    city: "London",
    focus:
      "Describe the user problem, a design decision and what you learned by testing it.",
    weak: {
      summary:
        "Creative designer who loves building beautiful experiences for everyone.",
      skills: "Design, communication, creative thinking",
      note: "A list of screens leaves out the user’s problem and Olivia’s reasoning.",
    },
    strong: {
      summary:
        "Product designer with four years of experience designing mobile booking and payment flows. Combines customer interviews, prototyping and usability testing to improve self-service tools for travellers. Works with engineers to ship accessible interfaces across web and mobile.",
      skills: [
        "Design | Figma, FigJam, wireframing, interactive prototyping, responsive interfaces, design systems",
        "Research | User interviews, usability testing, journey mapping, survey design, session analysis",
        "Delivery | Accessibility reviews, keyboard testing, Storybook, design specifications, Jira",
      ],
      note: "Olivia separates a five-person prototype test from results after launch. Her case study gives an interviewer a concrete design decision to explore.",
    },
    experience: [
      {
        heading: "Product Designer · Palm Studio · Feb 2024 – Present",
        weak: "Designed app screens and worked closely with the product team.",
        bullets: [
          "Observed five customers struggle to change a booking date. Prototyped a calendar with a visible edit action in Figma. Four of five new participants changed dates without help.",
          "Worked with an analyst to measure the released flow across 9,200 bookings. The share of date changes completed without a support call rose from 54% to 72% in eight weeks.",
          "Designed a price breakdown that shows the fare difference before travellers confirm a change. Tested the wording with six customers and revised two confusing fee labels.",
          "Partnered with four engineers to document focus order and loading states for 18 reusable controls in Storybook. Reviewed each component before release.",
        ],
      },
      {
        heading:
          "Junior Product Designer · Staybridge Travel · Jul 2022 – Jan 2024",
        weak: "Created mock-ups for a travel website and attended design reviews.",
        bullets: [
          "Interviewed 14 hotel guests about late arrivals and mapped their journey from confirmation email to check-in.",
          "Designed a mobile arrival form with saved guest details and inline validation. Completion rose from 68% to 81% during a six-week pilot at three properties.",
          "Presented research clips and design options at fortnightly product reviews to help the team prioritise fixes.",
        ],
      },
      {
        heading: "Design Intern · Field Office · Jun 2021 – Aug 2021",
        weak: "Assisted designers with components and other tasks.",
        bullets: [
          "Audited 26 registration screens for inconsistent inputs and error messages across two products.",
          "Created a shared Figma library of form fields and documented when to use each validation state.",
        ],
      },
    ],
    project: [
      "Accessible rail booking · Portfolio case study · 2025",
      "Tested a ticket search with keyboard and screen reader users. Identified a focus trap in the station menu and a missing price announcement.",
      "Published an annotated prototype with the original findings, design revisions and results from a second test.",
    ],
    education: "BA (Hons) Interaction Design · Riverside College of Art · 2022",
    training: "Accessible Digital Products · Riverside College of Art · 2024",
  },
  {
    role: "Digital Marketing Executive",
    name: "Grace Miller",
    city: "Bristol",
    focus:
      "Name the channel, the audience and a result tied to the campaign’s goal.",
    weak: {
      summary:
        "Enthusiastic marketer who stays up to date with social media trends.",
      skills: "Social media, creativity, marketing",
      note: "The word “successful” leaves the campaign goal and outcome open to interpretation.",
    },
    strong: {
      summary:
        "Digital marketing executive with two years of experience recruiting students for part-time courses. Plans paid search, social and email campaigns from the first advert to enrolment. Uses Google Analytics 4 and HubSpot to compare cost per registration across channels.",
      skills: [
        "Acquisition | Google Ads, Meta Ads Manager, keyword research, paid search, landing pages",
        "Email & content | HubSpot, Mailchimp, copywriting, segmentation, A/B testing, Canva",
        "Measurement | Google Analytics 4 (GA4), Looker Studio, UTM tracking, Excel, conversion analysis",
      ],
      note: "Grace separates clicks, registrations and enrolments. A recruiter can see how she used the results to decide where to spend the next month’s budget.",
    },
    experience: [
      {
        heading:
          "Digital Marketing Executive · Coast Academy · Sep 2025 – Present",
        weak: "Managed social pages and helped create successful campaigns.",
        bullets: [
          "Managed a monthly advertising budget of £8,000 for six evening courses. Shifted spend from broad search terms to course-specific campaigns, reducing cost per enquiry from £32 to £23 in one term.",
          "Built a three-email sequence in HubSpot for prospective students who requested a course guide. Tracked 146 open day registrations and 29 enrolments from the first intake.",
          "Worked with tutors to film eight short demonstrations for Instagram. Tagged each link and used GA4 to identify which videos led to course applications.",
          "Connected advertising spend to enrolment records in Looker Studio. The admissions team used the weekly report to pause adverts for full classes.",
        ],
      },
      {
        heading: "Marketing Assistant · Coast Academy · Jul 2024 – Aug 2025",
        weak: "Assisted with newsletters and marketing reports.",
        bullets: [
          "Tested two open day subject lines across 2,000 email recipients. The more specific version earned a 5% click rate against 3% for the original. Tracked 38 registrations from both groups.",
          "Rewrote ten course pages to answer the fee and scheduling questions most often raised in admissions calls.",
          "Introduced shared campaign tags for email and social links so colleagues could compare traffic sources in GA4.",
        ],
      },
      {
        heading:
          "Communications Volunteer · Eastside Arts · Sep 2023 – Jun 2024",
        weak: "Helped promote workshops online.",
        bullets: [
          "Produced a weekly workshop newsletter for 650 subscribers and updated booking links before each send.",
          "Interviewed six instructors and turned their demonstrations into a series of beginner guides.",
        ],
      },
    ],
    project: [
      "Course finder landing page · Campaign test · 2026",
      "Compared an enquiry form with a shorter version that asked for preferred study times. Kept the same traffic sources for both versions.",
      "Measured completed enquiries and checked lead quality with admissions before recommending the shorter form.",
    ],
    education: "Diploma in Digital Marketing · Ashton College · 2024",
    training: "Google Analytics Certification · Google Skillshop · 2026",
  },
  {
    role: "Accountant",
    name: "Daniel Brooks",
    city: "Leeds",
    focus:
      "Give the volume of work and explain how you checked accuracy or met a deadline.",
    weak: {
      summary:
        "Reliable professional with excellent attention to detail and a strong work ethic.",
      skills: "Accounting, organization, computers",
      note: "The duties give no indication of workload or how Daniel spotted errors.",
    },
    strong: {
      summary:
        "Accountant with four years in wholesale distribution, covering month-end close, supplier payments and management reporting. Prepares reconciliations and variance reports for three branches. Builds practical Excel checks that catch payment errors before approval.",
      skills: [
        "Accounting | General ledger, accounts payable, bank reconciliation, accruals, prepayments, journals",
        "Reporting | Management accounts, cash flow forecasting, variance analysis, audit schedules",
        "Systems | QuickBooks Online, Sage 50, Excel, XLOOKUP, pivot tables, Power Query",
      ],
      note: "Daniel gives the size and frequency of each task. The invoice check shows how he found errors, what they were worth and when his team caught them.",
    },
    experience: [
      {
        heading: "Accountant · Grove Supply · Jan 2025 – Present",
        weak: "Responsible for invoices, bank statements and other financial tasks.",
        bullets: [
          "Prepare monthly management accounts for three branches with combined annual revenue of £9.4 million. Explain material movements in freight, overtime and inventory costs to branch managers.",
          "Rebuilt the close calendar with named owners and earlier invoice cut-offs. Reduced month-end reporting from eight to five working days for six consecutive months.",
          "Reconcile four bank accounts and 18 balance sheet accounts each month. Investigated and cleared £14,600 of historic supplier credits with the purchasing team.",
          "Built a rolling 13-week cash flow forecast from customer due dates, supplier terms and payroll commitments. Review deviations weekly with the finance manager.",
        ],
      },
      {
        heading: "Accounts Assistant · Grove Supply · Jul 2022 – Dec 2024",
        weak: "Checked invoices and spreadsheets as required.",
        bullets: [
          "Matched 250 supplier invoices a month to purchase orders and delivery receipts in QuickBooks. Held price differences for buyer approval before payment.",
          "Built an Excel check for duplicate invoice numbers and amounts that flagged 17 repeated invoices worth £8,200 in its first quarter.",
          "Prepared year-end supplier schedules and traced a sample of 60 transactions to signed orders for the audit team.",
        ],
      },
      {
        heading: "Finance Intern · Mill Office · Jun 2021 – Sep 2021",
        weak: "Performed general finance administration.",
        bullets: [
          "Checked receipts against monthly card statements for 24 staff and followed up on missing documentation.",
          "Categorised expense claims by cost centre and recorded corrections in the monthly review log.",
        ],
      },
    ],
    project: [
      "Supplier reconciliation workbook · Internal project · 2025",
      "Used Power Query to compare supplier statements with the purchase ledger and separate missing credits from timing differences.",
      "Tested three months of records and trained two colleagues to use the exception report during close.",
    ],
    education:
      "BSc (Hons) Accounting and Finance · Northgate University · 2022",
    training:
      "Management Accounting and Financial Controls · Northgate University · 2024",
  },
  {
    role: "Customer Support Specialist",
    name: "Sophie Collins",
    city: "Glasgow",
    focus:
      "Explain a customer problem, how you resolved it and how you helped the next customer.",
    weak: {
      summary:
        "Friendly team player with great communication skills and a positive attitude.",
      skills: "People skills, communication, flexibility",
      note: "The reader has to guess which channels Sophie used and what she handled.",
    },
    strong: {
      summary:
        "Customer support specialist with three years in online retail. Resolves delivery, billing and returns queries by email, phone and live chat. Uses ticket history to identify recurring problems and writes help articles that customers and new agents can follow.",
      skills: [
        "Support | Zendesk, live chat, email support, phone support, complaint handling, escalation",
        "Operations | Shopify, order tracking, refunds, exchanges, shipping claims, account verification",
        "Quality | Customer satisfaction (CSAT), ticket analysis, knowledge base writing, coaching",
      ],
      note: "Sophie gives her caseload and satisfaction sample size. She also shows how she found a recurring customer issue, fixed the message and measured repeat contacts.",
    },
    experience: [
      {
        heading:
          "Customer Support Specialist · Lime Market · Mar 2025 – Present",
        weak: "Answered customer queries and resolved complaints professionally.",
        bullets: [
          "Resolve 30–40 Zendesk tickets per shift across live chat and email. Maintained a 96% satisfaction rating across 420 customer surveys in the last quarter.",
          "Reviewed 180 reopened tickets and traced repeat questions to missing return labels. Wrote a refund checklist and updated the confirmation email, reducing repeat contacts by 22% in eight weeks.",
          "Coordinated with two couriers during a warehouse delay affecting 310 orders. Sent delivery estimates to customers and arranged replacements for time-sensitive purchases.",
          "Coach four new agents on difficult refund calls. Review five tickets per agent each week and give written feedback on tone, accuracy and next steps.",
        ],
      },
      {
        heading: "Support Associate · Lime Market · Jul 2023 – Feb 2025",
        weak: "Used a ticket system and worked with other departments.",
        bullets: [
          "Investigated missing items in Shopify by comparing packing notes, drop-off records and customer photos. Escalated recurring issues to the warehouse supervisor.",
          "Built 12 Zendesk reply templates for order changes and refunds. Cut average first response time on the returns queue from 90 to 55 minutes.",
          "Recorded damaged parcels by carrier and shared a weekly summary with dispatch to improve packaging.",
        ],
      },
      {
        heading: "Service Adviser · Valley Books · Sep 2022 – Jun 2023",
        weak: "Assisted shoppers in store and on the phone.",
        bullets: [
          "Handled click-and-collect orders and resolved collection errors at a busy city centre bookshop.",
          "Called customers about delayed titles and arranged transfers from nearby branches when stock was available.",
        ],
      },
    ],
    project: [
      "Returns help centre · Content review · 2025",
      "Reviewed the five most common refund questions with the training lead. Rewrote answers in everyday language and included examples of refund dates.",
      "Asked six new starters to follow the instructions using sample orders and revised the two steps they missed.",
    ],
    education: "Diploma in Business Communication · Westhaven College · 2023",
    training: "Service Desk Fundamentals · Westhaven College · 2024",
  },
  {
    role: "Hotel Receptionist",
    name: "Noah Wilson",
    city: "York",
    focus:
      "Mention the size of the property, the systems you used and a guest need you handled.",
    weak: {
      summary:
        "Motivated hospitality professional who always puts guests first.",
      skills: "Customer care, teamwork, time management",
      note: "The list doesn’t show how Noah managed guest requests during a busy shift.",
    },
    strong: {
      summary:
        "Hotel receptionist with three years of experience managing reservations, group arrivals and evening shifts at an 80-room hotel in York. Confident handling changes in OPERA, resolving billing issues and coordinating room readiness with housekeeping during busy weekends.",
      skills: [
        "Front office | OPERA PMS, room allocation, reservations, check-in and check-out, night audit",
        "Guest service | Group arrivals, accessible room requests, complaint resolution, local travel advice",
        "Payments | Card pre-authorisation, deposits, invoice corrections, cash reconciliation, Excel",
      ],
      note: "Noah describes the property, guest volume and booking system. A specific group arrival shows how he handled accessibility, luggage and a tight departure time.",
    },
    experience: [
      {
        heading: "Hotel Receptionist · Bay House · Apr 2025 – Present",
        weak: "Welcomed guests, answered calls and took care of bookings.",
        bullets: [
          "Manage up to 55 arrivals per shift at an 80-room hotel. Verify bookings, collect deposits and update availability in OPERA as rooms are released.",
          "Coordinated a 24-room group arrival with housekeeping and the tour organiser. Pre-assigned accessible rooms and arranged luggage storage so guests could leave for a scheduled excursion.",
          "Resolved a double booking on a sold-out weekend by securing a room at a nearby hotel, arranging transport and confirming the rate with both properties.",
          "Balance card and cash payments at the end of each evening shift. Investigate differences against guest folios and record outstanding items for the night auditor.",
        ],
      },
      {
        heading: "Front Desk Assistant · Bay House · Jul 2023 – Mar 2025",
        weak: "Assisted with check-in and general hotel administration.",
        bullets: [
          "Confirmed online bookings and cross-checked room types, rates and breakfast packages before each arrival.",
          "Introduced a handover sheet for transport requests and late check-ins. Missed wake-up calls fell from six in one month to zero over the next two months.",
          "Trained three new colleagues to issue room keys, split company invoices and handle early departures.",
        ],
      },
      {
        heading: "Reservations Trainee · Birch Inn · Sep 2022 – Jun 2023",
        weak: "Helped the reservations team with calls and emails.",
        bullets: [
          "Answered phone and email enquiries for a 34-room property and sent written confirmations after each change.",
          "Updated the daily arrival list and confirmed dietary requests with the kitchen before coach groups arrived.",
        ],
      },
    ],
    project: [
      "Group check-in plan · Bay House · 2025",
      "Mapped the steps from coach arrival to key collection with the duty manager. Prepared separate lists for prepaid rooms and guests settling on arrival.",
      "Tested the process with four groups and reduced average time at reception from 27 to 16 minutes per group.",
    ],
    education:
      "Certificate in Hospitality Operations · Westfield Hospitality College · 2023",
    training:
      "Guest Relations and Service Recovery · Westfield Hospitality College · 2024",
  },
  {
    role: "Sales Executive",
    name: "Charlotte Davis",
    city: "London",
    focus:
      "Describe your customers, how you followed up and what business you won.",
    weak: {
      summary:
        "Results-driven sales professional with great persuasion skills.",
      skills: "Selling, negotiation, interpersonal skills",
      note: "The reader can’t see the type of customer, sales process or size of the result.",
    },
    strong: {
      summary:
        "Sales executive with two years of experience selling point-of-sale software to independent retailers. Manages prospects from the first call through product demonstrations, contract negotiation and handover. Uses HubSpot to forecast revenue and plan follow-up by trial activity.",
      skills: [
        "Sales | Business-to-business (B2B) sales, lead qualification, discovery calls, demos, negotiation",
        "Pipeline | HubSpot CRM, forecasting, account planning, prospecting, renewal tracking",
        "Products | Point-of-sale software, retail payments, stock management, Excel, Google Sheets",
      ],
      note: "Charlotte compares sales with her target over a defined period. The 12-store example shows how she adapted the demo and worked with colleagues to close the deal.",
    },
    experience: [
      {
        heading: "Sales Executive · Cedar Office · Oct 2025 – Present",
        weak: "Followed up on leads, attended client meetings and met targets.",
        bullets: [
          "Manage a pipeline of 65 independent retailers across London. Closed £186,000 in new annual subscriptions against a £170,000 target in the first half of 2026.",
          "Won a 12-store contract by demonstrating stock transfers using the buyer’s sample catalogue. Agreed a phased launch with the implementation lead to meet the retailer’s opening dates.",
          "Introduced a day-three trial call for shops that had not uploaded their catalogue. Trial conversion rose from 24% to 33% across 90 trials in one quarter.",
          "Review deal stage, likely close date and outstanding decisions with the sales manager each Friday. Flag accounts needing technical support before the next buyer meeting.",
        ],
      },
      {
        heading: "Sales Associate · Cedar Office · Jul 2024 – Sep 2025",
        weak: "Gave product presentations and supported sales activities.",
        bullets: [
          "Ran 18 product demonstrations for shop owners in one quarter. Logged follow-up questions in HubSpot and converted six trials into annual subscriptions.",
          "Interviewed five customers about setup difficulties and recorded short product walkthroughs for new prospects.",
          "Worked with onboarding staff to prepare handover notes covering agreed rates, hardware needs and training dates.",
        ],
      },
      {
        heading: "Sales Trainee · Studio Retail · Sep 2023 – Jun 2024",
        weak: "Updated customer records and booked appointments.",
        bullets: [
          "Qualified inbound enquiries by store count, current system and buying timeline before booking a demonstration.",
          "Maintained a callback list and rebooked missed appointments for two account managers.",
        ],
      },
    ],
    project: [
      "Lost deal review · Cedar Office · 2026",
      "Reviewed notes from 40 closed opportunities and called eight former trial users to understand why they stopped.",
      "Identified catalogue setup as a recurring obstacle. Built a sample import file and a call guide for the sales team.",
    ],
    education: "Diploma in Business Management · Fairview College · 2024",
    training: "Consultative Selling Workshop · Cedar Office · 2025",
  },
  {
    role: "Data Analyst Intern",
    name: "Sam Taylor",
    city: "Manchester",
    focus:
      "Use coursework or volunteering to show what you can already do. Label a student project clearly.",
    internship: true,
    weak: {
      summary:
        "Student looking for an internship to gain experience and learn new skills.",
      skills: "MS Office, teamwork, fast learner",
      note: "The group assignment hides Sam’s own contribution. A first CV can use a project as evidence.",
    },
    strong: {
      summary:
        "Final-year statistics student seeking a data analyst internship. Uses Excel, SQL and Python to clean survey data and explain patterns to campus teams. Presented transport findings to the student council and built a library attendance report for volunteer coordinators.",
      skills: [
        "Data analysis | Excel, pivot tables, XLOOKUP, SQL joins, Python, pandas, descriptive statistics",
        "Reporting | Power BI, data visualisation, chart design, presentations, Jupyter Notebook",
        "Coursework | Sampling, survey design, regression, probability, database management",
      ],
      note: "Sam identifies coursework and volunteering clearly. The bus survey shows data cleaning, an important limitation and a decision the student council made with the findings.",
    },
    experience: [
      {
        heading: "Course project · Campus bus survey · Oct 2025 – Jan 2026",
        weak: "Completed a group assignment and helped prepare a presentation.",
        bullets: [
          "Cleaned 180 student responses in Excel, standardised route names and converted reported waiting times into minutes. Kept a separate record of incomplete responses.",
          "Compared median waits by route and departure window using pivot tables. Identified a 14-minute gap between peak and off-peak journeys on the busiest route.",
          "Designed two charts for the student council. Explained why the small number of evening responses limited conclusions about late services.",
          "Presented the findings with two classmates. The transport committee used our results to choose three stops for a follow-up count.",
        ],
      },
      {
        heading: "Data Volunteer · Campus Library · Feb 2025 – Sep 2025",
        weak: "Helped at the library and updated visitor records.",
        bullets: [
          "Combined 16 weekly visitor logs into a single spreadsheet. Checked totals against the sign-in register and corrected duplicate entries with the librarian.",
          "Built a Power BI report showing visits by weekday and hour. The volunteer coordinator moved two weekly shifts to the busiest afternoon periods.",
          "Wrote a one-page refresh guide and showed the next volunteer how to verify totals before circulation.",
        ],
      },
      {
        heading:
          "Student Research Assistant · Statistics Society · Oct 2024 – Dec 2024",
        weak: "Assisted with a student survey.",
        bullets: [
          "Helped a volunteer research team write and pilot a questionnaire about first-year study habits.",
          "Summarised feedback from 12 pilot participants and revised two questions that respondents found unclear.",
        ],
      },
    ],
    project: [
      "Student travel budget · Independent project · Apr 2026",
      "Loaded sample travel records into SQLite and joined them to three bus pass price plans. Used pandas to calculate the cheapest option for each travel pattern.",
      "Checked the results against ten manually calculated journeys and published the notebook with its assumptions.",
    ],
    education:
      "BSc (Hons) Statistics · Westbridge University · Expected Jun 2027",
    training: "Spreadsheet Modelling Workshop · Westbridge University · 2025",
  },
  {
    role: "Remote Project Manager",
    name: "Ethan Morris",
    city: "Edinburgh",
    focus:
      "Show how you kept work moving across time zones and how teammates knew what to do next.",
    weak: {
      summary:
        "Motivated individual comfortable working from home and managing teams.",
      skills: "Leadership, multitasking, computer skills",
      note: "Ethan lists tools and meetings without explaining how a distributed team got work done.",
    },
    strong: {
      summary:
        "Remote project manager with six years in software delivery, coordinating product launches across the UK, India and Canada. Manages budgets, release risks and client approvals for distributed teams. Uses written handovers to keep decisions moving across time zones.",
      skills: [
        "Project delivery | Scope definition, sprint planning, resource allocation, budgeting, change control",
        "Remote coordination | Asynchronous communication, risk reviews, release planning, client reporting",
        "Tools | Jira, Confluence, Notion, Slack, Microsoft Teams, Excel, Google Workspace",
      ],
      note: "Ethan shows how his team worked across time zones, what each handover contained and how quickly blockers were resolved. The supplier delay illustrates a decision he owned.",
    },
    experience: [
      {
        heading: "Remote Project Manager · Beacon Digital · Mar 2024 – Present",
        weak: "Attended online meetings and followed up on deadlines.",
        bullets: [
          "Lead 14 designers, engineers and testers across London, Toronto and Bengaluru on a £720,000 customer portal programme. Delivered the first three releases within the approved budget.",
          "Replaced two weekly status calls with written handovers covering open questions, owners and deadlines. Reduced median time to resolve cross-team blockers from 26 to 14 hours in ten weeks.",
          "Negotiated a staged rollout when a supplier delayed its API. Launched account access on schedule and moved billing to a second release with client approval.",
          "Publish a weekly risk report with costs, decisions and due dates. Run a rotating review call so each region can raise issues during local working hours.",
        ],
      },
      {
        heading: "Project Manager · Beacon Digital · Sep 2022 – Feb 2024",
        weak: "Managed projects and kept the team informed.",
        bullets: [
          "Planned six website launches for retail clients. Defined acceptance criteria with client leads and assigned owners for migration, testing and release approval.",
          "Created a Jira dashboard that highlighted overdue dependencies. Reduced tasks carried into the next sprint from 19 to eight over four sprints.",
          "Led client training and collected outstanding issues in a shared log for the first two weeks after launch.",
        ],
      },
      {
        heading: "Project Coordinator · Tall Oak · Jul 2020 – Aug 2022",
        weak: "Maintained project documents and prepared reports.",
        bullets: [
          "Maintained a shared release calendar for two engineering teams and tracked sign-off from support and operations.",
          "Prepared monthly cost reports and flagged contractor overruns before the next purchase order was raised.",
        ],
      },
    ],
    project: [
      "Distributed team playbook · Beacon Digital · 2025",
      "Interviewed colleagues in three time zones about delays between shifts. Designed a handover template with a decision log, owner and next update time.",
      "Piloted the template on two releases and published annotated examples for incoming project leads.",
    ],
    education: "BA (Hons) Business Management · Northgate University · 2020",
    training: "Professional Scrum Master I · Scrum.org · 2023",
  },
  {
    role: "International Logistics Coordinator",
    name: "Lucy Morgan",
    city: "Bristol",
    focus:
      "Name the markets you covered, your responsibilities and your real availability for relocation.",
    weak: {
      summary:
        "Looking for a job abroad at an international business with good opportunities.",
      skills: "Communication, planning, administration",
      note: "The destination, scale of the work and relocation plans are all unclear.",
    },
    strong: {
      summary:
        "Logistics coordinator with five years of experience moving air and sea freight between the UK and the Gulf. Coordinates carriers, suppliers and customs brokers for 45 consignments a month. Based in Bristol and available to relocate to Dubai with eight weeks’ notice.",
      skills: [
        "Freight | Air freight, sea freight, carrier bookings, shipment tracking, proof of delivery",
        "Documentation | Commercial invoices, packing lists, bills of lading, air waybills, Incoterms 2020",
        "Systems | CargoWise, Excel, pivot tables, supplier reporting, freight cost reconciliation",
      ],
      note: "Lucy states her current location, target destination and notice period. The named routes and document checks show what she could handle for a new employer.",
    },
    experience: [
      {
        heading:
          "International Logistics Coordinator · Maple Freight · Jan 2024 – Present",
        weak: "Handled international shipments and worked with different suppliers.",
        bullets: [
          "Coordinate 45 monthly consignments from the UK to Dubai and Doha. Confirm collection windows, book capacity and track each shipment through final delivery in CargoWise.",
          "Built a pre-dispatch checklist for invoices, packing lists and consignee details with two customs brokers. Repeat requests for missing documents fell from 12 to four a month within one quarter.",
          "Rerouted eight urgent shipments through an alternative carrier after a sailing cancellation. Agreed revised costs with the customer before booking and met all eight delivery dates.",
          "Review freight invoices against contract rates and shipment weights. Recovered £6,400 in billing adjustments across three carriers in the first half of 2026.",
        ],
      },
      {
        heading: "Logistics Coordinator · Maple Freight · Aug 2022 – Dec 2023",
        weak: "Prepared paperwork and answered shipping enquiries.",
        bullets: [
          "Prepared export document packs for two retail accounts and confirmed collection details with warehouse leads.",
          "Introduced a daily exception report for shipments missing a scan or delivery confirmation. Reduced open tracking cases from 31 to 12 over six weeks.",
          "Sent customers revised arrival estimates and recorded carrier commitments so the next shift could follow up.",
        ],
      },
      {
        heading: "Shipping Assistant · Ocean Warehouse · Jul 2021 – Jul 2022",
        weak: "Helped warehouse staff with documentation.",
        bullets: [
          "Checked daily bookings against dispatch records and resolved incomplete addresses before collection.",
          "Filed signed delivery records by consignment number and retrieved evidence for customer claims.",
        ],
      },
    ],
    project: [
      "Gulf route performance report · Maple Freight · 2025",
      "Used Excel to compare planned and actual transit times for 270 shipments, separating warehouse delays from carrier delays.",
      "Presented the three most frequent causes to suppliers and agreed earlier document cut-offs on two routes.",
    ],
    education:
      "BSc (Hons) Logistics and Supply Chain Management · Fairview University · 2021",
    training: "International Freight Operations · Fairview University · 2024",
  },
  {
    role: "Director of Operations",
    name: "William Foster",
    city: "London",
    focus:
      "Lead with the size of your remit, a decision you owned and its effect on the business.",
    weak: {
      summary:
        "Strategic, dynamic senior executive focused on strong leadership and results.",
      skills: "Leadership, communication, management",
      note: "A list of responsibilities gives no sense of the operating scale or the decisions William made.",
    },
    strong: {
      summary:
        "Operations director with 14 years in retail distribution. Leads six sites and 180 employees with a £12 million annual operating budget. Secured board backing for a shared dispatch network that reduced freight costs while improving delivery reliability.",
      skills: [
        "Operations | Multi-site distribution, capacity planning, supplier negotiations, inventory control",
        "Finance | Budget ownership, capital investment, forecasting, cost modelling, board reporting",
        "Leadership | Succession planning, operating reviews, change management, workforce planning",
      ],
      note: "William gives budget and headcount, describes the investment decision and reports both cost and service outcomes. The earlier roles show how his responsibilities grew.",
    },
    experience: [
      {
        heading:
          "Director of Operations · Greenfield Retail · Jan 2020 – Present",
        weak: "Responsible for operations, budgeting, staff management and strategy.",
        bullets: [
          "Own a £12 million operating budget across six distribution sites. Set service and cost targets with six site managers and report quarterly performance to the board.",
          "Secured approval for a shared dispatch network and led a nine-month rollout. Annual freight costs fell by £640,000 while on-time delivery rose from 92% to 97%.",
          "Negotiated a three-year carrier agreement with peak capacity guarantees. Reduced emergency vehicle bookings by 38% during the first Christmas trading period.",
          "Introduced succession reviews and cross-site assignments for 24 supervisors. Filled five of seven management vacancies internally over two years.",
        ],
      },
      {
        heading:
          "Regional Operations Manager · Birch Supply · Jul 2014 – Dec 2019",
        weak: "Managed warehouse teams and looked after regional performance.",
        bullets: [
          "Managed three warehouses and 95 employees handling 18,000 orders a week. Brought labour planning and inventory reviews into a single weekly meeting.",
          "Piloted barcode checks at packing stations, reducing incorrect shipments from 2.1% to 0.8% in six months. Extended the process to all three sites.",
          "Built an investment case for a second packing line. Delivered the project £28,000 under budget and increased hourly capacity by 19%.",
        ],
      },
      {
        heading: "Distribution Supervisor · Birch Supply · Jun 2012 – Jun 2014",
        weak: "Oversaw the day-to-day running of the shift.",
        bullets: [
          "Scheduled a team of 22 across two shifts and coordinated outbound loads with transport partners.",
          "Reorganised picking routes using order frequency data, cutting average walking distance per shift by 15%.",
        ],
      },
    ],
    project: [
      "Regional expansion · Greenfield Retail · 2024",
      "Compared two potential distribution sites against lease costs, labour supply and customer delivery times. Presented a five-year cost model and risk assessment to the board.",
      "Opened the selected site in seven months and transferred 32,000 orders in its first quarter without missing a dispatch day.",
    ],
    education: "MBA, Operations Management · Westbridge Business School · 2014",
    training:
      "Executive Leadership Programme · Westbridge Business School · 2023",
  },
];

export function exampleDraft(sample, strong = true) {
  const part = strong ? sample.strong : sample.weak;
  const handle = sample.name.toLowerCase().replace(" ", ".");
  return {
    name: sample.name,
    role: sample.role,
    email: handle + "@example.com",
    phone: "+44 7700 900" + (420 + resumeExamples.indexOf(sample)),
    location: sample.city + ", UK",
    website: "Portfolio · example.com/" + handle,
    summary: part.summary,
    skills: strong ? part.skills.join("\n") : part.skills,
    experience: sample.experience
      .map(({ heading, weak, bullets }) =>
        [heading, ...(strong ? bullets : [weak])].join("\n"),
      )
      .join("\n\n"),
    projects: strong
      ? sample.project.join("\n")
      : sample.project[0] +
        "\nWorked on the project with others and completed my tasks.",
    education: sample.education,
    training: sample.training,
    languages: "English · Native",
  };
}
