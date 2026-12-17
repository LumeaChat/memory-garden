# Mystic Games on the existing Render service

## Recommended staging architecture

Reuse the reported paid Lumea web process (512 MB, 0.5 CPU) and, if its actual instance passes the checks below, the existing paid PostgreSQL instance. Give the games a separate PostgreSQL database and login roles. This uses the existing compute allocations and avoids buying a game service, proxy, disk or database. It shares CPU, memory, process availability, and database infrastructure with Lumea. Any service or database upgrade would be a separate cost decision.

Use `games.lumealuminaries.com` as one HTTPS origin. After approval, an operator adds this custom domain to the existing Render web service and follows Render’s DNS and TLS instructions. Route requests by exact normalized Host at the ASGI entrypoint, before either application processes them. Send the approved Lumea hosts and existing health-check host to the current Lumea app. The games host gets a separate ASGI sub-application with only these paths:

| Path | Route |
| --- | --- |
| `/` | Redirect to `/platform-preview/` |
| `/platform-preview/` | Packaged static gateway, account, and My Games pages |
| `/preview-500/` | Packaged approved preview code and assets |
| `/games-api/` | Mystic Games FastAPI factory |
| `/games-api/commerce/webhook` | Raw, bounded Stripe sandbox webhook through the same game API |

Reject unexpected hosts and prevent Lumea API access on the games hostname and game API access on practitioner hosts. Do not select a handler using raw forwarded hosts. Keep the existing Lumea middleware, CORS, routes and the Lumea app lifespan, including its background schedulers. The hosting patch needs an explicit lifespan composition and tests that Lumea still starts and stops its schedulers once. Serve static files from the build image using the same launch paths, with no mutable app state or disk. Ship a pinned game revision and its tracked route assets. Validate representative gallery, tile, reward and map files in the release build. Use short caching for HTML and versioned caching for stable assets. Public GitHub Pages keeps its current separate design preview.

The current Lumea entrypoint is `backend/app/main.py`. It owns the FastAPI application, CORS, router and scheduled services. `backend/app/db/session.py` requires `DATABASE_URL` on Render. `backend/requirements.txt` has the Postgres drivers, FastAPI, SQLAlchemy and Resend. No Render Blueprint, Dockerfile, or committed web service build/start definition was found on the inspected Lumea main. Confirm the Dashboard’s actual root, environment, commands, domains, health check, scaling, and plan before preparing a deployment patch.

The games factory is `games-api/app.py:create_app`. It takes an explicit database URL, canonical HTTPS origin, mail adapter and optional Checkout adapter. Keep the deployed game code in a dedicated Python package with relative imports before co-hosting. The current game modules use bare imports such as `from app import ...`, which can collide with Lumea’s `app` package if both directories are added to PYTHONPATH. Pin both dependency sets in one build, use backend-managed releases, and remove test dependencies and fixtures from the serving image. Mount the game factory at `/games-api` with verified timing disabled. Use the tested route assembly in `games-api/staging_site.py:create_staging_site`. It includes the root sales redirect, the complete approved welcome and account pages, both game trees, and same-origin API. Bind it through a separately approved exact-host dispatcher. The loopback factory and fake adapters are for disposable tests.

## Database verification and isolation

Render documents creating additional PostgreSQL databases on one instance using SQL and supports SQL-created PostgreSQL users. SQL-created users are outside Render’s credential rotation UI and do not replace the default credential. Avoid Dashboard credential rotation for this task because it changes the default user used by linked connection URLs. That verifies provider capability, not the existing Lumea instance’s configuration. No Render Dashboard role, admin database connection, or authorized instance metrics were available for this handoff. The instance, plan, region, permissions, remaining storage and connection budget are unverified. If Lumea uses a non-Render provider, confirm that provider’s equivalent permissions and pricing.

An operator with read access to the Render service and database should confirm the exact linked instance, region, plan, utilization, disk headroom, backup/export options and connection limits. Run the following in a read-only session using the designated administrative identity. Report only boolean capabilities and aggregated metrics.

```sql
SELECT current_database(), current_user, rolcreatedb, rolcreaterole
FROM pg_roles WHERE rolname = current_user;

SELECT current_setting('max_connections')::integer AS connection_limit,
       count(*) AS observed_connections
FROM pg_stat_activity;
```

If creation and role grants are supported, provision a separate `mystic_games_staging` database on the private endpoint after approval. Use an owner/migration role and a different runtime LOGIN role. Neither runtime role should inherit the Lumea role, have role/database creation rights, or own the application tables. Revoke PUBLIC database CONNECT and public-schema CREATE in the new game database, grant the runtime role only database CONNECT, schema USAGE, table CRUD, and required sequence operations. Restrict default privileges for objects created by the migration role. Verify that the game runtime cannot connect to the practitioner database. PostgreSQL may grant CONNECT through PUBLIC on an existing database; an explicit revoke on a single role does not override PUBLIC access. Review any existing ACL change and its impact on legitimate Lumea clients with the database owner before a deployment. If that isolation cannot be guaranteed or the administrator cannot issue independent roles, keep deployment blocked and bring back priced alternatives.

Use the restricted game runtime connection string only as `MYSTIC_DATABASE_URL` in the serving process. Leave Lumea’s `DATABASE_URL` untouched. Keep the migration DSN only in a controlled operator job. Use the private regional connection with transport settings confirmed for this instance. Verify both positive game access and denied practitioner access before rollout.

## Secrets, migrations and rollback

- Bind `https://games.lumealuminaries.com` as the exact game origin. Keep the Secure, host-only session cookie and exact-origin write checks. Validate session identity and header handling at the real ingress. Keep forwarded client IP parsing off unless Render’s actual trusted-proxy topology is verified. Per-player account, checkout and game limits still apply. Verify that peer-based limits behave fairly behind ingress.
- Inject a game-only mail adapter using the existing provider only if its sender, permission isolation and quota permit it. Use a private sink or a verified game sender and explicitly allowlisted staging recipients first. Keep routing and secret names separate from practitioner mail. Verify delivery failure and resend, reset, sender verification and DNS requirements with the provider. Keep addresses, tokens and provider payloads out of logs. No real player mail has been sent.
- For checkout, use only a dedicated Stripe sandbox restricted key and endpoint signing secret under `MYSTIC_STRIPE_TEST_KEY` and `MYSTIC_STRIPE_WEBHOOK_SECRET`. Inject `StripeCheckout` and use the exact game webhook route. Subscribe to the events in the game README and preserve the raw signed body. Keep live keys unavailable to the game app. Test delayed outcomes, duplicate delivery, cancellation, ownership restoration, and operator reconciliation before enabling checkout for testers.
- Migration version 6 is current. Freeze game writes, take a game-only logical backup, apply `python migrate.py upgrade` using the migration DSN as `MYSTIC_DATABASE_URL`, then smoke-test with restricted runtime credentials. Run cleanup with a separate authorized operator role if needed. Do not add a competing startup migration or modify the Lumea schema. Verify a game-only restore on isolated staging. Paid Render backups cover the instance and should be treated as an infrastructure recovery tool, not a way to roll back one game tenant in place.
- Roll back routing or the pinned game release first while retaining the database and receipts. Keep webhook processing and reconciliation available for already-created sandbox sessions, or hold and reconcile them before disabling it. Never replay a payment grant by manually editing ownership. If a data rollback is unavoidable, restore only the game logical backup to an isolated database, reconcile newer paid orders before allowing writes, and avoid moving the Lumea database backwards.

## Capacity and operator gates

1. Obtain read-only Render and PostgreSQL metadata access, plus a domain and TLS operator, a database administrator, and the owners of the mail and Stripe sandbox accounts. Request secrets only through the approved deployment secret store. Nothing is to be pasted into a handoff or committed to source.
2. Record peak and idle Lumea CPU, RSS, latency, failures, disk growth and DB connections across a representative interval. Confirm available quotas and any networking or custom-domain costs in the actual Dashboard. “Low utilization” was supplied in the handoff and remains unmeasured here.
3. In an isolated test deployment, start one process and use small bounded, separate database pools. Profile concurrent authentication (Argon2), round replay, large saves, static downloads and checkout webhooks while existing Lumea schedulers run. Measure p95 latency, CPU, RSS, OOM or worker restarts and DB lock/connection use. Keep authentication concurrency bounded and preserve headroom for traffic spikes. Have operators set acceptance thresholds against the measured Lumea baseline before joining the live service.
4. Only after explicit authorization, implement the host-dispatch deployment patch and provision roles/domain configuration. Verify migration, rollback, private data isolation, HTTPS cookies, timing gate, genuine Stripe sandbox flow and browser restores. Start with restricted testers. If the measured shared service or database cannot protect practitioner traffic, compare separate-service costs and bring back the decision.

## Release checklist

- Pin the verified feature revision after local checks. Stage only on the first-party domain. Include both canonical Treasures versions and the approved gateway and welcome pages in the immutable package. Keep migration 6 and both puzzle fixtures available across rollout and rollback. Validate that any rollback build can replay rounds already issued under version two before it accepts saves.
- Confirm Render service access and existing capacity, database administrator access and ACLs, the domain operator, a verified game sender and a separate Stripe sandbox owner. Obtain authorization for the host-dispatch patch, roles, domain and TLS before making those changes. Preserve the current Lumea deployment and schedulers.
- Before accepting tester traffic, validate PostgreSQL migrations and restore, private role boundaries, actual HTTPS cookie and origin behavior, provider mail delivery, and the Stripe test session, signed webhook, purchase return and ownership restore. Confirm the standard hosted timing gate is off.
- Resolve the timing UX approval, the approved first-party referral policy and implementation, final consumer and purchase terms, VAT/tax, and refund/dispute handling before a paid launch. Keep hosted sandbox verification separate from the disposable SQLite and fake Checkout results.

This change prepares the first-party stage route assembly and game integration. Render, PostgreSQL, DNS, production Lumea routing and real payments require their own operator work and authorization.

Sources

- [Lumea backend entrypoint](https://github.com/LumeaChat/lumea-prototype/blob/main/backend/app/main.py)
- [Lumea database setup](https://github.com/LumeaChat/lumea-prototype/blob/main/backend/app/db/session.py)
- [Lumea backend dependencies](https://github.com/LumeaChat/lumea-prototype/blob/main/backend/requirements.txt)
- [Render PostgreSQL creation and connections](https://render.com/docs/postgresql-creating-connecting)
- [Render PostgreSQL credential behavior](https://render.com/docs/postgresql-credentials)
- [Render custom domains](https://render.com/docs/custom-domains)
