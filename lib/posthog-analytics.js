const DASHBOARD_TIME_ZONE = "America/Toronto";
const TRACKED_HOSTS = ["bardata.app", "www.bardata.app"];

const RECENT_VIEWS = 2000;

const REQUIRED_SERVER_ENV = [
  "POSTHOG_PERSONAL_API_KEY",
  "POSTHOG_PROJECT_ID",
];

function getPrivateApiHost() {
  if (process.env.POSTHOG_API_HOST) {
    return process.env.POSTHOG_API_HOST.replace(/\/$/, "");
  }

  const ingestionHost = process.env.NEXT_PUBLIC_POSTHOG_HOST || "";

  return ingestionHost
    .replace("https://us.i.posthog.com", "https://us.posthog.com")
    .replace("https://eu.i.posthog.com", "https://eu.posthog.com")
    .replace(/\/$/, "");
}

function getMissingEnvironmentVariables() {
  const required = [
    "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN",
    "NEXT_PUBLIC_POSTHOG_HOST",
    ...REQUIRED_SERVER_ENV,
  ];

  return required.filter((name) => !process.env[name]);
}

function trackedHostFilter() {
  return TRACKED_HOSTS.map((host) => `'${host}'`).join(", ");
}

async function runHogQl(query, name) {
  const apiHost = getPrivateApiHost();
  const projectId = process.env.POSTHOG_PROJECT_ID;
  const personalApiKey = process.env.POSTHOG_PERSONAL_API_KEY;

  const response = await fetch(
    `${apiHost}/api/projects/${encodeURIComponent(projectId)}/query/`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${personalApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: {
          kind: "HogQLQuery",
          query,
        },
        name,
      }),
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new Error(`PostHog query failed with status ${response.status}.`);
  }

  const payload = await response.json();
  return Array.isArray(payload.results) ? payload.results : [];
}

function dateKey(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DASHBOARD_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getNinetyDayKeys() {
  const keys = [];
  const now = new Date();

  for (let daysAgo = 89; daysAgo >= 0; daysAgo -= 1) {
    const day = new Date(now);
    day.setUTCDate(day.getUTCDate() - daysAgo);
    keys.push(dateKey(day));
  }

  return keys;
}

function normalizeDailyRows(rows) {
  const byDate = new Map(
    rows.map(([date, pageviews, visitors]) => [
      String(date),
      {
        date: String(date),
        pageviews: Number(pageviews) || 0,
        visitors: Number(visitors) || 0,
      },
    ])
  );

  return getNinetyDayKeys().map(
    (date) => byDate.get(date) || { date, pageviews: 0, visitors: 0 }
  );
}

function clockTime(date) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: DASHBOARD_TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
  }).format(date).replace(/\s/g, " ");
}

// PostHog leaves a property empty, or as the word "null", when it isn't known.
function known(value) {
  const text = String(value ?? "").trim();
  return text === "null" || text === "None" ? "" : text;
}

function pageName(pathname) {
  const path = known(pathname).replace(/\/+$/, "") || "/";
  return { "/": "Generator", "/about": "About" }[path] || path;
}

const KNOWN_SOURCES = [
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)yahoo\./, "Yahoo"],
  [/(^|\.)github\.com$/, "GitHub"],
  [/(^|\.)(facebook\.com|fb\.com)$/, "Facebook"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, "LinkedIn"],
  [/(^|\.)reddit\.com$/, "Reddit"],
  [/^(t\.co|x\.com|twitter\.com)$/, "X"],
  [/(^|\.)(chatgpt\.com|openai\.com)$/, "ChatGPT"],
];

function sourceName(domain) {
  const name = known(domain).toLowerCase();
  if (!name || name === "$direct" || /(^|\.)bardata\.app$/.test(name)) return "Direct";
  return KNOWN_SOURCES.find(([pattern]) => pattern.test(name))?.[1] || name.replace(/^www\./, "");
}

function deviceName(device, operatingSystem) {
  const kind = known(device).toLowerCase();
  const system = known(operatingSystem);
  if (/^ios$/i.test(system)) return kind === "tablet" ? "iPad" : "iPhone";
  if (/^mac/i.test(system)) return "Mac";
  return system || { mobile: "Phone", tablet: "Tablet" }[kind] || "Unknown device";
}

// Rows of [day, name, page views, visitors], with matching names added together.
function mergeByName(rows, nameOf) {
  const merged = new Map();
  for (const [date, raw, pageviews, visitors] of rows) {
    const name = nameOf(raw);
    const key = `${date} ${name}`;
    const row = merged.get(key) || { date: String(date), name, pageviews: 0, visitors: 0 };
    row.pageviews += Number(pageviews) || 0;
    row.visitors += Number(visitors) || 0;
    merged.set(key, row);
  }
  return [...merged.values()];
}

// One line per visitor per day, showing when they arrived and from where.
function recentVisits(rows) {
  const visits = new Map();
  for (const [seconds, date, person, source, device, system, city, country] of rows) {
    // Rows run from newest to oldest, so the last one kept is the arrival.
    visits.set(`${date} ${person}`, {
      seconds: Number(seconds) || 0,
      date: String(date),
      source: sourceName(source),
      device: deviceName(device, system),
      place: [known(city), known(country)].filter(Boolean).join(", ") || "Unknown place",
    });
  }
  const recent = [...visits.values()]
    .sort((left, right) => right.seconds - left.seconds)
    .map(({ seconds, ...visit }) => ({ ...visit, time: clockTime(new Date(seconds * 1000)) }));

  // Older days have totals but no list when there were more views than we ask for.
  return { recent, recentFrom: rows.length < RECENT_VIEWS ? "" : String(rows.at(-1)[1]) };
}

export async function getAnalyticsData() {
  const missing = getMissingEnvironmentVariables();

  if (missing.length > 0) {
    return {
      configured: false,
      missing,
    };
  }

  const hosts = trackedHostFilter();

  const dailyQuery = `
    SELECT
      toString(toDate(toTimeZone(timestamp, '${DASHBOARD_TIME_ZONE}'))) AS day,
      count() AS pageviews,
      uniqExact(distinct_id) AS visitors
    FROM events
    WHERE event = '$pageview'
      AND timestamp >= now() - INTERVAL 90 DAY
      AND properties.$host IN (${hosts})
    GROUP BY day
    ORDER BY day ASC
    LIMIT 100
  `;

  const hourlyQuery = `
    SELECT
      toString(toDate(toTimeZone(timestamp, '${DASHBOARD_TIME_ZONE}'))) AS day,
      toHour(toTimeZone(timestamp, '${DASHBOARD_TIME_ZONE}')) AS hour,
      count() AS pageviews,
      uniqExact(distinct_id) AS visitors
    FROM events
    WHERE event = '$pageview'
      AND timestamp >= now() - INTERVAL 90 DAY
      AND properties.$host IN (${hosts})
    GROUP BY day, hour
    ORDER BY day DESC, hour ASC
    LIMIT 2500
  `;

  const pageQuery = `
    SELECT
      toString(toDate(toTimeZone(timestamp, '${DASHBOARD_TIME_ZONE}'))) AS day,
      if(empty(toString(properties.$pathname)), '/', toString(properties.$pathname)) AS pathname,
      count() AS pageviews,
      uniqExact(distinct_id) AS visitors
    FROM events
    WHERE event = '$pageview'
      AND timestamp >= now() - INTERVAL 90 DAY
      AND properties.$host IN (${hosts})
    GROUP BY day, pathname
    ORDER BY day DESC, pageviews DESC
    LIMIT 10000
  `;

  // Where a visitor first came from that day. Pages opened later in the same
  // visit point back at BarData, so they are not counted as a source.
  const sourceQuery = `
    SELECT day, source, sum(views) AS pageviews, count() AS visitors
    FROM (
      SELECT
        toString(toDate(toTimeZone(timestamp, '${DASHBOARD_TIME_ZONE}'))) AS day,
        distinct_id,
        argMin(toString(properties.$referring_domain), timestamp) AS source,
        count() AS views
      FROM events
      WHERE event = '$pageview'
        AND timestamp >= now() - INTERVAL 90 DAY
        AND properties.$host IN (${hosts})
      GROUP BY day, distinct_id
    )
    GROUP BY day, source
    ORDER BY day DESC, pageviews DESC
    LIMIT 10000
  `;

  const recentQuery = `
    SELECT
      toUnixTimestamp(timestamp) AS seconds,
      toString(toDate(toTimeZone(timestamp, '${DASHBOARD_TIME_ZONE}'))) AS day,
      distinct_id,
      toString(properties.$referring_domain) AS source,
      toString(properties.$device_type) AS device,
      toString(properties.$os) AS operating_system,
      toString(properties.$geoip_city_name) AS city,
      toString(properties.$geoip_country_name) AS country
    FROM events
    WHERE event = '$pageview'
      AND timestamp >= now() - INTERVAL 90 DAY
      AND properties.$host IN (${hosts})
    ORDER BY timestamp DESC
    LIMIT ${RECENT_VIEWS}
  `;

  try {
    const [dailyRows, hourlyRows, pageRows, recentRows, sourceRows] = await Promise.all([
      runHogQl(dailyQuery, "BarData 90-day visitors"),
      runHogQl(hourlyQuery, "BarData hourly traffic"),
      runHogQl(pageQuery, "BarData page performance by day"),
      runHogQl(recentQuery, "BarData enriched recent page visits"),
      // The rest of the page still works without this one.
      runHogQl(sourceQuery, "BarData traffic sources by day").catch((error) => {
        console.error("Traffic source query failed.", error);
        return null;
      }),
    ]);

    const counts = (pageviews, visitors) => ({
      pageviews: Number(pageviews) || 0,
      visitors: Number(visitors) || 0,
    });

    return {
      configured: true,
      daily: normalizeDailyRows(dailyRows),
      hourly: hourlyRows.map(([date, hour, pageviews, visitors]) => ({
        date: String(date),
        hour: Number(hour) || 0,
        ...counts(pageviews, visitors),
      })),
      pages: mergeByName(pageRows, pageName),
      sources: sourceRows && mergeByName(sourceRows, sourceName),
      ...recentVisits(recentRows),
      updatedAt: clockTime(new Date()),
    };
  } catch (error) {
    console.error("Analytics could not be loaded.", error);
    return { configured: true, failed: true };
  }
}
