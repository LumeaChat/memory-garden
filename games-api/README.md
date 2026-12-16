# Mystic Games accounts

The account flow is implemented on the isolated feature branch. GitHub Pages keeps the approved design preview and its disabled credential fields. The account screens activate only when a same-origin `/games-api/health` endpoint confirms staging mode, and explicitly skip this check on GitHub Pages. The registered games list comes from the signed-in player’s library. Each free game can be added once. Checkout remains unavailable. Staging My Games opens the account-bound save flow described below.

## Local verification

Use Python 3.11 or newer from the repository root.

```sh
python3 -m venv .venv
.venv/bin/pip install -r games-api/requirements.txt
.venv/bin/python -m pytest -q games-api/test_accounts.py
```

The browser test starts a temporary loopback HTTP server, creates a disposable SQLite database, injects a fake mail sink, and stops the server on exit. Install Playwright and its Chromium browser separately, then point the test at that installation. Set `MYSTIC_TEST_CHROMIUM` only when using an existing Chromium binary.

```sh
MYSTIC_TEST_PLAYWRIGHT=/absolute/path/to/node_modules/playwright \
  .venv/bin/python -m pytest -q -s games-api/test_browser.py
```

Use a complete checkout containing `platform-preview` and `preview-500` for the browser test. The loopback test cookie omits Secure so plain HTTP can run locally. HTTPS uses a host-only `__Host-mystic_session` cookie with Secure, HttpOnly, SameSite=Lax and Path=/.

## Staging configuration and launch gates

- Use a separate PostgreSQL database and dedicated Mystic Games runtime and migration credentials. The app does not read `DATABASE_URL`. Configure `MYSTIC_DATABASE_URL` for operator commands and pass this dedicated URL to `create_app` from the staging host’s factory. Use a distinct database name, restricted roles, and TLS as supplied by the provider. Keep practitioner credentials and data out of the service.
- Serve the approved platform and selected game paths on a single HTTPS staging origin. Mount `create_app(database_url, origin, send_mail)` under `/games-api`, with the exact canonical HTTPS origin such as `https://games-staging.example.com`. Serve `/platform-preview/` and `/preview-500/` on that same origin. Restrict staging access. No shared cross-domain cookies or frontend secrets are needed.
- The factory requires an injected mail adapter. Use a private staging sink for disposable addresses and configure a bounded send timeout. There is no live mail adapter in this branch. Registration and recovery acknowledge requests generically even if delivery fails, and resend issues a new verification link. Mail goes out after the database commit and after the response. The current staging process has no durable job queue, so interrupted delivery can be retried through resend or recovery. Keep link fragments and credentials out of proxy, analytics and error logs.
- The API uses the ASGI peer address and ignores raw forwarding headers. Keep proxy header parsing disabled unless the ingress is private, strips incoming forwarding headers, supplies the observed client address, and the application server has an explicit trusted-proxy IP list. Check the resulting peer address on the exact staging topology before enabling traffic. The database enforces fixed-window per-peer and global limits, plus per-identity limits, even when candidate accounts are missing. Budget for hashing and isolate the service from practitioner traffic. Apply a small request body limit at ingress.
- Run `cd games-api && python migrate.py upgrade` as a deployment step using the migration role. The versioned migrations adopt the existing foundation tables and add durable rate limits. Application startup does not create tables for PostgreSQL. Run `python migrate.py cleanup` periodically with restricted maintenance credentials to remove expired sessions, links, and rate-limit buckets. Verify migrations, cleanup, backups, restore, and concurrent reset/sign-in on the chosen PostgreSQL environment before inviting testers.
- Existing Render capacity is unconfirmed. This branch has no verified Render service or database allocation. Sharing an existing database cluster would require an approved separate database and roles, sufficient memory/disk/connections, and separately reviewed backup and access boundaries. A separate service or database may require an additional paid plan. Confirm the current workspace plan, existing service quotas, account ownership, and current provider pricing before provisioning anything. No service, DNS, paid hosting, mail delivery, or billing was enabled.
- Before launch, publish final terms and a privacy notice explaining account email, credential hashes, library data, limited abuse-prevention records, and data retention. Provide a verified account-deletion request flow that revokes sessions and deletes library ownership, account and tokens, with a documented backup expiration schedule. Review email verification and reset expiry, support recovery, and access controls before using real player data. These are launch gates, not features of the public design preview.

The focused automated tests use SQLite and fake mail. PostgreSQL was unavailable in the test environment. The scope excludes a currency ledger, referral rewards, payment entitlement, and live commerce.

## Cross-device saves in staging

Open an owned game using **Play** in staging My Games. The game verifies that session and game registration before reading any account save. The stock preview and developer area keep their original, independent storage. Each account/game uses an opaque player ID and its own browser journal. Web Locks limits each browser profile to one active writer tab per account/game. A signed-in game can keep recording checkpoints through network loss. A fresh game page needs an online session check before it opens any account data.

Run the account and save API checks and the two mobile Chromium flows together:

```sh
MYSTIC_TEST_PLAYWRIGHT=/absolute/path/to/node_modules/playwright \
  .venv/bin/python -m pytest -q -s games-api
```

The save flows use separate browser contexts with a shared disposable account and a second account in the first browser. The browser fixtures use private fake mail. The API tests use SQLite and exercise authorization, revision contention, replay and validation. Apply migration 3 with `python migrate.py upgrade` before using PostgreSQL staging. PostgreSQL and hosted HTTPS require runtime verification.

### Snapshot format and recovery

- `GET /games-api/saves/{game}` returns the authenticated player's opaque identifier, revision, last accepted mutation, session expiry, and snapshot. `POST` takes the expected player, prior revision, stable mutation ID and snapshot. The database row belongs to the verified and registered player/game. Under the player lock, a stale revision is rejected, and an exact retry of the latest accepted mutation returns its original revision.
- The version 1 snapshot is a contiguous Tree of Life completion boundary from 0 to 100 and at most one unfinished round per accessible level. Memory carries mode, deck, matched and opened positions, moves, peek state and clock. Treasures carries difficulty, board, move budget, selection, and bounded undo history. Completed rounds are removed in the same revision that records completion. Collectible identities use the existing fixed order and are derived from supported milestones.
- Writes are capped at 512 KiB, with schema, level and game-specific bounds. Reads and writes each have fixed hourly limits of 480 per player, 2,400 per peer and 12,000 sitewide. Checkpoints write to the local journal immediately and upload at most once per 10-second checkpoint interval during normal play. Completion and Save & exit request an immediate upload. Retries reuse their mutation ID after an interrupted response.
- Conflicts pause account play and retain unsynced data for that player and game. Choosing **Load cloud save** with confirmation keeps a separate local backup and then loads the server version. The backup has no automatic upload or replay path. A stale device cannot overwrite a completed game's newer revision. Closing the page preserves the pending journal. Clear site data only after pending changes are synced.
- Progress and collectible milestones are provisional staging data. Snapshots contain no spendable coins, crystals, record bonuses, reward receipts, payments, unlocks, or entitlements. In account mode the free cap remains 100 and the wallet stays empty. Full reward and purchase portability depends on a separate server-authoritative ledger.
- Legacy and preview saves stay in their original keys. Any future migration needs explicit account confirmation, origin and schema checks, and a policy for conflicting progress. Importing developer fixtures or treating legacy balances and entitlements as authoritative would violate those boundaries. Account deletion must include that player's cloud rows and retention policy for isolated staging browser backups.
