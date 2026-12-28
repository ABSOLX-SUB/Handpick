// Free recruiter trial. An unset value gives new recruiters the longer trial.
export const trialLength = (env) => (env.TRIAL_DAYS === "7" ? 7 : 14);

const PLACEHOLDER_RE =
  /^(?:your[_-]|replace[_-]|changeme|example|placeholder|<.+>)/i;

// Refuse to start a public site with settings that would break sign-in, payments or security.
export function configProblems(env) {
  const errors = [],
    warnings = [];
  if (env.TRIAL_DAYS && !["7", "14"].includes(env.TRIAL_DAYS))
    errors.push("TRIAL_DAYS must be 7 or 14.");
  const clientId = String(env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = String(env.GOOGLE_CLIENT_SECRET || "").trim();
  if (Boolean(clientId) !== Boolean(clientSecret))
    warnings.push(
      "Both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set together to enable Google sign-in.",
    );
  if (
    (clientId && PLACEHOLDER_RE.test(clientId)) ||
    (clientSecret && PLACEHOLDER_RE.test(clientSecret))
  )
    warnings.push(
      "Google OAuth credentials look like placeholder values. Replace them with real Google Cloud Console credentials.",
    );
  if (
    env.DOMAIN &&
    (!/^[a-z0-9.-]+$/i.test(env.DOMAIN) || env.DOMAIN.includes("://"))
  )
    warnings.push(
      "DOMAIN should be a bare hostname such as talent.youhandpick.com without http:// or paths.",
    );
  if (env.DEMO !== "false") return { errors, warnings };
  let url;
  try {
    url = new URL(env.BASE_URL);
  } catch {}
  const localLoopback =
    url?.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(url.hostname) &&
    url.origin === env.BASE_URL;
  if (
    !localLoopback &&
    (url?.protocol !== "https:" || url.origin !== env.BASE_URL)
  )
    errors.push(
      "BASE_URL must be the public https origin with no path or trailing slash.",
    );
  else if (localLoopback)
    warnings.push(
      "BASE_URL uses local HTTP (" +
        env.BASE_URL +
        "). Use https:// before exposing this server publicly.",
    );
  if (env.TALENT_URL) {
    let hiring;
    try {
      hiring = new URL(env.TALENT_URL);
    } catch {}
    // One sign-in covers both sites only when Talent is a subdomain.
    if (
      hiring?.protocol !== "https:" ||
      hiring.origin !== env.TALENT_URL ||
      !hiring.hostname.endsWith("." + url?.hostname)
    )
      errors.push(
        "TALENT_URL must be an https origin on a subdomain of BASE_URL, for example https://talent.example.com.",
      );
  }
  if (
    !clientId ||
    !clientSecret ||
    /\s/.test(clientId) ||
    /\s/.test(clientSecret) ||
    PLACEHOLDER_RE.test(clientId) ||
    PLACEHOLDER_RE.test(clientSecret)
  )
    errors.push(
      "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are required. Nobody can sign in without them.",
    );
  else if (
    env.NODE_ENV !== "test" &&
    !clientId.endsWith(".apps.googleusercontent.com")
  )
    warnings.push(
      "GOOGLE_CLIENT_ID usually ends with .apps.googleusercontent.com. Verify it matches your Google Cloud Web OAuth client.",
    );
  if (
    env.DOMAIN &&
    url &&
    !localLoopback &&
    url.hostname.toLowerCase() !== env.DOMAIN.toLowerCase()
  )
    warnings.push(
      "DOMAIN (" +
        env.DOMAIN +
        ") does not match BASE_URL host (" +
        url.hostname +
        ").",
    );
  if (env.STRIPE_SECRET_KEY && !env.STRIPE_WEBHOOK_SECRET)
    errors.push(
      "STRIPE_WEBHOOK_SECRET is required with STRIPE_SECRET_KEY, or payments may not be delivered.",
    );
  const onepayParts = [
    env.ONEPAY_APP_ID,
    env.ONEPAY_APP_TOKEN,
    env.ONEPAY_HASH_SALT,
  ].map((v) => String(v || "").trim());
  const onepayAny = onepayParts.some(Boolean);
  const onepayAll = onepayParts.every(
    (v) => v && !/\s/.test(v) && !PLACEHOLDER_RE.test(v),
  );
  if (onepayAny && !onepayAll)
    errors.push(
      "ONEPAY_APP_ID, ONEPAY_APP_TOKEN and ONEPAY_HASH_SALT must all be set together with valid values.",
    );
  const onepayCurrency = String(env.ONEPAY_CURRENCY || "USD")
    .trim()
    .toUpperCase();
  if (onepayAny && !["USD", "LKR"].includes(onepayCurrency))
    errors.push("ONEPAY_CURRENCY must be USD or LKR.");
  if (
    onepayAny &&
    onepayCurrency === "LKR" &&
    !(Number(env.ONEPAY_LKR_RATE) > 0)
  )
    errors.push(
      "ONEPAY_LKR_RATE must be a positive exchange rate when ONEPAY_CURRENCY=LKR.",
    );
  if (
    env.MAIL_ENCRYPTION_KEY &&
    Buffer.from(env.MAIL_ENCRYPTION_KEY, "base64").length !== 32
  )
    errors.push("MAIL_ENCRYPTION_KEY must be 32 random bytes in base64.");
  if (env.TRUST_PROXY && !/^[1-9]$/.test(env.TRUST_PROXY))
    errors.push("TRUST_PROXY must be the number of proxies, for example 1.");
  if (!env.TRUST_PROXY && !localLoopback)
    warnings.push(
      "TRUST_PROXY is not set. Behind a proxy, all visitors would share one rate limit.",
    );
  if (!env.STRIPE_SECRET_KEY && !onepayAll)
    warnings.push(
      "No payment gateway is configured (OnePay or Stripe). The free trial works, resume downloads are free, and nobody can buy a plan.",
    );
  if (
    !env.PRIVACY_OPERATOR ||
    !env.PRIVACY_ADDRESS ||
    !env.PRIVACY_EMAIL ||
    !env.PRIVACY_HOSTING
  )
    warnings.push(
      "Set PRIVACY_OPERATOR, PRIVACY_ADDRESS, PRIVACY_EMAIL and PRIVACY_HOSTING. The legal pages are incomplete.",
    );
  const adminRaw = String(env.ADMIN_EMAILS || "").trim();
  if (adminRaw) {
    const bad = adminRaw
      .split(/[,;\s]+/)
      .map((s) => s.trim())
      .filter((s) => s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
    if (bad.length)
      warnings.push(
        "ADMIN_EMAILS contains invalid email address(es): " + bad.join(", "),
      );
  }
  return { errors, warnings };
}
