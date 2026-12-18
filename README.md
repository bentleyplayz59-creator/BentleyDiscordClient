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

1. Install Node.js in Termux if it is not already available: `pkg install nodejs-lts`.
2. Download `bridge/server.mjs` from this repository to your device.
3. Run it with `node server.mjs` and leave that Termux session running while using the client.
4. In the client Preferences, keep the bridge address as `http://127.0.0.1:8787` and select **Test local bridge**.
5. If Chrome asks, allow loopback-network access for the GitHub Pages site.

The bridge makes outbound HTTPS requests directly to Discord. It is local-only; it is not a Cloudflare Worker, public proxy, or additional hosted service. Do not expose its port on your Wi-Fi network.

## Discord limitations
Access depends on each bot's server membership, permissions, Gateway intents, and Discord API support. To load a complete server member list, enable Server Members Intent in the Discord Developer Portal and in this client's Preferences. Message Content Intent is optional and must also be enabled in both places if message text is needed. Message Content Intent may need to be enabled in the Discord Developer Portal. Bot accounts are separate from ordinary user accounts and cannot access features reserved for user accounts.

Bots do not have a general-purpose DM inbox. Select a server member in the member list to open a DM; the client stores opened conversations locally. Full member lookup is enabled by default in the client and requires Discord's privileged Server Members intent to be enabled in the Developer Portal. Features not exposed to bots by Discord cannot be provided here.

## Deploy
In repository Settings → Pages, choose GitHub Actions as the deployment source. The workflow publishes the repository root. GitHub Pages is static hosting; no secrets or bot tokens belong in the repository or workflow.