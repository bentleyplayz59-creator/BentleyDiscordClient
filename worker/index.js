const ORIGIN = "https://bentleyplayz59-creator.github.io";
const DISCORD_API = "https://discord.com/api/v10";
const MAX_BODY_BYTES = 100_000;

function json(data, status, origin) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Vary": "Origin"
  };
  if (origin === ORIGIN) {
    headers["Access-Control-Allow-Origin"] = ORIGIN;
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type, X-Bot-Token";
    headers["Access-Control-Max-Age"] = "600";
  }
  return new Response(JSON.stringify(data), { status: status || 200, headers });
}

function allowedRoute(method, pathname) {
  if (method === "GET" && pathname === "/discord/users/@me") return true;
  if (method === "GET" && pathname === "/discord/users/@me/channels") return true;
  if (method === "GET" && /^\/discord\/guilds\/\d{17,20}$/.test(pathname)) return true;
  if (method === "GET" && /^\/discord\/guilds\/\d{17,20}\/channels$/.test(pathname)) return true;
  if (method === "GET" && /^\/discord\/channels\/\d{17,20}\/messages$/.test(pathname)) return true;
  if (method === "POST" && /^\/discord\/channels\/\d{17,20}\/messages$/.test(pathname)) return true;
  if (method === "POST" && /^\/discord\/channels\/\d{17,20}\/threads$/.test(pathname)) return true;
  if (method === "POST" && /^\/discord\/webhooks\/\d{17,20}\/[A-Za-z0-9._-]+$/.test(pathname)) return true;
  if (method === "POST" && pathname === "/discord/users/@me/channels") return true;
  return false;
}

export default {
  async fetch(request) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);

    if (origin && origin !== ORIGIN) {
      return json({ error: "Origin not allowed." }, 403, origin);
    }

    if (request.method === "OPTIONS") {
      if (origin !== ORIGIN) return json({ error: "Origin not allowed." }, 403, origin);
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": ORIGIN,
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, X-Bot-Token",
          "Access-Control-Max-Age": "600",
          "Vary": "Origin"
        }
      });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: "Bentley Discord REST Worker" }, 200, origin);
    }

    if (origin !== ORIGIN) {
      return json({ error: "Requests must come from the Bentley Discord Client website." }, 403, origin);
    }

    if (!allowedRoute(request.method, url.pathname)) {
      return json({ error: "This Discord API route is not enabled." }, 404, origin);
    }

    const webhookRoute = request.method === "POST" && /^\/discord\/webhooks\/\d{17,20}\/[A-Za-z0-9._-]+$/.test(url.pathname);
    const token = request.headers.get("X-Bot-Token") || "";
    if (!webhookRoute && (token.length < 20 || token.length > 256 || /\s/.test(token))) {
      return json({ error: "A valid bot token header is required." }, 401, origin);
    }

    let body;
    if (request.method === "POST") {
      const length = Number(request.headers.get("Content-Length") || 0);
      if (length > MAX_BODY_BYTES) return json({ error: "Request body is too large." }, 413, origin);
      const raw = await request.text();
      if (raw.length > MAX_BODY_BYTES) return json({ error: "Request body is too large." }, 413, origin);
      try {
        body = JSON.stringify(JSON.parse(raw));
      } catch {
        return json({ error: "Request body must be valid JSON." }, 400, origin);
      }
    }

    try {
      const upstream = await fetch(DISCORD_API + url.pathname.slice("/discord".length) + url.search, {
        method: request.method,
        headers: {
          ...(!webhookRoute ? { "Authorization": "Bot " + token } : {}),
          ...(body === undefined ? {} : { "Content-Type": "application/json" })
        },
        ...(body === undefined ? {} : { body }),
        signal: AbortSignal.timeout(20_000)
      });

      const headers = new Headers({
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Vary": "Origin",
        "Access-Control-Allow-Origin": ORIGIN
      });
      const contentType = upstream.headers.get("Content-Type");
      if (contentType) headers.set("Content-Type", contentType);
      for (const name of ["Retry-After", "X-RateLimit-Limit", "X-RateLimit-Remaining", "X-RateLimit-Reset-After", "X-RateLimit-Bucket", "X-RateLimit-Global"]) {
        const value = upstream.headers.get(name);
        if (value) headers.set(name, value);
      }
      return new Response(upstream.body, { status: upstream.status, headers });
    } catch {
      return json({ error: "The Cloudflare Worker could not reach Discord. Try again shortly." }, 502, origin);
    }
  }
};
