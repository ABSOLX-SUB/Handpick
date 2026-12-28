// Names and order are fixed. Admins change the prices and job limits in the
// dashboard. jobs is the number of active job posts, null means unlimited.
const names = { starter: "Starter", growth: "Growth", business: "Business" };
const defaults = [
  { monthlyUSD: 100, jobs: 3 },
  { monthlyUSD: 250, jobs: 10 },
  { monthlyUSD: 500, jobs: null },
];
const rank = (id) => Object.keys(names).indexOf(id);

export function recruiterPlans(saved) {
  const values = saved ? JSON.parse(saved) : defaults;
  return Object.entries(names).map(([id, name], i) => ({
    id,
    name,
    ...values[i],
  }));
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
  const plans = values.map((plan) => ({
    monthlyUSD: plan?.monthlyUSD,
    jobs: plan?.jobs ?? null,
  }));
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
