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
