-- What the running app may do in the database: work with rows, nothing else.
-- Run it as the login that owns the tables, once the mediavault_app login exists.

GRANT USAGE ON SCHEMA public TO mediavault_app;

-- TRUNCATE is left out on purpose: the app deletes rows one title at a time,
-- so it never needs to empty a table.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO mediavault_app;

-- Only deploys read or write the migration history.
REVOKE ALL ON "_prisma_migrations" FROM mediavault_app;

-- Covers tables that later migrations create, so a deploy never needs this file
-- again. It applies only to tables created by the login that runs it, which is
-- why that has to be the one migrations use.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO mediavault_app;

-- Nothing uses a sequence yet. Without this, the first table with a
-- counting id would refuse new rows.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE ON SEQUENCES TO mediavault_app;
