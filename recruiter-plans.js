// Names and order are fixed. Admins change the prices and job limits in the
// dashboard. jobs is the number of active job posts, null means unlimited.
const names = { starter: "Starter", growth: "Growth", business: "Business" };
const defaults = [
  { monthlyUSD: 100, jobs: 3 },
  { monthlyUSD: 250, jobs: 10 },
  { monthlyUSD: 500, jobs: null },
];
const rank = (id) => Object.keys(names).indexOf(id);

export const DEFAULT_SEEKER_PLANS = Object.freeze([
  {
    id: "resume_pack",
    name: "Resume PDF & Word",
    interval: "one_time",
    priceUSD: 2,
    freeOverride: false,
    active: true,
    description:
      "Clean, watermark-free PDF and editable Word resume exports saved in your account.",
    features: [
      "Watermark-free PDF & Word downloads",
      "All 40+ ATS-ready layouts & palettes",
      "Lifetime re-download from your account",
    ],
  },
  {
    id: "career_plus",
    name: "Job Seeker Pro",
    interval: "monthly",
    priceUSD: 9,
    freeOverride: false,
    active: false,
    description:
      "Unlimited resume exports, priority job alerts, and highlighted discovery for active job seekers.",
    features: [
      "Unlimited PDF & Word resume exports",
      "Priority daily & weekly job alert matching",
      "Highlighted candidate profile badge",
    ],
  },
]);

export function recruiterPlans(saved) {
  let values = defaults;
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length === defaults.length) {
        values = parsed;
      }
    } catch {}
  }
  return Object.entries(names).map(([id, name], i) => ({
    id,
    name,
    monthlyUSD: values[i]?.monthlyUSD ?? defaults[i].monthlyUSD,
    jobs: values[i]?.jobs === undefined ? defaults[i].jobs : values[i].jobs,
    ...(values[i]?.description ? { description: values[i].description } : {}),
  }));
}

export function seekerPlans(saved) {
  let savedMap = new Map();
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item.id === "string") savedMap.set(item.id, item);
        }
      }
    } catch {}
  }
  return DEFAULT_SEEKER_PLANS.map((base) => {
    const custom = savedMap.get(base.id);
    if (!custom) return { ...base, features: [...base.features] };
    return {
      ...base,
      name:
        typeof custom.name === "string" && custom.name.trim()
          ? custom.name.trim().slice(0, 60)
          : base.name,
      priceUSD:
        Number.isInteger(custom.priceUSD) && custom.priceUSD >= 0
          ? custom.priceUSD
          : base.priceUSD,
      freeOverride:
        typeof custom.freeOverride === "boolean"
          ? custom.freeOverride
          : base.freeOverride,
      active:
        typeof custom.active === "boolean" ? custom.active : base.active,
      description:
        typeof custom.description === "string" && custom.description.trim()
          ? custom.description.trim().slice(0, 200)
          : base.description,
      features:
        Array.isArray(custom.features) && custom.features.length
          ? custom.features
              .map((f) => String(f || "").trim().slice(0, 100))
              .filter(Boolean)
              .slice(0, 6)
          : [...base.features],
    };
  });
}

// Returns the text to store, or throws a message the admin can act on.
export function plansSetting(values) {
  const check = (ok, message) => {
    if (!ok) throw Object.assign(Error(message), { http: 400 });
  };
  check(
    Array.isArray(values) && values.length === defaults.length,
    "Set a price for every plan.",
  );
  const plans = values.map((plan) => {
    const entry = {
      monthlyUSD: plan?.monthlyUSD,
      jobs: plan?.jobs ?? null,
    };
    if (typeof plan?.description === "string" && plan.description.trim()) {
      entry.description = plan.description.trim().slice(0, 160);
    }
    return entry;
  });
  plans.forEach(({ monthlyUSD, jobs }, i) => {
    check(
      Number.isInteger(monthlyUSD) && monthlyUSD >= 1 && monthlyUSD <= 10000,
      "Prices must be whole dollars from 1 to 10,000.",
    );
    check(
      jobs === null || (Number.isInteger(jobs) && jobs >= 1 && jobs <= 1000),
      "Active jobs must be a whole number from 1 to 1,000, or empty for unlimited.",
    );
    const smaller = plans[i - 1];
    check(
      !smaller ||
        (monthlyUSD > smaller.monthlyUSD &&
          (jobs ?? Infinity) > (smaller.jobs ?? Infinity)),
      "Each bigger plan must cost more and allow more active jobs.",
    );
  });
  return JSON.stringify(plans);
}

export function seekerPlansSetting(values) {
  const check = (ok, message) => {
    if (!ok) throw Object.assign(Error(message), { http: 400 });
  };
  check(
    Array.isArray(values) && values.length >= 1,
    "Provide at least one Job Seeker plan.",
  );
  const byId = new Map();
  for (const item of values) {
    if (item && typeof item.id === "string") byId.set(item.id, item);
  }
  const cleaned = DEFAULT_SEEKER_PLANS.map((base) => {
    const incoming = byId.get(base.id) || base;
    const priceUSD = Number(incoming.priceUSD);
    check(
      Number.isInteger(priceUSD) && priceUSD >= 1 && priceUSD <= 500,
      `${base.name} price must be a whole dollar amount from 1 to 500.`,
    );
    const name = String(incoming.name || base.name).trim();
    check(
      name.length >= 2 && name.length <= 60,
      "Plan names must be between 2 and 60 characters.",
    );
    const description = String(
      incoming.description ?? base.description,
    ).trim();
    check(
      description.length <= 200,
      "Plan descriptions must be 200 characters or fewer.",
    );
    const features = Array.isArray(incoming.features)
      ? incoming.features
          .map((f) => String(f || "").trim().slice(0, 100))
          .filter(Boolean)
          .slice(0, 6)
      : [...base.features];
    return {
      id: base.id,
      name,
      interval: base.interval,
      priceUSD,
      freeOverride: incoming.freeOverride === true,
      active: base.id === "resume_pack" ? true : incoming.active === true,
      description: description || base.description,
      features: features.length ? features : [...base.features],
    };
  });
  return JSON.stringify(cleaned);
}

export const isUpgrade = (from, to) => rank(from) >= 0 && rank(to) > rank(from);

// Stores what the customer bought. They keep this job limit until it ends,
// whatever the admin changes later.
export function setPlan(run, uid, { tier, jobs, usd }) {
  if (rank(tier) >= 0)
    run(
      "UPDATE users SET tier=?,jobLimit=?,planUSD=? WHERE id=?",
      tier,
      jobs,
      usd,
      uid,
    );
}

// Adds one paid month. When the customer still has time on a different plan,
// the smaller plan's time is converted by price, so an old payment link for a
// small plan cannot buy a full month of a big one.
export function grantMonth({ one, run }, uid, order, now = Date.now()) {
  const month = 30 * 86400000;
  const user = one("SELECT until,tier,planUSD FROM users WHERE id=?", uid);
  const left = Math.max(0, (user?.until || 0) - now);
  let until = now + left + month;
  if (left && isUpgrade(user.tier, order.tier))
    until = now + month + left * Math.min(1, user.planUSD / order.usd);
  else if (left && isUpgrade(order.tier, user.tier)) {
    until = now + left + month * Math.min(1, order.usd / user.planUSD);
    order = {};
  }
  setPlan(run, uid, order);
  run("INSERT OR IGNORE INTO trials VALUES(?,0)", uid);
  run("UPDATE users SET until=? WHERE id=?", Math.round(until), uid);
}
