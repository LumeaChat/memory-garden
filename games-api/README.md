# Mystic Games accounts

The account flow is implemented on the isolated feature branch. GitHub Pages keeps the approved design preview and its disabled credential fields. The account screens activate only when a same-origin `/games-api/health` endpoint confirms staging mode, and explicitly skip this check on GitHub Pages. The registered games list comes from the signed-in player’s library. Each free game can be added once. Checkout remains unavailable. Game saves stay in the browser.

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

The focused automated tests use SQLite and fake mail. PostgreSQL was unavailable in the test environment. No cross-device progress, currency ledger, referral rewards, payment entitlement, or live commerce is included.
