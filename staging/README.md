# Mystic Games Stage 2

Disconnected Python 3.12 foundation. From the repository root in an isolated virtual environment run
`python -m pip install -r staging/requirements.txt` and
`python -m unittest -v staging.test_service`. Tests use ephemeral keys, a temporary
SQLite database and an in-process client. No listener, game hooks, real sign-in,
Lumea imports, deployment or payment configuration.

The factory `create_app(private_directory, issuer, rsa_public_key)` requires a
dedicated private directory outside the web root and a separate staging trust
anchor. Use no production key, cookies, database or credentials. Signed RS256
tokens must have a verified email flag, exact issuer and mystic-games-staging
audience, stable subject, issue and expiry times (maximum lifetime one hour).
Ownership derives from issuer and subject. Before exposure require an approved
issuer and rotation/revocation policy, TLS, restricted origin, redacted logs,
request/rate/storage limits, retention rules and protected backups.

## Guest and save protocol

1. Keep browser originals untouched. POST /guest gives a 30-minute secret.
   Use it as bearer for POST /guest/{game} with source and snapshot. Only the
   proof digest is stored. Namespaces below are evidence labels, never trust.
2. With a player bearer, POST /link with proof and confirm=true after consent.
   This closes uploads and binds evidence to one player. GET /evidence/{game}
   lists distinct alternatives. Compare with GET /saves/{game} before choosing.
3. POST /adopt/{game} with source, fingerprint, confirm=true, expected version
   (0 when absent) and highest. Repeating an adoption returns its original version.
   PUT /saves/{game} takes expected, highest and progress. On 409 compare again.
   To undo, read ?version=N and PUT that progress against the current version.
   Highest never decreases. Above 50 prompts entitlement review without blocking.
   All progress including nested financial fields is untrusted. Never hydrate
   spendable assets, access or rewards from it.

## Legacy inventory and reconciliation

* Memory localStorage memory-garden-v1 and memory-free-preview-v1.
  Treasures mysticWorld and mysticDifficulty are settings only.
* Memory and Treasures IndexedDB mystic-launch-candidate-v1 and
  mystic-preview-500:player, games store keyed by memory or treasures.
  Retain wallet, exchanges, purchases, rewards, worlds, receipts, spent and
  unlocked data. Bundle localStorage mystic-launch-round-v1:<game>[:<world>]:<level>
  and mystic-free-tree-v1:<game> with the matching copy (500 prefix
  mystic-preview-500:player:). Never add copies from different builds.
* Mosaics mtDevelopmentJourney1Player, including snapshot and wallet.
  Preserve mtDevelopmentProgress1 separately as ambiguous legacy evidence
  pending provenance review. Use mosaic_slot and clear_id with stable stage
  and world, never a shuffled route index. Hold unmapped receipts for review.
* Exclude mystic-isolated-test-v1, mystic-preview-500:developer,
  mtDevelopmentJourney1Test*, mtRelaxed1:*, fixtures, testPaid, test funds
  and Finish Level. Marker checks are only a filter. Relabelled client data
  still cannot create trusted events.

GET /wallet/{game} reads the same ledger for memory, treasures and mosaics.
There is no public posting endpoint. Before any activity, independently verify
each original purchase, unlock, exchange, debit, booster and first clear.
Resolve overlapping histories across games once, assigning each transaction
to one origin only. Hold unresolved amounts for review. Operator-only
migration.reconcile takes one selected linked fingerprint per game, independently
verified remaining net inventory, rights (purchase and sanctuary IDs, spending
history and evidence references), and canonical clear IDs. Equal currency
aliases collapse 1:1. Different openings conflict. Imported clears reserve
receipts without paying twice. Preserve the 10-crystal rule and flag complimentary
or cash exceptions for product review. No access rules are changed here.
Store.post_verified requires a trusted upstream verifier and stable unique
receipt for every new event. Never pass through client deltas or IDs.

Before import quiesce writers and call Store.backup with a fresh private path.
For rollback stop service, retain failed state, copy the backup into a fresh
private directory as mystic-staging.sqlite3, check PRAGMA integrity_check,
verify balances and versions, and reconcile any intervening transactions
before reopening. Never overwrite the original. No live migration is enabled.

## Stage 2 continuation — disposable PostgreSQL candidate

From the repository root install staging/requirements-pg.txt in a clean Python
3.12 environment. Put PostgreSQL 16 binaries on PATH, run as a non-root user,
and run `CHROMIUM=/usr/bin/chromium sh staging/check_pg.sh` (or install
Playwright Chromium and omit CHROMIUM). Use a clean offline test environment
without service credentials. This creates a fresh local cluster with trust
limited to a private Unix socket, TCP disabled. Never run disposable.sql on a
shared database. The suite compares a logical dump with a fresh restore.

The injected factory uses PostgreSQL exclusively. A transaction advisory lock
serializes foundation operations across processes at READ COMMITTED. This
conservative low-volume design trades throughput for consistency. HTTP has
read-only wallet access. Only the separate offline event role may insert
verified postings. No verifier is connected. Never give its credentials to
the app. Player sessions use short-lived synthetic game bearer tokens in
memory and a separate one-use linking capability, without Lumea cookies.
Chromium intercepts /stage2-api/ into TestClient. No listener or shipped
page loads browser.mjs. Only explicit enabled=true at http://127.0.0.1:8765/stage2/
works. Adapters preserve raw local strings and player IndexedDB copies as
untrusted alternatives. A different origin cannot read a player's old storage.
Any eventual cross-origin transfer requires separately reviewed opt-in export
and import. No background sync or local writeback.

### Hosting decision and proposed gates

The inspected hosting branch uses an exact games host, Basic staging gate,
strips Authorization and selects __Host-mystic_session. Its release archives
games-api and static files from a different revision. It cannot consume this
candidate directly. Never replace that pin implicitly or forward Lumea
Authorization. Keep this candidate absent from deployment. No environment
variables connect it. Before a separately authorised staging trial:

1. Verify the actual deployed release and establish isolated test routing.
   Review a separate build manifest and dependency compatibility. Retain the
   wrapper's exact-host and Basic gates. Use a distinct staging host and
   host-only Secure HttpOnly SameSite=Strict __Host-mystic_stage2 cookie,
   CSRF tokens and Origin checks with a reviewed game-only session exchange.
   Reject all Lumea credentials. Require independent verified issuer, revocation,
   short expiry and rotation. No current email sends. Confirm sender/domain,
   restricted recipient list, delivery quota and separate scoped key before
   adapting the wrapper's Resend transport. Do not initialize checkout.
2. Require independent database mystic_stage2, schema mystic, NOLOGIN owner,
   runtime mystic_api and offline mystic_events per disposable.sql with TLS
   verify-full and separate managed credentials. Confirm effective denial of
   CONNECT to every non-game DB and denial of game access to Lumea roles.
   PostgreSQL PUBLIC grants can defeat isolation. Do not change shared grants.
   If isolation fails stop and seek approval for a separate database instance.
3. Starter and basic_256mb capacity are unverified. Measure idle and peak
   memory, CPU, connection and disk headroom, backup retention and Lumea latency
   before sharing. Budget one worker, two API sessions, offline imports only
   during maintenance. Three-second statement timeout. Require load checks,
   pagination, bounded history, cleanup of expired guests and edge controls
   before exposure. Proposed limits: 2 MiB request, 5 guest creations/IP/hour,
   5 sign-in attempts/IP and subject/15 min, 3 mails/address/hour,
   30 writes/player/min and 60 reads/player/min, with 429 and Retry-After.
   These edge limits are not active in the local harness.
4. Require encrypted game-only backup and tested restore, then independently
   approve a private synthetic canary. Stop on cross-host access, unexpected
   writes or Lumea latency regressions. Disable candidate routing, revert the
   reviewed build, freeze writers, restore to a fresh game database and compare
   receipts and saves before any cutover. No whole-instance rollback.
   No incremental rehearsal cost. Hosting reuse and email within quota remain
   conditional. Obtain approval before any paid alternative or live change.

## Pinned account integration (supersedes the proposed separate cookie)

Run from this branch with the sibling lumea-prototype repository available
and the PostgreSQL 16 binaries on PATH. Use a clean Python 3.12 environment
without service settings. Install staging/requirements-integration.txt, then
run `CHROMIUM=/usr/bin/chromium sh staging/integration.sh`. The script exports
the configured accounts pin and host dispatch into private scratch space.
accounts.patch exposes the existing player dependency and caps its pool.
Only the exported copy changes. Never use the fixture DDL or test address on
a shared service. Chromium intercepts all requests. No staging page is served.

The account validator checks a verified, unexpired, revocable ticket. Saves
are keyed by a domain-separated digest of the immutable Mystic player ID.
The integrated routes have no JWT or Lumea fallback. Keep the staging Basic
gate, the existing __Host-mystic_session, exact HTTPS host and Origin on
writes. Require X-Mystic-Stage: 2 for all stage calls, without cross-origin
preflight permissions. X-Mystic-Guest carries the short-lived upload proof.
Redact these headers, cookies and request bodies. Keep the adapter off except
for explicit enabled=true on /platform-preview/stage2/. The guest ledger from
mystic-preview-500:guest is read only in the same tab before guest cleanup.
Uploads retain alternatives. No writes to original saves, account cloud saves,
entitlements, gameplay or commerce. Never aggregate per-game snapshots.

### Review before any separate deployment decision

1. Confirm deployed revision and build manifest. Keep auto-deploy off.
   Prepare a separately reviewed staging build with the exported account
   change, host dispatcher and integrated mount. Never point the existing
   builder at this branch alone. It expects different package paths.
   Keep MYSTIC_HOSTING_MODE=staging, exact LUMEA_ROUTED_HOSTS and staging
   gate. Do not enable MYSTIC_HOSTING_ENABLED until private controls pass.
   No production, webhook or checkout configuration belongs in this candidate.
2. With read-only administrator evidence check current_database(), current_user,
   pg_database owners/ACLs, pg_roles flags, pg_auth_members inheritance,
   has_database_privilege CONNECT, CREATE and TEMP across every DB in both
   directions, schema USAGE/CREATE, table and sequence privileges and default
   grants. Reject PUBLIC, inherited or ownership bypasses. Require dedicated
   game DB and TLS verify-full. Separate identity_stage account DML, mystic
   save role with ledger SELECT only, offline event writer and no-login owner.
   Confirm no Lumea role access or game role access to Lumea. Existing
   MYSTIC_DATABASE_URL alone does not establish these grants. A reviewed
   remote connection adapter and role-specific bindings are still required.
3. Check current provider backup schedule, retention, recovery window, restore
   cost and latest successful private game-only restore. Confirm Resend sender
   domain, restricted recipients, remaining daily/monthly quota and suppression
   handling without sending mail. Validate registration, verification, logout
   and revocation privately before enabling any mail transport.
4. Confirm peak CPU, RSS, connections, disk growth, p95 latency and 429/503
   counts under synthetic load. One account pool connection, two game sessions
   per worker, one worker initially. Keep event imports offline. Check password
   hashing concurrency, request limits, CSRF, cleanup and restoration before
   any canary. Stop and revert routing/build on regressions. Freeze writes,
   compare receipts and restore game-only data into a fresh DB if necessary.
5. Existing economy logic is per game. Before enabling rewards, implement
   server-validated completion events for each game, including stable Mosaic
   catalogue slots, and atomically reserve unique first-clear IDs with shared
   ledger postings. Test forged, replayed and concurrent submissions,
   exclusions, previously spent amounts and legacy receipts. Require a reviewed
   bridge for existing cloud revisions, account deletion and entitlements.

## Stage 2 authoritative replay candidate

This supersedes the earlier missing-verifier note for the paths below. Only
the cookie rehearsal mounts these routes. Run staging/integration.sh as above
with Node 24 on PATH. The ordinary save role cannot post ledger entries.
The isolated mystic_verifier role can append ledger entries and maintain
verified_runs, with no access to account data, browser evidence or cloud saves.
Never distribute its credentials to clients.

POST /games-api/stage2/rounds/{game} with level and mode issues a single
random ticket per player and game. Starting again replaces that ticket only.
POST /games-api/stage2/replay/{game} with ticket and actions. Use the same
verified cookie, Origin and custom header as the other staging writes.
A stale or spent ticket returns 409. Invalid evidence returns 422. Replay
runs outside the transaction. Recheck the issued state under the database
lock and commit progress, ticket consumption and unique reward together.
On failure no partial award survives. Verified progression is independent of
uploaded save cursors. The ledger alone is spendable. The replay engine's
internal counters never replace balances, debits, purchases or inventories.

* Fresh synthetic accounts, sequential levels 1–50, Tree of Life. Memory
  classic/memory and Treasures easy/medium/hard use the pinned economy
  engine's canonical boards and action arrays. One first clear across modes,
  existing milestone rules and separate bounded personal-best awards.
* Mosaics uses player route 3 and separate shatter/restore receipts. Manual
  actions are zero-based front lane indices taken after each hand settles.
  The tracked scheduler checks visible lanes, locks, dock capacity, colours,
  remaining gems and automatic final vessels. No client code enters the
  evaluator. Rebuild opening inputs after any board change with
  CHROMIUM=/usr/bin/chromium python staging/intro_export.py. Later levels
  use the tracked catalogue directly. Crystal and coin deltas use settle,
  excluding welcome funds. Hidden-gem settlement occurs at verified Shatter
  completion only. One bounded Node replay at a time per worker.
* No direct credit, score, developer flag or Finish Level command. Evidence
  proves a legal solution, not human play. A legal transcript can be reproduced
  by automation. No production anti-bot guarantee. Browser gameplay is
  unchanged and does not send these transcripts. Timed rounds, paid actions,
  additional worlds, old routes, in-flight selections, standalone partial
  rewards and booster commands have no verified issuance path. Do not enable
  them until corresponding timing, unlock, inventory and action proofs exist.

### Legacy migration and deletion decision (design only)

Keep the migration gate closed. Freeze per-account writes and archive source
revision, mutation ID, stable route, raw snapshot and digest under an encrypted
backup policy. Map only verified account IDs. Compare each source revision
with the last accepted revision and destination head in one lock. Identical
retries are no-ops. Divergence, changed source, unknown receipts or differing
financial evidence require explicit conflict resolution. Preserve both copies,
highest progress, spent funds, entitlements, boosters, sanctuary unlocks and
receipt tombstones. Import verified net once and seed replay state and canonical
receipts atomically before reopening. Never merge balances by addition. The
current verifier refuses games with legacy openings. No cloud migration ran.

Before permitting deletion, require reauthentication, freeze issuance and
settlement, revoke tickets and persist an idempotent deletion job keyed by
immutable account ID. Under the same player lock reject in-flight writes,
purge runs, evidence, linked proofs, adoptions, save history and identifying
links. Separate legally required accounting records under restricted retention
with no playable identity. Delete the identity last, retry partial failures
while frozen, and reapply deletion tombstones on backup restoration before
reopening access. Never relink by email. Agree retention/expiry and test
restore and revocation before enabling either operation.

## Stage 2 player integration (current rehearsal)

This section supersedes earlier notes on disconnected clients. Run
`CHROMIUM=/usr/bin/chromium sh staging/integration.sh` as described above.
The build overlays the tracked assets with temporary files produced by
prepare.py. It requires the pinned git objects, a sibling Lumea checkout,
Node 24, PostgreSQL 16 binaries and staging/requirements-integration.txt.
No hosting configuration changes. Chromium routes all requests into local
files or TestClient. Never serve the scratch directory as a public site.

* The pinned accounts clients use their existing journal, round IDs, action
  arrays, server clock and revision protocol at /games-api/stage2/economy.
  The server replays the pinned engine and commits the immutable new revision
  and shared ledger event under one lock. A retry of the latest identical
  mutation returns the current view. An earlier revision or reused mutation
  with different content conflicts. Rehearsal accounts can play through 50.
  Additional worlds require server-side sanctuary_rights. No browser save,
  query parameter or client purchase can create a grant. The older standalone
  replay endpoint and this cloud protocol cannot both own a game history.
* The separate /mystic-tapestries-development/account.html?account=1 entry
  records front selections, reservations, arrivals, automatic batches and
  spell choices. The guest index and developer pages keep their original code.
  An optional &route=1 or &route=2 must match an operator-assigned trusted_routes
  row. The default is 3. Never change journeys based on a client cursor.
  Confirmed phase saves and ledger changes share a transaction. Partial
  checkpoints are untrusted and coalesced during animation. Reload uses the
  last acknowledged checkpoint. A conflict stops sync for review.
* Trades use server prices and verified level gates. The verifier derives
  costs from replayed moves and rejects negative inventory. A confirmed spell
  posts one debit together with its checkpoint before animation resumes.
  Preview and cancellation cost nothing. Restarting keeps confirmed spending.
  No live or test grants are inferred from guest balances or welcome amounts.
* Offline archive() accepts only trusted operator snapshots. Revisions are
  append-only per owner/game/source. Divergent or stale input conflicts.
  Archived games and ledger openings block fresh verified play until reviewed.
  This is a preservation gate, not a live reader or migration of existing rows.

### Later-board verification and recovery

Run the same integration command. later_checks.py provisions disposable
players with synthetic prior progress and stock directly in the private
test cluster. It installs no fixture endpoints. Routes 1 and 2 use their
original catalogues. The verifier derives the glass palette from the tracked
sampleGlass implementation and uses the game's Blast planner. Key eligibility
and dock release are separate events. Magic is blocked during flight.

A confirmed spell sends its action prefix, ticket, board snapshot and
expected revision. Server replay checks the legal move, remaining count and
changed positions. PostgreSQL commits the inventory debit, new revision and
prefix digest together. Concurrent changes conflict. An identical retry of
the latest confirmed charge returns its existing version. Later replay must
retain that prefix and deducts prior costs from the settlement calculation.
A new attempt gets a separate ticket and keeps previous ledger entries.
The player waits for confirmation. If the connection breaks, reload the
latest acknowledged server checkpoint. A committed request includes both
the move and the debit even if its response was lost. Uncommitted work
does not consume inventory. No speculative refund on a timeout.

### Separate release gates

Do not publish this candidate. The pinned staging ownership reader uses
verified player identity. An upgrade alone does not grant another world.
Independent sanctuary grants remain valid. Production refund and payment
handling belongs to Stage 3. Preserve the existing ten-crystal mechanism
and clarify complimentary/cash exceptions before authorising purchase changes.
Historical browser claims remain evidence only. No deletion until retention
approval. No live migration. Hidden crystals still settle at verified phase
completion. The tests sample later boards and earlier catalogue routes.
They do not certify every historical save format or every animation sequence.
Before a private canary, verify actual roles, retention, capacity, backups,
email quota, multi-device recovery and deployment isolation.

## Stage 3 private payment and access rehearsal

Run `sh staging/integration.sh` with the existing disposable dependencies and
pinned repositories. This builds an isolated copy and applies commerce.patch to
the account pin there. Only the synthetic FakeCheckout is accepted. No Stripe
network, production account, product creation, listener or migration is needed.
The rehearsal uses two identity connections because the account rate limiter
opens its own transaction. Production capacity remains untested.

The verified cookie selects the account. The authoritative game/life ownership
row and the operator decision determine paid access. Old prices remain on
existing orders. Single-game prices in GBP are £2.99 for Memory Garden and
Mystic Treasures and £2.49 for Mystic Mosaics. The existing two-game
Memory/Treasures bundle remains £4.99. Stage 4 adds the other bundles below.
The free boundary is 50. Engine limits describe available content internally.
Future levels are included subject to sanctuary locks.

The existing Moonlight, Tropical Paradise and Enchanted Forest choices apply to
Memory and Treasures. Choose one complimentary sanctuary per upgraded game
before spending 10 crystals per additional sanctuary or paying £0.99 for one.
The catalogue quotes £1.49 for two and £1.99 for three. After the free choice
only two remain. Higher tiers are unreachable. Mosaics gains no sanctuary SKU.
The disposable claim function spends from the verified shared ledger under the
same transaction and lock as the claim. Existing independent grants remain.

Review flagged legacy progress against original receipts. Keep inaccessible
rounds in immutable history and restore them on verified ownership. Never
derive ownership from client saves or checkout redirects. Refund/dispute
webhooks preserve evidence. The pinned operator procedure requires matching
full-order GBP refund evidence to issue a revoke decision. Partial refunds,
dispute disposition, repurchase after revocation and unresolved legacy ownership
require policy review. No automatic clawback of currency, inventory or progress.

## Stage 4 private launch candidate

The private release starts at the games host root. It uses the existing gated
ASGI dispatcher with a separate asset map in staging/release.py. The project
root index, service worker, developer routes and production host are untouched.
Serving the repository root would bypass the candidate. Do not serve the
repository or the scratch tree as static sites.

From the game checkout, run `sh staging/integration.sh` with the Stage 3
dependencies and the Lumea checkout alongside it. The four approved gateway originals are stored in
`staging/gateways/`. Memory Garden and Mystic Treasures use the framing
and animated accents from main's platform-preview/index.html. The two
portrait WebPs display at their native proportions. Tidy Manor has no
link, price or date.

The integration script runs intercepted Chromium against temporary ASGI
clients with a disposable PostgreSQL cluster, local signed payment fixtures
and captured mail. It opens no public listener. Guest screenshots are in
[desktop](screenshots/mystic-desktop.png) and [mobile](screenshots/mystic-mobile.png).
To refresh them, inspect /tmp/mystic-desktop.png and /tmp/mystic-mobile.png
after the run. The signed-in UI requires an existing verified game account
in the isolated fixture. It reads the shared wallet and reloads purchases
from the server. Guest storage remains separate.

The map games use their existing completed-level replay and reward logic.
Mosaics accepts a replay cursor at 6 only after the verified route is complete.
The cursor advances on Restore while highest progress stays intact. During a
replay, phase rewards are suppressed and confirmed spell debits still apply.
The catalogue check enforces the current end boundary for all three routes.
When extending the catalogue, review completed replay cursors and adjust
the server boundary and test together. No fixed content total is advertised.

A synthetic worker check exercises retirement of old Memory Garden caches.
Real service worker updates, physical devices, mail and payment operations,
privacy retention, backup recovery at scale and the private canary still need
Stage 5 verification. No real payment provider is accepted here.

## Stage 4 shop and bundles

The Shop link opens `/?shop=1` inside the private candidate. The same shop
appears in the game map beside the existing exchange and sanctuary controls.
The server uses staging/catalogue.py for the display catalogue and for new
game quotes. Memory Garden with Mystic Treasures costs £4.99. Either game with
Mystic Mosaics costs £4.49. All three cost £6.99. Only complete game sets
with no owned games are eligible. No automatic prorating applies.

Run `STAGE4_SHOP_ONLY=1 sh staging/integration.sh` with the existing isolated
dependencies. This limits testing to synthetic orders, signed fixture events
and intercepted shop browser journeys. It refreshes the [desktop](screenshots/shop-desktop.png)
and [mobile](screenshots/shop-mobile.png) shop screenshots. A pending order
retains its original amount and item list. If an overlapping entitlement is
found when a paid event arrives, the whole order goes to review.
