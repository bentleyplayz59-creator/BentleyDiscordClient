import http from "node:http";

const HOST = "127.0.0.1";
const PORT = 8787;
const ALLOWED_ORIGIN = "https://bentleyplayz59-creator.github.io";
const API = "https://discord.com/api/v10";
const MAX_BODY = 100_000;

function send(res, status, data, origin) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Vary": "Origin"
  };
  if (origin === ALLOWED_ORIGIN) {
    headers["Access-Control-Allow-Origin"] = ALLOWED_ORIGIN;
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type, X-Bot-Token";
    headers["Access-Control-Max-Age"] = "600";
  }
  res.writeHead(status, headers);
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > MAX_BODY) {
        reject(new Error("Request body is too large."));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body) return resolve(undefined);
      try { resolve(JSON.parse(body)); }
      catch { reject(new Error("Request body must be valid JSON.")); }
    });
    req.on("error", reject);
  });
}

function allowedRoute(method, pathname) {
  if (method === "GET" && pathname === "/discord/users/@me") return true;
  if (method === "GET" && pathname === "/discord/users/@me/channels") return true;
  if (method === "GET" && /^\/discord\/guilds\/\d{17,20}$/.test(pathname)) return true;
  if (method === "GET" && /^\/discord\/guilds\/\d{17,20}\/members\/\d{17,20}$/.test(pathname)) return true;
  if (method === "GET" && /^\/discord\/guilds\/\d{17,20}\/channels$/.test(pathname)) return true;
  if (method === "GET" && /^\/discord\/channels\/\d{17,20}\/messages$/.test(pathname)) return true;
  if (method === "POST" && /^\/discord\/channels\/\d{17,20}\/messages$/.test(pathname)) return true;
  if (method === "POST" && pathname === "/discord/users/@me/channels") return true;
  return false;
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || "";
  const host = req.headers.host || "";
  if (host !== HOST + ":" + PORT) return send(res, 403, { error: "Unexpected Host header." }, origin);
  if (origin && origin !== ALLOWED_ORIGIN) return send(res, 403, { error: "Origin not allowed." }, origin);

  const url = new URL(req.url || "/", "http://" + HOST + ":" + PORT);
  if (req.method === "OPTIONS") {
    if (origin !== ALLOWED_ORIGIN) return send(res, 403, { error: "Origin not allowed." }, origin);
    res.writeHead(204, {
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Bot-Token",
      "Access-Control-Max-Age": "600",
      "Vary": "Origin"
    });
    return res.end();
  }
  if (req.method === "GET" && url.pathname === "/health") {
    return send(res, 200, { ok: true, service: "Bentley Discord local bridge" }, origin);
  }
  if (!allowedRoute(req.method, url.pathname)) {
    return send(res, 404, { error: "This route is not available through the local bridge." }, origin);
  }

  const token = req.headers["x-bot-token"];
  if (typeof token !== "string" || token.length < 20 || token.length > 256 || /\s/.test(token)) {
    return send(res, 401, { error: "A valid bot token header is required." }, origin);
  }

  let body;
  try {
    if (req.method === "POST") body = await readBody(req);
    const upstream = await fetch(API + url.pathname.replace(/^\/discord/, "") + url.search, {
      method: req.method,
      headers: {
        "Authorization": "Bot " + token,
        ...(body === undefined ? {} : { "Content-Type": "application/json" })
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(20000)
    });
    const text = await upstream.text();
    res.writeHead(upstream.status, {
      "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...(origin === ALLOWED_ORIGIN ? {
        "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
        "Vary": "Origin"
      } : {})
    });
    res.end(text);
  } catch (error) {
    if (!res.headersSent) send(res, 502, { error: error.message || "Discord request failed." }, origin);
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  console.log("Bentley Discord local REST bridge listening on http://" + HOST + ":" + PORT);
  console.log("Allowed browser origin: " + ALLOWED_ORIGIN);
  console.log("Keep this Termux session running while using the client.");
});
