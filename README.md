# Bentley Discord Client

A Discord-style browser client for managing Discord bot accounts through one Cloudflare Worker.

## Simple Cloudflare setup

The website is hosted on GitHub Pages. The existing Worker handles login, bot selection, Discord REST requests, and Gateway connections. Bot tokens never go into GitHub or the browser.

There are only **two Worker Secrets**:
- `SESSION_SECRET`: already generated for this Worker. Leave it alone.
- `APP_CONFIG`: the only secret you need to edit. It contains your login password and all bot entries.

In Cloudflare, open **Workers & Pages → bentley-discord-rest-bridge → Settings → Variables and Secrets**. Add a Secret named exactly `APP_CONFIG`.

Paste this plain-text format as its value (replace the example values):

```text
password=choose-your-login-password
123456789012345678|My Bot|paste-the-bot-token-here
987654321098765432|Another Bot|paste-that-bot-token-here
```

The first line sets the website login password. Each additional line is one bot:
`APPLICATION_ID|Bot Name|BOT_TOKEN`

The application ID is the bot's numeric ID from Discord Developer Portal → your application → General Information. The token comes from that application's Bot page.

To add another bot later, edit the same `APP_CONFIG` secret and add one more line. You do not create a bot registry, separate token secrets, or JSON. Save the secret, then reload the website.

Do not paste bot tokens into ChatGPT, GitHub, or the website. Keep the `APP_CONFIG` value private.

## Session behavior

After login, the Worker issues a signed session that expires after eight hours. The browser keeps the session in memory, so a page refresh requires signing in again.

## Security

Use a strong, unique login password and protect your Cloudflare account. The signed session is a bearer credential while valid. The GitHub Pages origin restriction is a browser CORS control, not authentication by itself; protected Worker endpoints also require a valid signed session.
