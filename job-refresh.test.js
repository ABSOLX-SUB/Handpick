import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { claimImport, eveningWindow } from "./job-schedule.js";
import {
  commitBoard,
  migrateFeed,
  normalize,
  expireJobs,
  JOB_LIFETIME,
  syncJobs,
} from "./import-jobs.js";
import {
  setupOffers,
  offerChoice,
  chooseOffers,
  saveAction,
  jobOffers,
  profileJobs,
  noticeVersion,
} from "./job-offers.js";
import {itProEntry} from "./itpro-jobs.js";
import {jobDetails} from "./job-details.js";
import {validateCareer} from "./career.js";

function database(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
 PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);
 INSERT INTO users VALUES('u'),('company');
 CREATE TABLE jobs(id INTEGER PRIMARY KEY,owner TEXT,title TEXT,company TEXT,location TEXT,mode TEXT,salary TEXT,description TEXT,skills TEXT,type TEXT,created INTEGER,active INTEGER DEFAULT 1);
 CREATE TABLE actions(uid TEXT REFERENCES users ON DELETE CASCADE,job INTEGER REFERENCES jobs ON DELETE CASCADE,kind TEXT,PRIMARY KEY(uid,job,kind));
 CREATE TABLE mail_log(job INTEGER REFERENCES jobs ON DELETE CASCADE);
 CREATE VIRTUAL TABLE openings USING fts5(title,company,mode,location,skills,type);
 CREATE TRIGGER newjob AFTER INSERT ON jobs BEGIN INSERT INTO openings(rowid,title,company,mode,location,skills,type) VALUES(new.id,new.title,new.company,new.mode,new.location,new.skills,new.type); END;
 CREATE TRIGGER deljob AFTER DELETE ON jobs BEGIN DELETE FROM openings WHERE rowid=old.id; END;
 `);
  migrateFeed(db);
  setupOffers(db);
  return db;
}
const start = Date.parse("2026-12-21T12:30:00Z"),
  end = start + 7200000;
function posting(date, id = "744000123456789") {
  return normalize(
    {
      id,
      company: { name: "Example" },
      location: { city: "Colombo", country: "lk" },
      name: "Product Designer",
      releasedDate: new Date(date).toISOString(),
    },
    "IFS1",
    "lk",
  );
}
test("Sri Lanka daily window, one worker and recovery after a stopped worker", (t) => {
  assert.equal(eveningWindow(start - 1), null);
  assert.deepEqual(eveningWindow(start), { start, end });
  assert.deepEqual(eveningWindow(end - 1), { start, end });
  assert.equal(eveningWindow(end), null);
  const db = database(t);
  assert.ok(claimImport(db, start, eveningWindow(start)));
  assert.equal(claimImport(db, start + 1, null), undefined);
  assert.ok(claimImport(db, start + 181000, eveningWindow(start)));
  assert.equal(
    db
      .prepare("SELECT count(*) n FROM import_runs WHERE status='interrupted'")
      .get().n,
    1,
  );
});
test("daily refresh skips successful feeds, retries failures, stops at 20:00 and resumes the next day", async (t) => {
  const db = database(t);
  let now = start - 10,
    calls = 0;
  const opts = {
    clock: () => now,
    lever: async () => [],
    remote: async () => [],
    itPro: async () => [],
    smart: async (board) => {
      calls++;
      if (board === "IFS1" && now === start) throw Error("Simulated outage");
      return [];
    },
  };
  const run = () => syncJobs(db, false, opts);
  await run();
  assert.equal(calls, 0);
  now = start;
  assert.equal(await run(), 1);
  assert.equal(calls, 19);
  now += 14 * 60000;
  await run();
  assert.equal(calls, 19);
  now += 60000;
  assert.equal(await run(), 0);
  assert.equal(calls, 20);
  now += 20 * 60000;
  await run();
  assert.equal(calls, 20);
  assert.equal(db.prepare("SELECT count(*) n FROM feeds").get().n, 266);
  now = end + 86400000 - 500;
  opts.smart = async () => {
    calls++;
    now += 1000;
    return [];
  };
  await run();
  assert.equal(calls, 21);
  assert.equal(
    db.prepare("SELECT status FROM import_runs ORDER BY id DESC").get().status,
    "interrupted",
  );
  assert.equal(
    db.prepare("SELECT checkedAt FROM feeds WHERE id='IFS1:lk'").get()
      .checkedAt,
    start + 15 * 60000,
  );
  now = start + 2 * 86400000;
  await run();
  assert.equal(calls, 40);
});
test("30 days removes direct and imported jobs, search, cached details, saves, applications and linked mail logs", (t) => {
  const db = database(t),
    row = posting(start),
    feed = row[1];
  commitBoard(db, feed, [row], start, [{ row, details: { sections: [] } }]);
  db.prepare(
    "INSERT INTO jobs(owner,title,created) VALUES('company','Accountant',?)",
  ).run(start);
  db.exec(
    "INSERT INTO actions VALUES('u',1,'save'),('u',2,'apply'); INSERT INTO mail_log VALUES(2);",
  );
  chooseOffers(db, "u", true, "account");
  commitBoard(db, feed, [posting(start + 86400000)], start + 86400000);
  assert.equal(expireJobs(db, start + JOB_LIFETIME - 1), 0);
  assert.equal(expireJobs(db, start + JOB_LIFETIME), 2);
  for (const table of [
    "jobs",
    "openings",
    "actions",
    "job_details",
    "mail_log",
  ])
    assert.equal(
      db.prepare("SELECT count(*) n FROM " + table).get().n,
      0,
      table,
    );
  assert.equal(offerChoice(db, "u").enabled, true);
  assert.equal(
    commitBoard(
      db,
      feed,
      [posting(start + JOB_LIFETIME), posting(start, "744000123456790")],
      start + JOB_LIFETIME,
    ),
    0,
  );
  assert.equal(
    commitBoard(
      db,
      feed,
      [posting(start + JOB_LIFETIME, "744000123456791")],
      start + JOB_LIFETIME,
    ),
    1,
  );
  assert.equal(db.prepare("SELECT id FROM jobs").get().id, 3);
});
test("only explicit consent enables current matches, private withdrawals and user deletion", (t) => {
  const db = database(t),
    user = {
      id: "u",
      role: "Product Designer",
      skills: "Figma, research",
      location: "Galle",
    };
  const row = posting(start);
  commitBoard(db, row[1], [row], start);
  db.exec(
    "INSERT INTO jobs(owner,title,created,country) VALUES('company','Designer',1,'lk'),('company','Product Designer',2,'in'),('u','Designer',3,'lk'); UPDATE jobs SET active=0 WHERE id=4;",
  );
  assert.deepEqual(jobOffers(db, user), []);
  saveAction(db, user, 2, "save", true);
  saveAction(db, user, 2, "apply", false);
  saveAction(db, user, 2, "apply", true);
  assert.equal(offerChoice(db, "u").enabled, false);
  db.exec("DELETE FROM actions WHERE kind='apply'");
  saveAction(db, user, 2, "apply", true);
  assert.equal(offerChoice(db, "u").notice, noticeVersion);
  assert.deepEqual(
    jobOffers(db, user).map((x) => x.id),
    [1, 3],
  );
  chooseOffers(db, "u", false, "account");
  assert.deepEqual(jobOffers(db, user), []);
  assert.ok(db.prepare("SELECT 1 FROM actions WHERE kind='apply'").get());
  db.exec("DELETE FROM users WHERE id='u'");
  assert.equal(db.prepare("SELECT count(*) n FROM offer_choices").get().n, 0);
});

test("Canadian and US workplaces include region and remote jobs from other countries keep their restrictions", async () => {
  const { fetchBoard } = await import("./import-jobs.js");
  const { preferCountry, regionCode } = await import("./regions.js");
  assert.equal(preferCountry("Toronto", "Asia/Colombo"), "ca");
  assert.equal(preferCountry("Vancouver, WA, USA", "America/Vancouver"), "us");
  assert.equal(preferCountry("", "America/Vancouver"), "ca");
  assert.equal(preferCountry("", "America/Chicago"), "us");
  assert.equal(regionCode("U.S."), "us");
  const locations = [
    {
      city: "Vancouver",
      region: "BC",
      country: "ca",
      remote: false,
      hybrid: true,
    },
    {
      city: "Vancouver",
      region: "WA",
      country: "us",
      remote: false,
      hybrid: false,
    },
    { city: "Berlin", country: "de", remote: true },
    { city: "Paris", country: "fr", remote: false, hybrid: false },
  ];
  const content = locations.map((location, i) => ({
    name: "Developer",
    id: String(77777777770 + i),
    location,
    company: { name: "Example" },
    releasedDate: new Date(start).toISOString(),
  }));
  const rows = await fetchBoard("IFS1", undefined, async () =>
    Response.json({ totalFound: 4, content, offset: 0 }),
  );
  assert.deepEqual(
    rows.map(({ row }) => [row[1], row[6], row[7]]),
    [
      ["IFS1:ca", "Vancouver, BC, Canada", "Hybrid"],
      ["IFS1:us", "Vancouver, WA, United States", "On-site"],
      ["IFS1:remote", "Berlin, Germany", "Remote"],
      ["IFS1:global", "Paris, France", "On-site"],
    ],
  );
});
test("ITPro stores Sri Lankan listings with safe links and cleaned descriptions",async t=>{
  const item={id:51,job_url:"https://itpro.lk/job/51/software-developer/",title:"Software developer",company:"Test Co",
    category_id:21,location:79,type_id:1,created_on:"2026-12-21 18:00:00",
    description:"<p>Write code</p><script>ignore</script>"};
  const entry=itProEntry(item), db=database(t);
  assert.equal(entry.row[11],start);
  assert.equal(entry.row[6],"Colombo, Sri Lanka");
  assert.throws(()=>itProEntry({...item,job_url:"https://example.org/job/51/"}));
  assert.equal(commitBoard(db,"ITPro:lk",[entry.row],start,[entry]),1);
  const cached=await jobDetails(db,{sourceKey:entry.row[0]},{});
  assert.equal(cached.sections[0].text,"Write code");
});

test("Private profile search uses role and preferences and excludes expired, unrelated and applied jobs",t=>{
  const db=database(t);
  const career=validateCareer({types:["Full-time"],modes:["Hybrid"],other:"ignored"},assert.ok);
  assert.equal(JSON.parse(career).other,undefined);
  assert.throws(()=>validateCareer({stage:"unrecognized"},assert.ok));
  const user={id:"u",role:"Hotel Receptionist",location:"Colombo, Sri Lanka",skills:"Hospitality, communication",career};
  const add=db.prepare("INSERT INTO jobs(title,country,mode,type,location,created,owner,skills) VALUES(?,?,?,?,?,?,?,?)");
  const now=Date.now();
  for(const [title,location,mode,when=now,owner="company"] of [
    ["Hotel Receptionist","Colombo","On-site"],["Hotel Receptionist","Colombo","Hybrid"],
    ["Engineering Manager at Hotel","Colombo","Hybrid"],["Hotel Receptionist","Colombo","Hybrid",now-JOB_LIFETIME],
    ["Hotel Receptionist","Colombo","Hybrid",now,"u"],["Hotel Receptionist","Colombo","Hybrid"],
    ["Receptionist","Kandy","On-site"]
  ])add.run(title,"lk",mode,"Full-time",location,when,owner,"Hospitality");
  db.exec("INSERT INTO actions VALUES('u',6,'apply')");
  const jobs=profileJobs(db,user);
  assert.deepEqual(jobs.map(j=>j.id),[2,1,7]);
  assert.deepEqual(jobs[0].reasons,["Target role","Your location","Hybrid","Full-time"]);
  assert.equal(offerChoice(db,"u").enabled,false);
});

test("Jobicy remote import follows all cursors, credits source links and distinguishes worldwide from unspecified", async () => {
  const { remoteEntry, remoteListings } = await import("./remote-jobs.js");
  const example = {
    id: 123,
    url: "https://jobicy.com/jobs/123-designer",
    companyName: "Studio",
    jobTitle: "Designer",
    jobGeo: "Canada, USA",
    jobType: ["Full-Time"],
    jobDescription: "<p>Build &amp; design</p>",
    pubDate: new Date(start).toISOString(),
  };
  const global = {
    ...example,
    id: 124,
    url: "https://jobicy.com/jobs/124-designer",
    jobGeo: "Anywhere",
  };
  const calls = [];
  const rows = await remoteListings(undefined, {
    pause: async () => {},
    request: async (url) => {
      calls.push(url.searchParams.get("cursor"));
      return Response.json({
        success: true,
        jobs: calls.length === 1 ? [example] : [example, global],
        jobCount: calls.length === 1 ? 1 : 2,
        hasMore: calls.length === 1,
        nextCursor: "some+opaque/token",
      });
    },
  });
  assert.deepEqual(calls, [null, "some+opaque/token"]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].row[1], "Jobicy:remote");
  assert.equal(rows[0].row[2], null);
  assert.equal(rows[0].row[3], example.url);
  assert.equal(rows[0].row[6], "Canada, USA");
  assert.equal(rows[0].row[7], "Remote");
  assert.equal(rows[0].details.sections[0].text, "Build & design");
  assert.equal(rows[1].row[6], "Worldwide");
  assert.equal(
    remoteEntry({ ...example, jobGeo: "" }).row[6],
    "Check location requirements",
  );
  assert.equal(
    remoteEntry(
      { ...example, expiryDate: new Date(start).toISOString() },
      start,
    ),
    null,
  );
  assert.throws(() =>
    remoteEntry({ ...example, url: "https://example.org/jobs/123-designer" }),
  );
  await assert.rejects(
    remoteListings(undefined, {
      request: async () =>
        Response.json({
          jobs: [example],
          jobCount: 1,
          hasMore: true,
          success: true,
        }),
    }),
    /Incomplete/,
  );
});
