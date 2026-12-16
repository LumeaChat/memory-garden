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

## Verified play, rewards and spending in staging

Open an owned game using **Play** in staging My Games. The game verifies the session and library registration before opening the account save. Local previews and developer tools retain their original saves and economies. Account play keeps an isolated journal and a single writer tab per browser, player and game. Existing rounds can record actions offline. Issuing a new round and confirming a spend require a connection.

Verified modes are Classic Pairs and Memory Challenge, plus Easy, Medium and Hard Treasures. The staging mode selector disables Against the Clock. Its current clock pauses on the client for dialogs and hidden tabs, so the server cannot independently attest elapsed active time. The local timed mode stays available. A reward-enabled timed mode requires an approved server-verifiable timing model.

### Rules and validation

- Verified first completions earn one Memory coin or one, two or three Treasures coins by difficulty. Replays can improve the existing same-puzzle, same-mode record but award no completion coins. Only unassisted improvements earn a record crystal, at most one per level and mode. Peeks and Treasures undo mark the round as assisted.
- Every 25 first completions earns a crystal. Level 100 adds one bonus crystal. Policy includes two more at level 500, which free staging cannot reach. Cards retain the existing order and milestones at 25, 75, 150, 250, 375 and 500. Only Tree of Life levels 1–100 can be issued here.
- Spend five coins for an extra peek in an eligible live round after using all its available peeks. Classic Pairs starts with two. Memory Challenge has zero and cannot buy peeks. Treasures starts with zero, one or two according to difficulty and requires a hidden rear layer. Purchased peeks stay with the issued round. A crystal exchange costs 200 coins. Wallets remain per game. The SALES_PLAN shared wallet and replay coins were proposals and differ from the current rules.
- The server issues the round ID and locks level and mode to the candidate’s canonical puzzle. Memory uses the candidate's seeded shuffle. Treasures uses frozen generator output for all 300 free puzzles. `node games-api/build-treasure-boards.cjs` regenerates that fixture from the existing round engine. The focused API tests compare the fixture to the candidate generator.
- The server reconstructs moves, undo, matches, peeks and wins from legal action suffixes applied to an already verified checkpoint. It rejects client boards, win flags, balances, arbitrary mode or level claims, and action rewrites. Snapshot transport is limited to 512 KiB, replay to 1,200 actions per round, and server state to 512 KiB. Reads and writes share the account save rate limits. Deterministic boards and browser UI can still be inspected or automated. Validation establishes legal play and prevents direct reward claims. It cannot establish human skill or that a player never used an external aid.

### Transactions, migration and recovery

The free account game uses `GET /games-api/economy/{game}` and `POST /games-api/economy/{game}`. Each write includes the expected revision, opaque player ID and stable mutation ID. A player row lock serializes changes. Completion, verified progress, wallet, audit event, receipt, and round removal commit together. Spend and exchange operations use the same transaction. An exact retry of the latest accepted mutation returns the same committed revision. Older requests get a conflict, with a retained local backup before explicitly loading the newer save.

Pending actions are recorded on the device and uploaded on the existing debounced checkpoints, Save & exit and completion. A pending reward cannot be spent. The wand and wallet use the server receipt and confirmed balances. A fresh game page verifies the session online before opening account data. A disconnected device retries its original mutation when connectivity returns. A conflicting save preserves the local journal and stops the stale writer.

Apply migration 4 with `python migrate.py upgrade`. It creates new account, game and sanctuary-scoped economy and audit tables. Migration 3's provisional cloud snapshots and the corresponding browser journals remain separate. Accounts start verified progression at level 1 with an empty wallet. Provisional wins, rewards and unfinished rounds cannot be promoted because they lack issued round IDs and validated actions. There is no automatic migration of legacy browser saves. Any future import has to distinguish historical presentation data from verified progression and account ownership. Include verified economy data, event history and pending browser backups in the account deletion and retention design.

Run the account, save, reward replay and two mobile Chromium flows together:

```sh
MYSTIC_TEST_PLAYWRIGHT=/absolute/path/to/node_modules/playwright   .venv/bin/python -m pytest -q -s games-api
```

The test site uses disposable SQLite, private fake mail, and two independent browser contexts. PostgreSQL and hosted HTTPS require runtime verification before inviting staging testers. There is no live mail, deployment, paid entitlement or cross-game wallet in this implementation.
