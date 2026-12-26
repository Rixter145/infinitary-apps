# Disconnected Claude accounts

A disconnected Claude account's id and settings are saved in `claude-signed-out.json` in the accounts folder, which an older build ignores (`docs/claude-client.md`, "Each Claude account's own folder").
It is a file of its own, so it needs no migration.
Without it, or with one that cannot be read, a login that signs in again is a new account.
