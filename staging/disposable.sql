-- psql only, fresh disposable cluster. Never run on a shared instance.
CREATE ROLE mystic_owner NOLOGIN;
CREATE ROLE mystic_api LOGIN CONNECTION LIMIT 2;
CREATE ROLE mystic_events LOGIN CONNECTION LIMIT 2;
CREATE DATABASE mystic_stage2 OWNER mystic_owner;
REVOKE ALL ON DATABASE mystic_stage2 FROM PUBLIC;
GRANT CONNECT ON DATABASE mystic_stage2 TO mystic_api, mystic_events;
\connect mystic_stage2
REVOKE ALL ON SCHEMA public FROM PUBLIC;
SET ROLE mystic_owner;
CREATE SCHEMA mystic;
SET search_path = mystic;

CREATE TABLE IF NOT EXISTS guests(
 proof TEXT PRIMARY KEY, expires BIGINT NOT NULL, owner TEXT);
CREATE TABLE IF NOT EXISTS evidence(
 proof TEXT, game TEXT, source TEXT, fingerprint TEXT, body TEXT NOT NULL,
 PRIMARY KEY(proof,game,source,fingerprint));
CREATE TABLE IF NOT EXISTS saves(
 owner TEXT, game TEXT, version INTEGER, body TEXT NOT NULL, highest INTEGER,
 PRIMARY KEY(owner,game,version));
CREATE TABLE IF NOT EXISTS adoptions(
 owner TEXT, game TEXT, fingerprint TEXT, version INTEGER, PRIMARY KEY(owner,game,fingerprint));
CREATE TABLE IF NOT EXISTS openings(
 owner TEXT, game TEXT, record TEXT NOT NULL, PRIMARY KEY(owner,game));
CREATE TABLE IF NOT EXISTS ledger(
 owner TEXT, receipt TEXT, game TEXT, changes TEXT NOT NULL,
 PRIMARY KEY(owner,receipt));

GRANT USAGE ON SCHEMA mystic TO mystic_api, mystic_events;
GRANT SELECT, INSERT ON guests, evidence, saves, adoptions TO mystic_api;
GRANT UPDATE(owner) ON guests TO mystic_api;
GRANT SELECT ON ledger TO mystic_api;
GRANT SELECT ON guests, evidence TO mystic_events;
GRANT SELECT, INSERT ON openings, ledger TO mystic_events;

-- No ledger writes for the ordinary save role. Verifier has no save privileges.
RESET ROLE;
CREATE ROLE mystic_verifier LOGIN CONNECTION LIMIT 2;
GRANT CONNECT ON DATABASE mystic_stage2 TO mystic_verifier;
SET ROLE mystic_owner;
CREATE TABLE verified_runs(
 owner text, game text, ticket text NOT NULL, state text NOT NULL,
 PRIMARY KEY(owner,game));
GRANT USAGE ON SCHEMA mystic TO mystic_verifier;
GRANT SELECT, INSERT, UPDATE ON verified_runs TO mystic_verifier;
GRANT SELECT, INSERT ON ledger TO mystic_verifier;
