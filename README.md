# Bentley Discord Client

A Discord-style browser client for managing Discord bot accounts through one Cloudflare Worker.

## Cloudflare setup

The website is hosted on GitHub Pages. The existing Worker handles login, bot selection, Discord REST requests, and Gateway connections. Bot tokens stay in the Worker Secret and are never sent to the browser.

There are only two Worker Secrets:
- `SESSION_SECRET`: already generated. Leave it alone.
- `APP_CONFIG`: the only secret you need to edit.

In Cloudflare, open **Workers & Pages → bentley-discord-rest-bridge → Settings → Variables and Secrets**. Create or edit the Secret named exactly `APP_CONFIG`.

Use this format:

```text
password=choose-your-login-password
Token 1|paste-the-first-bot-token-here
Token 2|paste-the-second-bot-token-here
Token 3|paste-the-third-bot-token-here
```

Each bot is one line: `Label|BOT_TOKEN`.

**You do not need to enter an Application ID or Client ID.** When the client loads the bot list, the Worker securely asks Discord who each token belongs to using that token. Discord returns the bot's ID and username, and the Worker uses the ID automatically. The label (such as `Token 1`) is what appears in the client.

To add another bot, add another line to the same `APP_CONFIG` secret. You do not need a bot registry, separate token secrets, or JSON. Save the secret, then reload the website.

If a bot does not appear, check that its token is correct and that it is a bot token from the Discord Developer Portal. Invalid tokens are not included in the bot list.

Do not paste bot tokens into ChatGPT, GitHub, or the website. Keep the `APP_CONFIG` value private.

## Session behavior

After login, the Worker issues a signed session that expires after eight hours. The browser keeps the session in memory, so a page refresh requires signing in again.

## Security

Use a strong, unique login password and protect your Cloudflare account. The signed session is a bearer credential while valid. The GitHub Pages origin restriction is a browser CORS control, not authentication by itself; protected Worker endpoints also require a valid signed session.
