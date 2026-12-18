# Bentley Discord Client

A Discord-inspired browser client for managing multiple Discord bot accounts.

## Initial features
- Encrypted local bot vault using PBKDF2 and AES-GCM through Web Crypto.
- Encrypted bot tokens stored in browser IndexedDB; master password is not stored.
- Multiple saved bot profiles and quick switching.
- Discord-style server, channel, DM, and message interface.
- Discord REST API helpers for channel history, sending messages, and paginated server-member lookup when the Server Members privileged intent is enabled.
- Gateway connection foundation for live message events and presence.
- Visual embed composer and raw JSON embed editor.
- Responsive desktop and mobile layout.
- GitHub Pages deployment workflow.

## Security
Tokens are encrypted before being saved in IndexedDB. The encryption key is derived from the master password. Decrypted tokens exist in browser memory while the vault is unlocked. This protects data at rest but cannot protect against a compromised browser, malicious site update, browser extension, or script executing on the page. Use only bots you own or are authorized to manage. Never commit bot tokens to this repository. Lock the vault when finished.

If the master password is lost, encrypted tokens cannot be recovered. Clearing site data deletes the vault.

## Local REST bridge (Android / Termux)

GitHub Pages cannot run a private server-side API proxy. This repository includes a small Node.js bridge for Termux so the browser can perform Discord REST requests without another hosting provider. The bridge binds only to `127.0.0.1`, accepts browser requests only from this GitHub Pages origin, exposes only the Discord routes this client needs, and does not save or log bot tokens. The encrypted vault remains in browser IndexedDB.

1. In Termux, run this combined setup command. It installs Node.js only if it is missing, downloads the bridge, and starts it:
   ```sh
   if ! command -v node >/dev/null 2>&1; then pkg install nodejs-lts; fi
   mkdir -p "$HOME/bentley-discord-bridge"
   curl -fL "https://raw.githubusercontent.com/bentleyplayz59-creator/BentleyDiscordClient/main/bridge/server.mjs" -o "$HOME/bentley-discord-bridge/server.mjs"
   node "$HOME/bentley-discord-bridge/server.mjs"
   ```
2. Leave that Termux session running while using the client.
3. In the client Preferences, keep the bridge address as `http://127.0.0.1:8787` and select **Test local bridge**.
4. If Chrome asks, allow loopback-network access for the GitHub Pages site.

The bridge makes outbound HTTPS requests directly to Discord. It is local-only; it is not a Cloudflare Worker, public proxy, or additional hosted service. Do not expose its port on your Wi-Fi network.

## Discord limitations
Access depends on each bot's server membership, permissions, Gateway intents, and Discord API support. To load a complete server member list, enable Server Members Intent in the Discord Developer Portal and in this client's Preferences. Message Content Intent is optional and must also be enabled in both places if message text is needed. Message Content Intent may need to be enabled in the Discord Developer Portal. Bot accounts are separate from ordinary user accounts and cannot access features reserved for user accounts.

The DM sidebar now requests the bot account's existing private channels from Discord using GET /users/@me/channels and replaces its local cache with the returned DM and group-DM channels. It also records new DM channel events while connected. The refresh button performs a network sync; it no longer just redraws local storage. Discord's public bot documentation does not clearly guarantee this listing endpoint for bot tokens, so if Discord rejects it, the client will show the API error rather than pretending a local list is synchronized. Opening a new DM remains a separate, individual action; do not bulk-create DMs with every server member. Discord warns against using the create-DM endpoint to DM everyone and may rate-limit or block rapid creation. Full member lookup requires Discord's privileged Server Members intent to be enabled in the Developer Portal.

## Deploy
In repository Settings → Pages, choose GitHub Actions as the deployment source. The workflow publishes the repository root. GitHub Pages is static hosting; no secrets or bot tokens belong in the repository or workflow.