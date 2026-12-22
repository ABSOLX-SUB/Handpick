const root = "https://api.linkedin.com";
const oauth = "https://www.linkedin.com/oauth/v2/";
const timeout = () => AbortSignal.timeout(15000);

// Self-serve sharing uses the member endpoint. Company Pages require additional
// Community Management permissions and a supported, versioned REST API.
export function linkedInProvider(env, base, request = fetch) {
  const {
    LINKEDIN_CLIENT_ID: client_id,
    LINKEDIN_CLIENT_SECRET: client_secret,
    LINKEDIN_PAGES_VERSION: version,
  } = env;
  const callback = base + "/api/linkedin/callback";
  const pages = Boolean(version);
  const scopes = ["openid", "profile", "w_member_social"];
  if (pages) scopes.push("r_organization_admin", "w_organization_social");
  const ready = Boolean(
    client_id &&
    client_secret &&
    base.startsWith("https://") &&
    (!pages || /^\d{6}$/.test(version)),
  );

  function authorization(state) {
    return (
      oauth +
      "authorization?" +
      new URLSearchParams({
        client_id,
        redirect_uri: callback,
        response_type: "code",
        state,
        scope: scopes.join(" "),
      })
    );
  }
  function headers(token, rest = false) {
    return {
      Authorization: "Bearer " + token,
      "X-Restli-Protocol-Version": "2.0.0",
      ...(rest && { "Linkedin-Version": version }),
    };
  }
  async function read(path, token) {
    const response = await request(root + path, {
      headers: headers(token, path.startsWith("/rest/")),
      signal: timeout(),
      redirect: "error",
    });
    if (!response.ok) throw Error("LinkedIn account lookup failed.");
    return response.json();
  }
  async function organizations(token) {
    const data = await read(
      "/rest/organizationAcls?q=roleAssignee&state=APPROVED&count=100",
      token,
    );
    const ids = new Set(
      data.elements
        .filter(
          (row) =>
            row.state === "APPROVED" &&
            ["ADMINISTRATOR", "CONTENT_ADMINISTRATOR"].includes(row.role) &&
            /^urn:li:organization:\d+$/.test(row.organization),
        )
        .map((row) => row.organization),
    );
    return Promise.all(
      [...ids].map(async (urn) => {
        const id = urn.split(":").pop();
        const page = await read("/rest/organizations/" + id, token).catch(
          () => null,
        );
        return { urn, name: page?.localizedName || "Company Page " + id };
      }),
    );
  }
  async function exchange(code) {
    const result = await request(oauth + "accessToken", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: callback,
        client_id,
        client_secret,
      }),
      signal: timeout(),
      redirect: "error",
    });
    if (!result.ok) throw Error("LinkedIn sign-in failed.");
    const { access_token: token, expires_in: seconds } = await result.json();
    if (
      typeof token !== "string" ||
      !token ||
      !Number.isSafeInteger(seconds) ||
      seconds < 60
    )
      throw Error("Invalid access grant.");
    const expires = Date.now() + seconds * 1000;
    const { sub, name } = await read("/v2/userinfo", token);
    if (typeof sub !== "string" || !/^[\w-]{1,255}$/.test(sub))
      throw Error("Missing member identity.");
    const member = "urn:li:person:" + sub;
    const targets = [{ urn: member, name: name || "My LinkedIn profile" }];
    if (pages) targets.push(...(await organizations(token)));
    return { member, targets, token, expires };
  }

  async function publish(token, author, text) {
    const org = author.startsWith("urn:li:organization:");
    if (org && !pages)
      return {
        state: "failed",
        detail: "Page publishing is disabled. Reconnect LinkedIn.",
      };
    const body = org
      ? {
          author,
          commentary: text.replace(/[\\|{}@[\]()<>*~_]/g, "\\$&"),
          lifecycleState: "PUBLISHED",
          visibility: "PUBLIC",
          distribution: {
            feedDistribution: "MAIN_FEED",
            targetEntities: [],
            thirdPartyDistributionChannels: [],
          },
          isReshareDisabledByAuthor: false,
        }
      : {
          author,
          lifecycleState: "PUBLISHED",
          specificContent: {
            "com.linkedin.ugc.ShareContent": {
              shareCommentary: { text },
              shareMediaCategory: "NONE",
            },
          },
          visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
        };
    const response = await request(
      root + (org ? "/rest/posts" : "/v2/ugcPosts"),
      {
        method: "POST",
        headers: { ...headers(token, org), "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: timeout(),
        redirect: "error",
      },
    );
    if (response.status === 201) {
      const urn = response.headers.get("x-restli-id") || "";
      return {
        state: "published",
        remote: /^urn:li:(share|ugcPost|activity):\d+$/.test(urn)
          ? "https://www.linkedin.com/feed/update/" + urn + "/"
          : null,
      };
    }
    if ([401, 403].includes(response.status))
      return {
        state: "failed",
        detail:
          "LinkedIn denied access. Reconnect and check posting permissions.",
      };
    if (response.status === 429)
      return {
        state: "failed",
        detail: "LinkedIn’s posting limit was reached. Try again later.",
      };
    if ([400, 422].includes(response.status))
      return {
        state: "failed",
        detail:
          "LinkedIn declined the post. Check for duplicates or edit the wording.",
      };
    // A lost response may mean LinkedIn already published the post.
    throw Error("Publication could not be confirmed.");
  }
  return { ready, authorization, exchange, publish };
}
