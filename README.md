# Bentley Discord Client

A Discord-inspired browser client for managing multiple Discord bot accounts.

## Initial features
- Encrypted local bot vault using PBKDF2 and AES-GCM through Web Crypto.
- Encrypted bot tokens stored in browser IndexedDB; master password is not stored.
- Multiple saved bot profiles and quick switching.
- Discord-style server, channel, DM, and message interface.
- Discord REST API helpers for channel history and sending messages.
- Gateway connection foundation for live message events and presence.
- Visual embed composer and raw JSON embed editor.
- Responsive desktop and mobile layout.
- GitHub Pages deployment workflow.

## Security
Tokens are encrypted before being saved in IndexedDB. The encryption key is derived from the master password. Decrypted tokens exist in browser memory while the vault is unlocked. This protects data at rest but cannot protect against a compromised browser, malicious site update, browser extension, or script executing on the page. Use only bots you own or are authorized to manage. Never commit bot tokens to this repository. Lock the vault when finished.

If the master password is lost, encrypted tokens cannot be recovered. Clearing site data deletes the vault.

## Discord limitations
Access depends on each bot's server membership, permissions, Gateway intents, and Discord API support. Message Content Intent may need to be enabled in the Discord Developer Portal. Bot accounts are separate from ordinary user accounts and cannot access features reserved for user accounts.

This is an initial implementation. Browser-origin API requests and DM listing may be restricted by Discord's current API behavior and will need live testing. Features not exposed to bots by Discord cannot be provided here.

## Deploy
In repository Settings → Pages, choose GitHub Actions as the deployment source. The workflow publishes the repository root. GitHub Pages is static hosting; no secrets or bot tokens belong in the repository or workflow.