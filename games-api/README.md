# Mystic Games accounts

The account flow is implemented on the isolated feature branch. GitHub Pages keeps the approved design preview and its disabled credential fields. The account screens activate only when a same-origin `/games-api/health` endpoint confirms staging mode, and explicitly skip this check on GitHub Pages. The registered games list comes from the signed-in player’s library. Each free game can be added once. Test checkout activates when a staging provider is configured. Staging My Games opens the account-bound save flow described below.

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

The focused automated tests use SQLite and fake mail. PostgreSQL was unavailable in the test environment. The scope excludes referral rewards and live commerce.

## Verified play, rewards and spending in staging

Open an owned game using **Play** in staging My Games. The game verifies the session and library registration before opening the account save. Local previews and developer tools retain their original saves and economies. Account play keeps an isolated journal and a single writer tab per browser, player and game. Existing rounds can record actions offline. Issuing a new round and confirming a spend require a connection.

Verified modes enabled by default are Classic Pairs and Memory Challenge, plus Easy, Medium and Hard Treasures. The account Against the Clock implementation is available only in the isolated opt-in test configuration described below. Local timed play retains its original behavior.

### Rules and validation

- Verified first completions earn one Memory coin or one, two or three Treasures coins by difficulty. Replays can improve the existing same-puzzle, same-mode record but award no completion coins. Only unassisted improvements earn a record crystal, at most one per level and mode. Peeks and Treasures undo mark the round as assisted.
- Every 25 first completions earns a crystal. Level 100 adds one bonus crystal and level 500 adds two in each sanctuary. Cards retain the existing order and milestones at 25, 75, 150, 250, 375 and 500. Free accounts can play Tree of Life levels 1–100. A game upgrade extends Tree of Life to 500. Each owned extra sanctuary has its own levels 1–500.
- Spend five coins for an extra peek in an eligible live round after using all its available peeks. Classic Pairs starts with two. Memory Challenge has zero and cannot buy peeks. Treasures starts with zero, one or two according to difficulty and requires a hidden rear layer. Purchased peeks stay with the issued round. A crystal exchange costs 200 coins. Wallets remain per game. The SALES_PLAN shared wallet and replay coins were proposals and differ from the current rules.
- The server issues the round ID and locks level and mode to the canonical puzzle. Memory uses the candidate’s seeded shuffle. Treasures v1 retains the original four-shelf fixtures for Easy and existing rounds in any mode. New Medium and Hard use v2 (five and six shelves, respectively). Restarting the same saved layout retains its version. The four sanctuaries share puzzle seeds and use distinct artwork. Record comparisons use the issue version while the record-crystal cap remains one per level, mode and sanctuary.
- To rebuild the v2 fixture from the repository root, run `node games-api/build-treasure-boards.cjs | python -c 'import json,sys; data=json.load(sys.stdin); del data["easy"]; json.dump(data,sys.stdout,separators=(",",":"))' | gzip -n > games-api/treasure-boards-v2.json.gz`. Keep the v1 fixture frozen. Tests compare all issued boards against the approved generator and replay their solutions server-side.
- The server reconstructs moves, undo, matches, peeks and wins from legal action suffixes applied to an already verified checkpoint. It rejects client boards, win flags, balances, arbitrary mode or level claims, and action rewrites. Snapshot transport is limited to 512 KiB, replay to 1,200 actions per round, and server state to 512 KiB. Reads and writes share the account save rate limits. Deterministic boards and browser UI can still be inspected or automated. Validation establishes legal play and prevents direct reward claims. It cannot establish human skill or that a player never used an external aid.

### Transactions, migration and recovery

The account game uses `GET /games-api/economy/{game}` and `POST /games-api/economy/{game}` with an optional `world` parameter (default `life`). Both methods check ownership and the server level cap. Each sanctuary keeps independent rounds, progress, card order, completion receipts, and records. All worlds use the Tree of Life row as the shared per-game wallet and revision. A crystal claim or a newer save in another sanctuary can invalidate a pending revision. Reopen or resolve that conflict without overwriting the unsynced local journal. Each write includes the expected revision, opaque player ID and stable mutation ID. A player row lock serializes changes. Completion, verified progress, wallet, audit event, receipt, and round removal commit together. Spend and exchange operations use the same transaction. An exact retry of the latest accepted mutation returns the same committed revision. Older requests get a conflict, with a retained local backup before explicitly loading the newer save.

Pending actions are recorded on the device and uploaded on the existing debounced checkpoints, Save & exit and completion. A pending reward cannot be spent. The wand and wallet use the server receipt and confirmed balances. A fresh game page verifies the session online before opening account data. A disconnected device retries its original mutation when connectivity returns. A conflicting save preserves the local journal and stops the stale writer.

Apply migration 4 with `python migrate.py upgrade`. It creates new account, game and sanctuary-scoped economy and audit tables. Migration 3's provisional cloud snapshots and the corresponding browser journals remain separate. Accounts start verified progression at level 1 with an empty wallet. Provisional wins, rewards and unfinished rounds cannot be promoted because they lack issued round IDs and validated actions. There is no automatic migration of legacy browser saves. Any future import has to distinguish historical presentation data from verified progression and account ownership. Include verified economy data, event history and pending browser backups in the account deletion and retention design.

Run the account, save, reward replay and two mobile Chromium flows together:

```sh
MYSTIC_TEST_PLAYWRIGHT=/absolute/path/to/node_modules/playwright   .venv/bin/python -m pytest -q -s games-api
```

The test site uses disposable SQLite, private fake mail, and two independent browser contexts. PostgreSQL and hosted HTTPS require runtime verification before inviting staging testers. There is no live mail, deployment or cross-game wallet.

## First-party staging site

`staging_site.create_staging_site(database_url, origin, send_mail, checkout_provider=...)` serves the approved sales gateway at `/`, both welcome pages, account and My Games under `/platform-preview/`, the game assets and rounds under `/preview-500/`, and the account API and Checkout webhook under `/games-api/`. Visitor upgrade intent survives email verification and sign-in; the player still initiates Checkout from the confirmed My Games offer. The local browser harness uses this same route assembly with disposable test adapters. Hosting on the existing Render service still requires the separate host-dispatch deployment and operator checks below.

## Test checkout and permanent ownership

Apply migration 5 with `python migrate.py upgrade`. Checkout is disabled unless an adapter is explicitly injected. The local browser fixtures use an injected fake provider, an intercepted Checkout page, and webhook bodies verified by the official Stripe SDK. No live or sandbox merchant credentials are needed to run them.

The launch GBP catalogue (direct version 3, managed version 4) defines £2.99 game upgrades and the approved 2–6 game bundle prices (£4.99/£4.99/£5.99/£7.99/£8.99). Only the two released games are eligible, so only the two-game bundle can currently be quoted. After choosing the free sanctuary on an owned game, its three released extra sanctuaries are eligible at £0.99 each or in unowned-only bundles. The approved 2–5 sanctuary bundle prices are £1.49/£1.99/£2.49/£2.99. Only quantities the released catalogue can satisfy are offered. Earlier orders retain their original price and metadata. Orders freeze the exact sorted items, catalogue version, currency, and amount. The hosted Checkout line item represents the entire order and carries a hash of the exact grants. No client amounts, subscriptions, sales of coins, or payment grants from return links are used.

One unresolved order per player excludes other checkouts and sanctuary claims. Following the same selection resumes the stored session or retries creation with the same provider idempotency key. Returning from Checkout never grants ownership. Use **Cancel checkout** to explicitly expire an open unpaid session. Delayed methods remain pending until Stripe confirms payment or failure. Checkout creation that might have reached Stripe before a network failure remains reserved when automatic recovery becomes unsafe.

Verified webhooks compare the signed object and a fresh Stripe Session with the order, then check the expanded line item and payment intent. Fulfillment links the event, permanent grants, and library games in one player-locked transaction. Expired and failed orders release reservations only on terminal provider evidence. Refunds and disputes are recorded against the payment intent and shown in purchase history. Ownership already granted and earned progress stay intact pending the refund/access policy. A risk event already recorded at the time of fulfillment places the unfulfilled order into review.

Complimentary choice is exactly once per upgraded game and costs no crystals. After that choice, a crystal unlock deducts 10 from the existing per-game wallet in the same commit as the entitlement. Repeating an already-owned choice does not spend. The client can view confirmed ownership on another device after sign-in. Confirmed sandbox ownership makes the corresponding verified levels playable. Free verified play remains available and all account progress is retained. The local preview and developer tools retain their own storage and access rules.

### Future isolated sandbox setup

1. Use a dedicated approved Stripe sandbox. Store its restricted test API key as `MYSTIC_STRIPE_TEST_KEY` and the matching endpoint signing secret as `MYSTIC_STRIPE_WEBHOOK_SECRET` in the host's secret store. The adapter rejects live-mode keys. Keep a separate database through `MYSTIC_DATABASE_URL` and an exact HTTPS origin. Give the restricted sandbox key access to create, retrieve and expire Checkout Sessions and to read their expanded Prices and Products. Choose a separate webhook signing secret for each environment.
2. Instantiate `StripeCheckout(test_key, webhook_secret)` and pass it as `checkout_provider` to `create_app` under the same-origin `/games-api` mount. Never enable the fake provider on a shared host. Configure a Stripe test snapshot endpoint at `/games-api/commerce/webhook`, with API version `2026-11-18.endive`. Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.created`, and `charge.dispute.closed`. Pass the unmodified request body and Stripe signature header, enforce the body limit, and exclude payloads from logs.
3. Verify with disposable test identities and Stripe's test payment methods. Confirm the Dashboard shows the sandbox, exact GBP total, returning before verification leaves access pending, the signed event grants the order once, and another browser restores only that player's ownership. Exercise delayed success and failure, abandoned sessions, expiry, refunds and disputes, duplicate/out-of-order webhook delivery, and PostgreSQL contention before widening staging access.
4. For uncertain Checkout creation, resume the same selection first. If still blocked, find the session in the sandbox using the stored order ID as its client reference. Run `cd games-api && python reconcile_checkout.py ORDER_ID CHECKOUT_SESSION_ID` against the isolated database to bind a matching test session without fulfilling it. Redeliver the verified sandbox event after binding. For a missing or conflicting Stripe session, keep the order reserved until the operator verifies no possible charge remains. Do not manually create ownership or release reservations based only on the browser return.

PostgreSQL and hosted HTTPS checks, final refund and dispute access policy, UK and other relevant VAT/tax treatment, consumer rights and purchase terms remain launch gates. No tax registration or consumer policy is inferred from this sandbox integration.

### Migration 6 and existing saves

Apply `python migrate.py upgrade` before restarting isolated staging on this version. Migration 6 pins the approved collectible order and backfills lifetime sanctuary crystals from prior completion audit events. The sapphire wallet shows the spendable per-game balance. The gallery shows each sanctuary’s lifetime discoveries, which exclude coin exchanges and stay visible after spending.

Existing Tree of Life rows keep their round IDs, validation version, revision, request fingerprint, records and balances. Their browser journals keep their original keys and can retry the same mutation. Each additional sanctuary has a separate browser journal and independent server state. Stale journals surface the existing explicit conflict choice and can be retained as a device-local backup. Provisional snapshots, local previews and developer saves keep their original isolation. Freeze game writes during migration, and retain a backup of the staging database before applying it.

### Against the Clock pilot and approval gate

`create_app(..., verified_timing=False)` keeps the standard staging selector and API closed to timed account play. The focused tests enable the option only on disposable loopback sites. No schema migration is required. New timed rounds store their own server timer alongside the existing issued board and actions. Existing rounds have no timing fields and keep their original checkpoints.

A new timed round starts paused with 10 seconds per pair. Resume starts the server countdown. Each tile requires one authenticated move request on the current revision, and the server applies the canonical matching rules before acknowledging it. There are no frame-rate requests. Unexpired rounds cannot be restarted to refill time. Timer requests accept no client clock fields or timestamps. Late moves return an expired round without granting a reward. The verified final move, completion, reward and round removal share one transaction. Timed rounds have no peeks and use the same reward rules as other verified Memory modes.

Pause, opening settings, and Save & exit wait for the server to confirm the pause. Resume is explicit after a confirmed pause. The client attempts a pause when hidden, but backgrounding, closing the page, or losing connectivity can prevent that request from reaching the server. In that case the server countdown continues, even while the player is away. An unacknowledged request stays in the account journal. A retry of an accepted mutation preserves the original result. A pending move that reaches the server after expiry cannot be credited. Network transit can consume time while the timer is running. The countdown in the browser is an estimate based on the last server response. Keep hosting clocks synchronized when testing beyond loopback.

Approval is needed for these differences from the existing local pause model: a server-confirmed pause is required, losing the connection may let the timer expire, and closing settings leaves the timer paused until the player explicitly resumes. Keep standard staging disabled until that behavior is approved. Verify it on hosted HTTPS and PostgreSQL before inviting users. The protocol verifies legal moves within the server window. Browser puzzles remain open to automation.

The [shared Render deployment plan](RENDER_PLAN.md) documents the proposed host routing, database isolation checks, operator access, and rollout gates.

### Purchase confirmation prelaunch checklist

- Independently verify the actual live Stripe account, business identity, verification status and correct business website. Confirm the support contact is support@lumealuminaries.com.
- Confirm automatic successful-payment receipts are off in the live account. The sandbox setting is already off and does not verify the live setting.
- Keep refund notifications on unless an equivalent Mystic Games notification is separately approved.
- Obtain separate approval for restricted live credentials and a live signed webhook. The staging integration remains test-only.
- Verify durable confirmation delivery and retrieval, including purchased items, amount, order, supply time, trader and private address, support, terms versions and the accepted consent snapshot. Verify that retries do not duplicate delivery and history keeps the original text.
