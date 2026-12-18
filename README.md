# Bentley Discord Client

A Discord-style browser client for managing multiple Discord bot accounts through one Cloudflare Worker.

## Architecture

- GitHub Pages hosts the frontend.
- The existing Cloudflare Worker handles login, bot selection, Discord REST requests, and the Discord Gateway WebSocket.
- The master password and every bot token are stored as Cloudflare Worker Secrets.
- The browser receives only a short-lived signed session and public bot profile details. Bot tokens are never sent to the frontend.
- No Google service, Workers KV, D1, Cloudflare Access, local token vault, or Termux server is used.

## Worker Secrets

Worker name: `bentley-discord-rest-bridge`

Configure these secrets under Cloudflare Dashboard → Workers & Pages → bentley-discord-rest-bridge → Settings → Variables and Secrets.

Required:
- `MASTER_PASSWORD` — the password used on the website's login screen.
- `SESSION_SECRET` — a long random signing secret. (Generated separately for this Worker.)
- `BOT_REGISTRY` — JSON array describing the bot profiles. Start with `[]`.

For every bot, add a separate secret named `BOT_TOKEN_<APPLICATION_ID>`. Replace `<APPLICATION_ID>` with that bot's numeric Discord application/user ID.

Then set `BOT_REGISTRY` to a JSON array like:

```json
[
  {
    "id": "123456789012345678",
    "name": "My Bot",
    "tokenSecret": "BOT_TOKEN_123456789012345678"
  }
]
```

When adding another bot, add its `BOT_TOKEN_<APPLICATION_ID>` secret and update the `BOT_REGISTRY` secret to include its entry. The token value itself is entered only in Cloudflare Secrets, never in this repository or the website.

The Worker reads secret bindings by their configured names. It returns only each bot's ID and display name to the browser. The Discord REST API and Gateway connection both use the token inside the Worker.

## Login and sessions

The login endpoint checks `MASTER_PASSWORD` and issues an HMAC-signed session that expires after eight hours. The browser keeps the session in memory; refreshing the page requires signing in again. Logging out clears the browser's session.

## Security notes

Use a strong, unique master password and keep access to your Cloudflare account protected. The signed session is a bearer credential while valid. The GitHub Pages origin restriction is a browser CORS control, not authentication by itself; the Worker separately requires a valid signed session for protected endpoints. Do not share the master password or bot tokens.

## Deploy

GitHub Pages uses the repository's Actions workflow. The Worker source is `worker/index.js`; the deployed Worker must be updated when that source changes.
